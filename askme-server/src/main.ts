#!/usr/bin/env node

/**
 * MCP Server for Human-in-the-Loop - stdio transport
 * 
 * This server implements the Model Context Protocol with stdio transport,
 * allowing MCP clients like Claude Code to interact with human input tools
 * through standard input/output.
 */

import { createMCPServer, startMCPServer, setupGracefulShutdown } from './core/server.js';
import { RequestManager } from './core/request-manager.js';
import { startBrowserBridge } from './core/browser-bridge.js';

/**
 * Main application entry point
 */
async function main() {
  try {
    // Initialize request manager
    const requestManager = new RequestManager();
    
    // Create and configure the MCP server
    const server = createMCPServer(
      {
        name: 'ask-me-mcp',
        version: '1.0.0',
        description: 'Human-in-the-Loop MCP Server',
      },
      requestManager
    );
    
    // Start the browser bridge HTTP server
    const httpServer = startBrowserBridge(requestManager.getStorage());
    
    // Start the MCP server with stdio transport
    await startMCPServer(server);
    
    // Setup graceful shutdown handling
    setupGracefulShutdown(server, httpServer);
    
  } catch (error) {
    console.error('[ask-me-mcp] Fatal error:', error);
    console.error('[ask-me-mcp] Stack trace:', error instanceof Error ? error.stack : 'No stack trace');
    process.exit(1);
  }
}

// Start the application
main();