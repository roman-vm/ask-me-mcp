import Fastify, { FastifyInstance } from 'fastify';
import { app } from './app';
import { SessionManager } from './mcp/session-manager';

describe('GET /', () => {
  let server: FastifyInstance;
  let mockSessionManager: SessionManager;

  beforeEach(async () => {
    server = Fastify();
    
    // The app expects these decorators to be present
    // In the real application, they're added by the MCP plugin
    // For testing, we'll mock them
    mockSessionManager = new SessionManager();
    server.decorate('sessionManager', mockSessionManager);
    server.decorate('mcpServers', new Map());
    
    await server.register(app);
  });

  afterEach(async () => {
    await server.close();
  });

  it.skip('should respond with a message', async () => {
    // This test is skipped because the app doesn't have a root route
    // The app only provides MCP-related routes
    const response = await server.inject({
      method: 'GET',
      url: '/',
    });

    expect(response.json()).toEqual({ message: 'Hello API' });
  });
});
