/**
 * Server Core
 * 
 * Main MCP server setup and configuration for the AskMeMCP server.
 * Handles tool registration and request routing.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { 
  CallToolRequestSchema, 
  ListToolsRequestSchema,
  McpError,
  ErrorCode
} from '@modelcontextprotocol/sdk/types.js';

import { 
  ALL_TOOLS,
  handleAskOneQuestion,
  handleAskMultipleChoice,
  handleChallengeHypothesis,
  type AskOneQuestionArgs,
  type AskMultipleChoiceArgs,
  type ChallengeHypothesisArgs
} from '../tools/index.js';
import { RequestManager } from './request-manager.js';
import { notifyBrowser } from './browser-bridge.js';

/**
 * MCP Server configuration
 */
export interface ServerConfig {
  name: string;
  version: string;
  description: string;
}

/**
 * Create and configure the MCP server
 */
export function createMCPServer(config: ServerConfig, requestManager: RequestManager): Server {
  const server = new Server(
    {
      name: config.name,
      version: config.version,
      description: config.description,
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
      tools: ALL_TOOLS.map(tool => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    };
  });

  // Register the tool call handler
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const toolName = request.params.name;
    const args = request.params.arguments as Record<string, unknown>;
    
    switch (toolName) {
      case 'ask-one-question':
        return await handleAskOneQuestion(
          args as unknown as AskOneQuestionArgs,
          requestManager.getStorage(),
          notifyBrowser
        );
        
      case 'ask-multiple-choice':
        return await handleAskMultipleChoice(
          args as unknown as AskMultipleChoiceArgs,
          requestManager.getStorage(),
          notifyBrowser
        );
        
      case 'challenge-hypothesis':
        return await handleChallengeHypothesis(
          args as unknown as ChallengeHypothesisArgs,
          requestManager.getStorage(),
          notifyBrowser
        );
        
      default:
        throw new McpError(ErrorCode.InvalidRequest, `Unknown tool: ${toolName}`);
    }
  });

  return server;
}

/**
 * Start the MCP server with stdio transport
 */
export async function startMCPServer(server: Server): Promise<void> {
  console.error('[ask-me-mcp] Starting stdio MCP server...');
  console.error('[ask-me-mcp] Process ID:', process.pid);
  console.error('[ask-me-mcp] Node version:', process.version);
  console.error('[ask-me-mcp] Human responses can be provided at http://localhost:4200');
  console.error('[ask-me-mcp] Make sure the web UI is running: npx nx serve askme-ui');
  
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
}

/**
 * Setup graceful shutdown handlers
 */
export function setupGracefulShutdown(server: Server, httpServer: any): void {
  const shutdown = async (signal: string) => {
    console.error(`[ask-me-mcp] Received ${signal}, shutting down...`);
    httpServer.close();
    await server.close();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  
  // Keep the process alive
  process.stdin.resume();
}