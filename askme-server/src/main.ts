#!/usr/bin/env node

/**
 * MCP Server for Human-in-the-Loop - stdio transport
 * 
 * This server implements the Model Context Protocol with stdio transport,
 * allowing MCP clients like Claude Code to interact with the ask-human tool
 * through standard input/output.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { 
  CallToolRequestSchema, 
  ListToolsRequestSchema,
  McpError,
  ErrorCode
} from '@modelcontextprotocol/sdk/types.js';
import { SessionManager } from './app/mcp/session-manager';
import { HumanRequest, HumanResponse } from '@ask-me-mcp/askme-shared';
import * as http from 'http';

// Create a single session manager instance
const sessionManager = new SessionManager();

// Create the MCP server with our tools
const server = new Server(
  {
    name: 'ask-me-mcp',
    version: '1.0.0',
    description: 'Human-in-the-Loop MCP Server',
  },
  {
    capabilities: {
      tools: {
        call: true,
      },
    },
  }
);

// Register the list tools handler
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'ask-human',
        description: 'Request human input or decision through a web interface',
        inputSchema: {
          type: 'object',
          properties: {
            question: {
              type: 'string',
              description: 'The question or request for the human',
            },
            context: {
              type: 'object',
              description: 'Optional context object with any relevant information',
              additionalProperties: true,
            },
            options: {
              type: 'array',
              description: 'Optional array of predefined response options',
              items: {
                type: 'string',
              },
            },
          },
          required: ['question'],
        },
      },
    ],
  };
});

// Register the tool call handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name !== 'ask-human') {
    throw new McpError(ErrorCode.InvalidRequest, `Unknown tool: ${request.params.name}`);
  }

  const { question, context, options } = request.params.arguments as {
    question: string;
    context?: Record<string, unknown>;
    options?: string[];
  };

  // Use the demo session that the browser expects
  const sessionId = 'demo';
  
  // Ensure session exists
  if (!sessionManager.getSession(sessionId)) {
    sessionManager.createSession(sessionId);
  }

  // Create the human request
  const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const humanRequest: HumanRequest = {
    id: requestId,
    sessionId,
    question,
    context: context || (options ? { options } : undefined),
    timestamp: new Date(),
  };

  console.error(`[ask-human] New request: ${humanRequest.id}`);
  console.error(`[ask-human] Question: ${question}`);
  if (options) {
    console.error(`[ask-human] Options: ${options.join(', ')}`);
  }
  console.error(`[ask-human] Please respond at http://localhost:4200`);

  // Queue the request and wait for response
  try {
    sessionManager.queueRequest(sessionId, humanRequest);
    const response = await sessionManager.waitForResponse(sessionId, requestId);
    
    console.error(`[ask-human] Response received: ${response.response}`);
    
    return {
      content: [
        {
          type: 'text',
          text: response.response,
        },
      ],
    };
  } catch (error) {
    console.error('[ask-human] Error:', error);
    throw new McpError(
      ErrorCode.InternalError,
      `Failed to get human response: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
});

// Start a minimal HTTP server for browser communication
function startBrowserBridge() {
  const server = http.createServer((req, res) => {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, mcp-session-id');

    if (req.method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    const url = new URL(req.url || '', `http://${req.headers.host}`);
    
    // Browser SSE endpoint
    if (url.pathname === '/mcp/browser-events' && req.method === 'GET') {
      const sessionId = url.searchParams.get('sessionId') || 'demo';
      
      // Set SSE headers
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      });

      // Send initial connection
      res.write('data: {"type":"connected"}\n\n');

      // Track sent requests
      const sentRequestIds = new Set<string>();

      // Poll for queue changes
      const pollInterval = setInterval(() => {
        const session = sessionManager.getSession(sessionId);
        if (session) {
          const queue = sessionManager.getQueue(sessionId);
          queue.forEach(request => {
            if (!sentRequestIds.has(request.id)) {
              sentRequestIds.add(request.id);
              res.write(`data: ${JSON.stringify({
                type: 'new_request',
                data: request,
                timestamp: new Date()
              })}\n\n`);
            } else if (request.status === 'completed' || request.status === 'error') {
              res.write(`data: ${JSON.stringify({
                type: 'request_update',
                data: request,
                timestamp: new Date()
              })}\n\n`);
            }
          });
        }
      }, 500);

      // Heartbeat
      const heartbeat = setInterval(() => {
        res.write(':heartbeat\n\n');
      }, 30000);

      // Cleanup
      req.on('close', () => {
        clearInterval(heartbeat);
        clearInterval(pollInterval);
      });
    }
    // Response endpoint
    else if (url.pathname === '/mcp/response' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        try {
          const data = JSON.parse(body);
          const sessionId = req.headers['mcp-session-id'] as string || 'demo';
          
          sessionManager.submitResponse(sessionId, {
            requestId: data.requestId,
            sessionId,
            response: data.response,
            timestamp: new Date(),
          });

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true }));
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid request' }));
        }
      });
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  server.listen(3000, () => {
    console.error('[ask-me-mcp] Browser bridge listening on http://localhost:3000');
  });

  return server;
}

// Start the stdio transport
async function main() {
  console.error('[ask-me-mcp] Starting stdio MCP server...');
  console.error('[ask-me-mcp] Process ID:', process.pid);
  console.error('[ask-me-mcp] Node version:', process.version);
  console.error('[ask-me-mcp] Human responses can be provided at http://localhost:4200');
  console.error('[ask-me-mcp] Make sure the web UI is running: npx nx serve askme-ui');
  
  // Start the browser bridge
  const httpServer = startBrowserBridge();
  
  const transport = new StdioServerTransport();
  
  // Add transport event handlers for debugging
  transport.onclose = () => {
    console.error('[ask-me-mcp] Transport closed');
  };
  
  transport.onerror = (error) => {
    console.error('[ask-me-mcp] Transport error:', error);
  };
  
  await server.connect(transport);
  
  console.error('[ask-me-mcp] Server ready for connections');
  
  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.error('[ask-me-mcp] Received SIGINT, shutting down...');
    httpServer.close();
    await server.close();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    console.error('[ask-me-mcp] Received SIGTERM, shutting down...');
    httpServer.close();
    await server.close();
    process.exit(0);
  });
  
  // Keep the process alive
  process.stdin.resume();
}

main().catch((error) => {
  console.error('[ask-me-mcp] Fatal error:', error);
  console.error('[ask-me-mcp] Stack trace:', error.stack);
  process.exit(1);
});