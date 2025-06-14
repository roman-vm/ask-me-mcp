import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SessionManager } from './session-manager';
import { HumanRequest } from '@ask-me-mcp/askme-shared';
import { randomUUID } from 'crypto';

/**
 * Factory for creating MCP server instances with human-in-the-loop capabilities
 * 
 * @remarks
 * Each session gets its own MCP server instance to ensure isolation.
 * The server exposes an 'ask-human' tool that queues requests for human input.
 * 
 * @param sessionManager - The session manager instance
 * @param sessionId - The session ID this server belongs to
 * @returns A configured MCP server instance
 * 
 * @example
 * ```typescript
 * const sessionManager = new SessionManager();
 * const sessionId = sessionManager.createSession();
 * const server = createMcpServer(sessionManager, sessionId);
 * 
 * // Connect to transport
 * const transport = new StreamableHTTPServerTransport();
 * await server.connect(transport);
 * ```
 * 
 * @mermaid
 * graph LR
 *   Client[MCP Client] -->|JSON-RPC| Server[MCP Server]
 *   Server -->|ask-human tool| Queue[Request Queue]
 *   Queue -->|SSE| Browser[Web UI]
 *   Browser -->|POST response| Queue
 *   Queue -->|response| Server
 *   Server -->|result| Client
 */
export function createMcpServer(
  sessionManager: SessionManager,
  sessionId: string
): McpServer {
  const server = new McpServer({
    name: 'AskMeMCP',
    version: '1.0.0',
    capabilities: {
      tools: true
    }
  });

  // Register the ask-human tool
  server.tool(
    'ask-human',
    {
      question: z.string().describe('The question to ask the human operator'),
      context: z.record(z.unknown()).optional().describe('Optional context to help the human make a decision')
    },
    async ({ question, context }) => {
      // Create request
      const request: HumanRequest = {
        id: randomUUID(),
        sessionId,
        question,
        context,
        timestamp: new Date()
      };

      // Queue the request
      sessionManager.queueRequest(sessionId, request);

      // Wait for response
      const response = await sessionManager.waitForResponse(sessionId, request.id);

      // Return the response in MCP format
      return {
        content: [
          {
            type: 'text',
            text: response.response
          }
        ]
      };
    }
  );


  // Override close to handle cleanup
  const originalClose = server.close.bind(server);
  server.close = async () => {
    // Cancel any pending requests for this session
    const queue = sessionManager.getQueue(sessionId);
    queue.forEach(request => {
      if (request.status === 'pending' || request.status === 'active') {
        // This will reject the waitForResponse promise
        sessionManager.removeSession(sessionId);
      }
    });
    
    return originalClose();
  };

  return server;
}

/**
 * Creates a human-readable description for the ask-human tool
 * 
 * @internal
 */
export const ASK_HUMAN_TOOL_DESCRIPTION = `
Request input from a human operator through the web interface.
The request will be queued and displayed in the browser UI.
The tool will wait for the human to provide a response before continuing.

Example usage:
{
  "question": "Should we proceed with the deployment to production?",
  "context": {
    "environment": "production",
    "version": "2.0.0",
    "changes": ["API updates", "Database migration"]
  }
}
`;