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

interface RouteOptions extends FastifyPluginOptions {
  sessionManager: SessionManager;
}

interface SessionData {
  transport: StreamableHTTPServerTransport;
  server: any; // McpServer instance
}

// Store active sessions
const sessions = new Map<string, SessionData>();

const mcpRoute = async function (
  fastify: FastifyInstance,
  opts: RouteOptions
) {
  const { sessionManager } = opts;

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
   * POST /mcp - Handle JSON-RPC requests
   */
  fastify.post('/mcp', async (request: FastifyRequest, reply: FastifyReply) => {
    const sessionId = request.headers['mcp-session-id'] as string | undefined;
    let transport: StreamableHTTPServerTransport;

    if (sessionId && sessions.has(sessionId)) {
      // Existing session: reuse transport
      transport = sessions.get(sessionId)!.transport;
    } else if (!sessionId && isInitializeRequest(request.body)) {
      // New session initialization
      const newSessionId = sessionManager.createSession();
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
  fastify.get('/mcp', async (request: FastifyRequest, reply: FastifyReply) => {
    const sessionId = request.headers['mcp-session-id'] as string | undefined;

    if (!sessionId || !sessions.has(sessionId)) {
      return reply.status(400).send('Invalid or missing session ID');
    }

    const { transport } = sessions.get(sessionId)!;
    
    // Set SSE headers
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    // Hijack the response to handle SSE
    reply.hijack();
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
}

export default mcpRoute;