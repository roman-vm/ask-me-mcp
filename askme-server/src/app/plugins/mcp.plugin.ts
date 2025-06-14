import { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { SessionManager } from '../mcp/session-manager';
import mcpRoute from '../routes/mcp.route';

/**
 * Fastify plugin for MCP server functionality
 * 
 * @remarks
 * This plugin sets up the MCP server with session management
 * and registers all MCP-related routes.
 * 
 * @example
 * ```typescript
 * import mcpPlugin from './plugins/mcp.plugin';
 * 
 * app.register(mcpPlugin);
 * ```
 */
async function mcpPlugin(fastify: FastifyInstance) {
  // Create a singleton session manager
  const sessionManager = new SessionManager();

  // Decorate fastify instance with session manager for access in routes
  fastify.decorate('sessionManager', sessionManager);

  // Register MCP routes
  await fastify.register(mcpRoute, { sessionManager });

  // Cleanup on server close
  fastify.addHook('onClose', async () => {
    sessionManager.cleanup();
  });
}

// Export as a Fastify plugin
export default fp(mcpPlugin, {
  name: 'mcp-plugin',
  decorators: {
    fastify: ['sessionManager']
  }
});

// TypeScript declaration merging for the decorator
declare module 'fastify' {
  interface FastifyInstance {
    sessionManager: SessionManager;
  }
}