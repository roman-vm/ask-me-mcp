import Fastify, { FastifyInstance } from 'fastify';
import mcpRoute from '../routes/mcp.route';
import { SessionManager } from './session-manager';

describe('MCP Route', () => {
  let app: FastifyInstance;
  let sessionManager: SessionManager;

  beforeEach(async () => {
    app = Fastify({ logger: false });
    sessionManager = new SessionManager();
    
    // Register the route with session manager
    app.register(mcpRoute, { sessionManager });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    sessionManager.cleanup();
  });

  describe('POST /mcp', () => {
    it('should create new session on initialize request', async () => {
      const initRequest = {
        jsonrpc: '2.0',
        method: 'initialize',
        params: {
          protocolVersion: '1.0.0',
          capabilities: {},
          clientInfo: {
            name: 'test-client',
            version: '1.0.0'
          }
        },
        id: 1
      };

      const response = await app.inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'content-type': 'application/json',
          'accept': 'application/json, text/event-stream'
        },
        payload: initRequest
      });

      expect(response.statusCode).toBe(200);
      expect(response.headers['mcp-session-id']).toBeDefined();
      expect(response.headers['mcp-session-id']).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it('should reject request without session ID after initialization', async () => {
      const toolRequest = {
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'ask-human',
          arguments: {
            question: 'Test question'
          }
        },
        id: 2
      };

      const response = await app.inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'content-type': 'application/json'
        },
        payload: toolRequest
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toBeDefined();
      expect(body.error.message).toContain('session');
    });

    it.skip('should accept request with valid session ID', async () => {
      // First create a session through initialization
      const initRequest = {
        jsonrpc: '2.0',
        method: 'initialize',
        params: {
          protocolVersion: '1.0.0',
          capabilities: {},
          clientInfo: {
            name: 'test-client',
            version: '1.0.0'
          }
        },
        id: 1
      };

      const initResponse = await app.inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'content-type': 'application/json',
          'accept': 'application/json, text/event-stream'
        },
        payload: initRequest
      });

      const sessionId = initResponse.headers['mcp-session-id'] as string;
      expect(sessionId).toBeDefined();

      // Wait a bit for the transport to be ready
      await new Promise(resolve => setTimeout(resolve, 100));

      const toolRequest = {
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'ask-human',
          arguments: {
            question: 'Test question'
          }
        },
        id: 2
      };

      const response = await app.inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'content-type': 'application/json',
          'accept': 'text/event-stream',
          'mcp-session-id': sessionId
        },
        payload: toolRequest
      });

      // The request should be accepted (though it may not complete immediately)
      expect(response.statusCode).toBe(200);
    });

    it.skip('should set CORS headers', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'content-type': 'application/json',
          'accept': 'text/event-stream',
          'origin': 'http://localhost:4200'
        },
        payload: {
          jsonrpc: '2.0',
          method: 'initialize',
          params: {
            protocolVersion: '1.0.0',
            capabilities: {},
            clientInfo: {
              name: 'test-client',
              version: '1.0.0'
            }
          },
          id: 1
        }
      });

      expect(response.headers['access-control-allow-origin']).toBe('*');
      expect(response.headers['access-control-allow-headers']).toContain('mcp-session-id');
    });
  });

  describe('GET /mcp (SSE)', () => {
    it.skip('should establish SSE connection with valid session', async () => {
      // First initialize a session
      const initRequest = {
        jsonrpc: '2.0',
        method: 'initialize',
        params: {
          protocolVersion: '1.0.0',
          capabilities: {},
          clientInfo: {
            name: 'test-client',
            version: '1.0.0'
          }
        },
        id: 1
      };

      const initResponse = await app.inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'content-type': 'application/json',
          'accept': 'application/json, text/event-stream'
        },
        payload: initRequest
      });

      const sessionId = initResponse.headers['mcp-session-id'] as string;

      const response = await app.inject({
        method: 'GET',
        url: '/mcp',
        headers: {
          'mcp-session-id': sessionId,
          'accept': 'text/event-stream'
        }
      });

      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('text/event-stream');
      expect(response.headers['cache-control']).toBe('no-cache');
      expect(response.headers['connection']).toBe('keep-alive');
    });

    it('should reject SSE connection without session ID', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/mcp',
        headers: {
          'accept': 'text/event-stream'
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('should reject SSE connection with invalid session ID', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/mcp',
        headers: {
          'mcp-session-id': 'invalid-session',
          'accept': 'text/event-stream'
        }
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('DELETE /mcp', () => {
    it('should close session with valid session ID', async () => {
      // First initialize a session
      const initRequest = {
        jsonrpc: '2.0',
        method: 'initialize',
        params: {
          protocolVersion: '1.0.0',
          capabilities: {},
          clientInfo: {
            name: 'test-client',
            version: '1.0.0'
          }
        },
        id: 1
      };

      const initResponse = await app.inject({
        method: 'POST',
        url: '/mcp',
        headers: {
          'content-type': 'application/json',
          'accept': 'application/json, text/event-stream'
        },
        payload: initRequest
      });

      const sessionId = initResponse.headers['mcp-session-id'] as string;
      expect(sessionManager.getSession(sessionId)).toBeDefined();

      const response = await app.inject({
        method: 'DELETE',
        url: '/mcp',
        headers: {
          'mcp-session-id': sessionId
        }
      });

      expect(response.statusCode).toBe(200);
      expect(sessionManager.getSession(sessionId)).toBeUndefined();
    });

    it('should return error for invalid session ID', async () => {
      const response = await app.inject({
        method: 'DELETE',
        url: '/mcp',
        headers: {
          'mcp-session-id': 'invalid-session'
        }
      });

      expect(response.statusCode).toBe(400);
    });

    it('should return error when no session ID provided', async () => {
      const response = await app.inject({
        method: 'DELETE',
        url: '/mcp'
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('OPTIONS /mcp (CORS preflight)', () => {
    it('should handle CORS preflight requests', async () => {
      const response = await app.inject({
        method: 'OPTIONS',
        url: '/mcp',
        headers: {
          'origin': 'http://localhost:4200',
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'content-type,mcp-session-id'
        }
      });

      expect(response.statusCode).toBe(204);
      expect(response.headers['access-control-allow-methods']).toContain('POST');
      expect(response.headers['access-control-allow-methods']).toContain('GET');
      expect(response.headers['access-control-allow-methods']).toContain('DELETE');
      expect(response.headers['access-control-allow-headers']).toContain('mcp-session-id');
    });
  });

  describe('POST /mcp/response', () => {
    it('should submit response for valid request', async () => {
      const sessionId = sessionManager.createSession();
      
      // Queue a request
      sessionManager.queueRequest(sessionId, {
        id: 'req-123',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      });

      const response = await app.inject({
        method: 'POST',
        url: '/mcp/response',
        headers: {
          'content-type': 'application/json',
          'mcp-session-id': sessionId
        },
        payload: {
          requestId: 'req-123',
          response: 'Test answer'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      
      // Verify response was recorded
      const queue = sessionManager.getQueue(sessionId);
      expect(queue[0].status).toBe('completed');
      expect(queue[0].response?.response).toBe('Test answer');
    });

    it('should return error for invalid session', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/mcp/response',
        headers: {
          'content-type': 'application/json',
          'mcp-session-id': 'invalid-session'
        },
        payload: {
          requestId: 'req-123',
          response: 'Test answer'
        }
      });

      expect(response.statusCode).toBe(400);
    });
  });
});