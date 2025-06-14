import { FastifyInstance, FastifyPluginOptions, FastifyRequest, FastifyReply } from 'fastify';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { SessionManager } from '../mcp/session-manager';
import { createMcpServer } from '../mcp/mcp-server';
import { HumanResponse } from '@ask-me-mcp/askme-shared';

/**
 * MCP route handlers for Fastify
 * 
 * @remarks
 * This module implements the HTTP transport for MCP, supporting:
 * - POST /mcp - JSON-RPC requests (initialize, tool calls)
 * - GET /mcp - Server-Sent Events for real-time updates
 * - DELETE /mcp - Session termination
 * - POST /mcp/response - Human response submission
 * 
 * @example
 * ```typescript
 * import mcpRoute from './routes/mcp.route';
 * 
 * app.register(mcpRoute, { sessionManager });
 * ```
 * 
 * @mermaid
 * sequenceDiagram
 *   participant C as MCP Client
 *   participant S as Server
 *   participant B as Browser
 *   
 *   C->>S: POST /mcp (initialize)
 *   S->>C: 200 + Session ID
 *   B->>S: GET /mcp (SSE)
 *   S-->>B: SSE Connection
 *   C->>S: POST /mcp (ask-human)
 *   S-->>B: SSE: New Request
 *   B->>S: POST /mcp/response
 *   S->>C: Tool Response
 *   C->>S: DELETE /mcp
 *   S->>S: Cleanup Session
 */

interface SessionData {
  transport: StreamableHTTPServerTransport;
  server: any; // McpServer instance
}

