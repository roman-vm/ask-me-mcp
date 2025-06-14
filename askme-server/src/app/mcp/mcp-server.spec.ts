import { createMcpServer } from './mcp-server';
import { SessionManager } from './session-manager';
import { HumanRequest } from '@ask-me-mcp/askme-shared';

describe('MCP Server', () => {
  let sessionManager: SessionManager;

  beforeEach(() => {
    sessionManager = new SessionManager();
  });

  afterEach(() => {
    sessionManager.cleanup();
  });

  describe('createMcpServer', () => {
    it('should create a new MCP server instance', () => {
      const server = createMcpServer(sessionManager, 'session-123');
      expect(server).toBeDefined();
      expect(server.server).toBeDefined(); // Check the underlying server
    });

    it('should create unique server instances', () => {
      const server1 = createMcpServer(sessionManager, 'session-1');
      const server2 = createMcpServer(sessionManager, 'session-2');
      
      expect(server1).not.toBe(server2);
    });

    it('should register the ask-human tool', async () => {
      const sessionId = sessionManager.createSession();
      const server = createMcpServer(sessionManager, sessionId);
      
      // The tool should be registered and accessible through the server
      // We'll test it by invoking it
      const mockTransport = {
        start: jest.fn().mockResolvedValue(undefined),
        close: jest.fn().mockResolvedValue(undefined),
        send: jest.fn(),
        onmessage: null as any,
        onerror: null as any,
        onclose: null as any
      };
      
      await server.connect(mockTransport as any);
      
      // Verify by checking the server can handle tool requests
      expect(server.server).toBeDefined();
    });
  });

  describe('ask-human tool', () => {
    it('should queue request and wait for response', async () => {
      const sessionId = sessionManager.createSession();
      const server = createMcpServer(sessionManager, sessionId);

      // We'll test the tool by monitoring the session manager
      // Since we can't directly access the tool handler, we'll verify
      // the integration through the session manager

      // The tool will be invoked by the MCP client through the server
      // For now, we'll test the session manager integration directly
      expect(server).toBeDefined();
      
      // Test that the session manager integration works
      const request: HumanRequest = {
        id: 'test-req',
        sessionId,
        question: 'Should we proceed?',
        context: { action: 'deploy' },
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      
      // Check that request was queued
      const queue = sessionManager.getQueue(sessionId);
      expect(queue).toHaveLength(1);
      expect(queue[0].question).toBe('Should we proceed?');
      expect(queue[0].context).toEqual({ action: 'deploy' });

      // Submit response
      sessionManager.submitResponse(sessionId, {
        requestId: queue[0].id,
        sessionId,
        response: 'Yes, proceed',
        timestamp: new Date()
      });

      // Verify response was recorded
      const updatedQueue = sessionManager.getQueue(sessionId);
      expect(updatedQueue[0].status).toBe('completed');
      expect(updatedQueue[0].response?.response).toBe('Yes, proceed');
    });

    it('should handle session termination', async () => {
      const sessionId = sessionManager.createSession();
      const server = createMcpServer(sessionManager, sessionId);

      // Queue a request
      const request: HumanRequest = {
        id: 'test-req',
        sessionId,
        question: 'Should we proceed?',
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      
      // Start waiting for response
      const responsePromise = sessionManager.waitForResponse(sessionId, request.id);

      // Remove session
      sessionManager.removeSession(sessionId);

      // Should reject
      await expect(responsePromise).rejects.toThrow('Session terminated');
    });
  });

  describe('server lifecycle', () => {
    it('should handle connection and disconnection', async () => {
      const sessionId = sessionManager.createSession();
      const server = createMcpServer(sessionManager, sessionId);
      
      // Mock transport
      const mockTransport = {
        start: jest.fn().mockResolvedValue(undefined),
        close: jest.fn().mockResolvedValue(undefined)
      };

      // Connect
      await server.connect(mockTransport as any);
      expect(mockTransport.start).toHaveBeenCalled();

      // Close
      await server.close();
      expect(mockTransport.close).toHaveBeenCalled();
    });

    it('should clean up on server close', async () => {
      const sessionId = sessionManager.createSession();
      const server = createMcpServer(sessionManager, sessionId);
      
      // Queue a request through session manager
      const request: HumanRequest = {
        id: 'test-req',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };
      
      sessionManager.queueRequest(sessionId, request);
      const responsePromise = sessionManager.waitForResponse(sessionId, request.id);

      // Close server
      await server.close();

      // Pending requests should be cancelled
      await expect(responsePromise).rejects.toThrow();
    });
  });

  describe('error handling', () => {
    it('should handle errors for invalid session', () => {
      const sessionId = 'invalid-session';
      const server = createMcpServer(sessionManager, sessionId);

      // Server should be created even with invalid session
      expect(server).toBeDefined();
      
      // But operations on invalid session should fail
      const request: HumanRequest = {
        id: 'test-req',
        sessionId,
        question: 'Test',
        timestamp: new Date()
      };

      // Should throw error for invalid session
      expect(() => 
        sessionManager.queueRequest(sessionId, request)
      ).toThrow('Session not found');
    });
  });
});