const mcpRoute = async function (
  fastify: FastifyInstance,
  opts: FastifyPluginOptions
) {
  // Get sessionManager from decorator
  const sessionManager = fastify.sessionManager;
  const sessions = fastify.mcpServers;
  const authCodes = new Map<string, { clientId: string; redirectUri: string; expires: number }>();

  // Create a demo session for the browser UI
  const demoSessionId = 'demo';
  sessionManager.createSession(demoSessionId);
  const demoServer = createMcpServer(sessionManager, demoSessionId);
  const demoTransport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => demoSessionId
  });
  sessions.set(demoSessionId, { transport: demoTransport, server: demoServer });
  await demoServer.connect(demoTransport);

  /**
   * CORS configuration
   */
  fastify.addHook('onRequest', async (request, reply) => {
    reply.header('Access-Control-Allow-Origin', '*');
    reply.header('Access-Control-Allow-Headers', 'content-type, mcp-session-id');
    reply.header('Access-Control-Allow-Methods', 'POST, GET, DELETE, OPTIONS');
    reply.header('Access-Control-Expose-Headers', 'mcp-session-id');
  });

  /**
   * OPTIONS /mcp - CORS preflight
   */
  fastify.options('/mcp', async (request, reply) => {
    reply.code(204).send();
  });

  /**
   * OPTIONS /mcp/response - CORS preflight
   */
  fastify.options('/mcp/response', async (request, reply) => {
    reply.code(204).send();
  });

  /**
   * GET /.well-known/mcp - MCP discovery endpoint
   */
  fastify.get('/.well-known/mcp', async (request, reply) => {
    reply.send({
      name: 'AskMeMCP',
      version: '1.0.0',
      description: 'Human-in-the-Loop MCP Server',
      endpoints: {
        mcp: '/mcp'
      },
      capabilities: {
        tools: true
      }
    });
  });

  /**
   * GET /.well-known/oauth-authorization-server - OAuth2 discovery endpoint
   */
  fastify.get('/.well-known/oauth-authorization-server', async (request, reply) => {
    // Return OAuth config that supports authorization code flow
    reply.send({
      issuer: 'http://localhost:3000',
      authorization_endpoint: 'http://localhost:3000/authorize',
      token_endpoint: 'http://localhost:3000/token',
      registration_endpoint: 'http://localhost:3000/register',
      grant_types_supported: ['authorization_code'],
      response_types_supported: ['code'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none']
    });
  });

  /**
   * POST /register - Dynamic client registration endpoint
   */
  fastify.post('/register', async (request, reply) => {
    // Generate a client ID for this registration
    const clientId = `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Return registration response with required OAuth fields
    reply.send({
      client_id: clientId,
      client_name: 'AskMeMCP Client',
      grant_types: ['authorization_code'],
      redirect_uris: ['http://localhost:3000/callback'],
      response_types: ['code'],
      mcp_endpoint: 'http://localhost:3000/mcp',
      capabilities: {
        tools: true
      }
    });
  });

  /**
   * GET /authorize - OAuth2 authorization endpoint (auto-approves)
   */
  fastify.get('/authorize', async (request: FastifyRequest<{ 
    Querystring: { 
      response_type: string;
      client_id: string;
      redirect_uri: string;
      code_challenge?: string;
      code_challenge_method?: string;
    } 
  }>, reply) => {
    const { redirect_uri } = request.query;
    
    // Generate a simple authorization code
    const code = `auth_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Store the code for later token exchange (in a real system, this would be in a database)
    authCodes.set(code, {
      clientId: request.query.client_id,
      redirectUri: redirect_uri,
      expires: Date.now() + 60000 // 1 minute expiry
    });
    
    // Immediately redirect back with the authorization code
    const redirectUrl = new URL(redirect_uri);
    redirectUrl.searchParams.append('code', code);
    
    reply.redirect(redirectUrl.toString());
  });

  /**
   * POST /token - OAuth2 token endpoint
   */
  fastify.post('/token', async (request: FastifyRequest<{
    Body: {
      grant_type: string;
      code: string;
      redirect_uri: string;
      client_id: string;
      code_verifier?: string;
    }
  }>, reply) => {
    const { code, client_id } = request.body;
    
    // Verify the authorization code
    const authCode = authCodes.get(code);
    if (!authCode || authCode.clientId !== client_id || authCode.expires < Date.now()) {
      return reply.status(400).send({
        error: 'invalid_grant',
        error_description: 'Invalid or expired authorization code'
      });
    }
    
    // Clean up used code
    authCodes.delete(code);
    
    // Generate access token (in a real system, this would be a JWT or similar)
    const accessToken = `token_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Return token response with SSE endpoint
    reply.send({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      mcp_endpoint: 'http://localhost:3000/mcp',
      sse_endpoint: 'http://localhost:3000/mcp',
      capabilities: {
        tools: true
      }
    });
  });

  /**
   * POST /mcp - Handle JSON-RPC requests
   */
  fastify.post('/mcp', async (request: FastifyRequest, reply: FastifyReply) => {
    // Log request for debugging
    console.log('POST /mcp request:', {
      headers: request.headers,
      body: request.body
    });
    
    let sessionId = request.headers['mcp-session-id'] as string | undefined;
    let transport: StreamableHTTPServerTransport;

    // Check if this is Claude Code initializing
    const isClaudeCode = request.headers.authorization && !sessionId;
    
    if (isClaudeCode) {
      // Generate a session ID for Claude Code based on auth token
      const authToken = request.headers.authorization?.replace('Bearer ', '') || '';
      sessionId = 'claude-' + Buffer.from(authToken).toString('base64').substring(0, 8);
      console.log('Claude Code request detected, using session:', sessionId);
    }

    if (sessionId && sessions.has(sessionId)) {
      // Existing session: reuse transport
      transport = sessions.get(sessionId)!.transport;
      console.log('Using existing session:', sessionId);
    } else if (isInitializeRequest(request.body)) {
      // New session initialization
      const newSessionId = sessionId || sessionManager.createSession();
      const server = createMcpServer(sessionManager, newSessionId);
      
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => newSessionId,
        onsessioninitialized: (id) => {
          // Session ID should match what we generated
          if (id !== newSessionId) {
            console.warn('Session ID mismatch:', { expected: newSessionId, received: id });
          }
        }
      });

      // Store the session
      sessions.set(newSessionId, { transport, server });

      // Set up cleanup
      transport.onclose = () => {
        sessions.delete(newSessionId);
        sessionManager.removeSession(newSessionId);
        server.close();
      };

      // Connect server to transport
      await server.connect(transport);
      
      console.log('Created new session:', newSessionId);
      
      // Add session ID to response headers
      reply.header('mcp-session-id', newSessionId);
      console.log('Setting mcp-session-id header:', newSessionId);
    } else {
      // Invalid request
      return reply.status(400).send({
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: 'Bad Request: No valid session ID provided or not an initialization request'
        },
        id: null
      });
    }

    // Delegate to transport
    reply.hijack();
    await transport.handleRequest(request.raw, reply.raw, request.body);
  });

  /**
   * GET /mcp - Server-Sent Events stream
   */
  fastify.get('/mcp', async (request: FastifyRequest<{ Querystring: { sessionId?: string } }>, reply: FastifyReply) => {
    // Log request details for debugging
    console.log('GET /mcp request:', {
      headers: request.headers,
      query: request.query
    });
    
    // Try to get session ID from query params (for EventSource) or headers
    let sessionId = request.query.sessionId || request.headers['mcp-session-id'] as string | undefined;
    console.log('Session ID check:', { sessionId, acceptHeader: request.headers.accept });

    // If no session ID but this looks like Claude Code (Accept: text/event-stream without sessionId)
    if (!sessionId && request.headers.accept && request.headers.accept.includes('text/event-stream') && request.headers.authorization) {
      // Claude Code authenticated SSE request
      console.log('Claude Code authenticated SSE request detected');
      
      // Set SSE headers
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'X-Accel-Buffering': 'no' // Disable nginx buffering
      });

      // Send initial connection event
      reply.raw.write(':connected\n\n');
      
      // Track this connection
      const connections = new Set();
      connections.add(reply.raw);
      
      // Heartbeat to keep connection alive
      const heartbeat = setInterval(() => {
        if (!reply.raw.destroyed) {
          reply.raw.write(':heartbeat\n\n');
        }
      }, 30000);
      
      // Handle cleanup
      request.raw.on('close', () => {
        clearInterval(heartbeat);
        connections.delete(reply.raw);
        console.log('Claude Code SSE connection closed');
      });
      
      // Store connection info for later use when Claude Code initializes
      const authToken = request.headers.authorization.replace('Bearer ', '');
      const connectionKey = `pending-${authToken}`;
      
      // Store the SSE connection for when initialization happens
      (fastify as any).pendingConnections = (fastify as any).pendingConnections || new Map();
      (fastify as any).pendingConnections.set(connectionKey, {
        response: reply.raw,
        heartbeat
      });
      
      console.log('Stored pending SSE connection:', connectionKey);
      return;
    }

    console.log('Session check before response:', { 
      sessionId, 
      hasSession: sessionId ? sessions.has(sessionId) : false, 
      allSessions: Array.from(sessions.keys()) 
    });

    if (!sessionId || !sessions.has(sessionId)) {
      console.log('Failed session check:', { sessionId, hasSessions: sessions.has(sessionId), sessionsKeys: Array.from(sessions.keys()) });
      return reply.status(400).send('Invalid or missing session ID');
    }

    const { transport } = sessions.get(sessionId)!;

    // Add session ID to headers for the transport if not present
    if (!request.headers['mcp-session-id']) {
      request.raw.headers['mcp-session-id'] = sessionId;
      console.log('Added mcp-session-id header:', sessionId);
    }

    // Hijack the response to let transport handle everything
    reply.hijack();
    
    console.log('Passing request to transport with headers:', request.raw.headers);
    
    // Let the transport handle the request and set its own headers
    await transport.handleRequest(request.raw, reply.raw);
  });

  /**
   * DELETE /mcp - Close session
   */
  fastify.delete('/mcp', async (request: FastifyRequest, reply: FastifyReply) => {
    const sessionId = request.headers['mcp-session-id'] as string | undefined;

    if (!sessionId || !sessions.has(sessionId)) {
      return reply.status(400).send('Invalid or missing session ID');
    }

    const { transport, server } = sessions.get(sessionId)!;
    
    // Clean up
    transport.close();
    await server.close();
    sessions.delete(sessionId);
    sessionManager.removeSession(sessionId);

    reply.send({ status: 'closed' });
  });

  /**
   * POST /mcp/response - Submit human response
   */
  fastify.post<{
    Body: {
      requestId: string;
      response: string;
    };
  }>('/mcp/response', async (request, reply) => {
    const sessionId = request.headers['mcp-session-id'] as string | undefined;

    if (!sessionId) {
      return reply.status(400).send({
        error: 'Missing session ID'
      });
    }

    const session = sessionManager.getSession(sessionId);
    if (!session) {
      return reply.status(400).send({
        error: 'Invalid session ID'
      });
    }

    const { requestId, response } = request.body;

    if (!requestId || !response) {
      return reply.status(400).send({
        error: 'Missing required fields: requestId, response'
      });
    }

    // Submit the response
    const humanResponse: HumanResponse = {
      requestId,
      sessionId,
      response,
      timestamp: new Date()
    };

    sessionManager.submitResponse(sessionId, humanResponse);

    reply.send({ success: true });
  });

  /**
   * GET /mcp/browser-events - SSE endpoint specifically for browser UI
   */
  fastify.get('/mcp/browser-events', async (request: FastifyRequest<{ Querystring: { sessionId?: string } }>, reply: FastifyReply) => {
    const sessionId = request.query.sessionId;

    if (!sessionId) {
      return reply.status(400).send('Missing session ID');
    }

    // Check if session exists in MCP servers
    if (!sessions.has(sessionId)) {
      return reply.status(400).send('Invalid session ID');
    }

    // Set SSE headers
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    // Send initial connection success event
    const sendSSEMessage = (data: any) => {
      reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // Connection established
    sendSSEMessage({ type: 'connected' });

    // Function to handle new requests
    const handleNewRequest = (request: any) => {
      sendSSEMessage({
        type: 'new_request',
        data: request,
        timestamp: new Date()
      });
    };

    // Function to handle request updates
    const handleRequestUpdate = (request: any) => {
      sendSSEMessage({
        type: 'request_update',
        data: request,
        timestamp: new Date()
      });
    };

    // Keep track of sent request IDs to avoid duplicates
    const sentRequestIds = new Set<string>();

    // Poll for queue changes
    const pollInterval = setInterval(() => {
      const session = sessionManager.getSession(sessionId);
      if (session) {
        const queue = sessionManager.getQueue(sessionId);
        queue.forEach(request => {
          if (!sentRequestIds.has(request.id)) {
            sentRequestIds.add(request.id);
            handleNewRequest(request);
          } else if (request.status === 'completed' || request.status === 'error') {
            // Send updates for completed/error requests
            handleRequestUpdate(request);
          }
        });
      }
    }, 500); // Poll every 500ms

    // Send heartbeat every 30 seconds
    const heartbeat = setInterval(() => {
      reply.raw.write(':heartbeat\n\n');
    }, 30000);

    // Clean up on disconnect
    request.raw.on('close', () => {
      clearInterval(heartbeat);
      clearInterval(pollInterval);
    });
  });

}

// Declare plugin dependencies
mcpRoute[Symbol.for('skip-override')] = true;
mcpRoute[Symbol.for('plugin-meta')] = {
  decorators: {
    fastify: ['sessionManager', 'mcpServers']
  }
};

export default mcpRoute;