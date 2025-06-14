import { SessionManager } from './session-manager';
import { HumanRequest, HumanResponse } from '@ask-me-mcp/askme-shared';

describe('SessionManager', () => {
  let sessionManager: SessionManager;

  beforeEach(() => {
    sessionManager = new SessionManager();
  });

  afterEach(() => {
    // Clean up all sessions after each test
    sessionManager.cleanup();
  });

  describe('createSession', () => {
    it('should create a new session with unique ID', () => {
      const sessionId1 = sessionManager.createSession();
      const sessionId2 = sessionManager.createSession();

      expect(sessionId1).toBeTruthy();
      expect(sessionId2).toBeTruthy();
      expect(sessionId1).not.toBe(sessionId2);
      expect(sessionId1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it('should initialize session with empty queue', () => {
      const sessionId = sessionManager.createSession();
      const session = sessionManager.getSession(sessionId);

      expect(session).toBeDefined();
      expect(session?.pendingRequests).toBe(0);
      expect(session?.totalRequests).toBe(0);
    });
  });

  describe('getSession', () => {
    it('should return session info for valid session', () => {
      const sessionId = sessionManager.createSession();
      const session = sessionManager.getSession(sessionId);

      expect(session).toBeDefined();
      expect(session?.id).toBe(sessionId);
      expect(session?.createdAt).toBeInstanceOf(Date);
    });

    it('should return undefined for invalid session', () => {
      const session = sessionManager.getSession('invalid-session-id');
      expect(session).toBeUndefined();
    });
  });

  describe('queueRequest', () => {
    it('should add request to session queue', () => {
      const sessionId = sessionManager.createSession();
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      const session = sessionManager.getSession(sessionId);

      expect(session?.pendingRequests).toBe(1);
      expect(session?.totalRequests).toBe(1);
    });

    it('should throw error for invalid session', () => {
      const request: HumanRequest = {
        id: 'req-1',
        sessionId: 'invalid',
        question: 'Test question',
        timestamp: new Date()
      };

      expect(() => sessionManager.queueRequest('invalid', request)).toThrow('Session not found');
    });

    it('should maintain FIFO order for multiple requests', () => {
      const sessionId = sessionManager.createSession();
      const requests: HumanRequest[] = [
        { id: 'req-1', sessionId, question: 'Question 1', timestamp: new Date() },
        { id: 'req-2', sessionId, question: 'Question 2', timestamp: new Date() },
        { id: 'req-3', sessionId, question: 'Question 3', timestamp: new Date() }
      ];

      requests.forEach(req => sessionManager.queueRequest(sessionId, req));
      
      const queue = sessionManager.getQueue(sessionId);
      expect(queue).toHaveLength(3);
      expect(queue[0].id).toBe('req-1');
      expect(queue[1].id).toBe('req-2');
      expect(queue[2].id).toBe('req-3');
    });
  });

  describe('waitForResponse', () => {
    it('should resolve when response is provided', async () => {
      const sessionId = sessionManager.createSession();
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      
      // Start waiting for response
      const responsePromise = sessionManager.waitForResponse(sessionId, 'req-1');

      // Simulate response after a delay
      setTimeout(() => {
        const response: HumanResponse = {
          requestId: 'req-1',
          sessionId,
          response: 'Test response',
          timestamp: new Date()
        };
        sessionManager.submitResponse(sessionId, response);
      }, 10);

      const result = await responsePromise;
      expect(result.response).toBe('Test response');
    });

    it('should handle timeout gracefully', async () => {
      const sessionId = sessionManager.createSession();
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      
      // Wait with a short timeout
      await expect(
        sessionManager.waitForResponse(sessionId, 'req-1', 100)
      ).rejects.toThrow('Request timeout');
    });

    it('should not timeout by default (indefinite wait)', async () => {
      const sessionId = sessionManager.createSession();
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      
      const responsePromise = sessionManager.waitForResponse(sessionId, 'req-1');
      
      // Simulate a long delay
      setTimeout(() => {
        const response: HumanResponse = {
          requestId: 'req-1',
          sessionId,
          response: 'Late response',
          timestamp: new Date()
        };
        sessionManager.submitResponse(sessionId, response);
      }, 500);

      const result = await responsePromise;
      expect(result.response).toBe('Late response');
    });
  });

  describe('submitResponse', () => {
    it('should update request status to completed', () => {
      const sessionId = sessionManager.createSession();
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      
      const response: HumanResponse = {
        requestId: 'req-1',
        sessionId,
        response: 'Test response',
        timestamp: new Date()
      };
      
      sessionManager.submitResponse(sessionId, response);
      
      const queue = sessionManager.getQueue(sessionId);
      expect(queue[0].status).toBe('completed');
      expect(queue[0].response).toEqual(response);
    });

    it('should reduce pending request count', () => {
      const sessionId = sessionManager.createSession();
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      expect(sessionManager.getSession(sessionId)?.pendingRequests).toBe(1);
      
      const response: HumanResponse = {
        requestId: 'req-1',
        sessionId,
        response: 'Test response',
        timestamp: new Date()
      };
      
      sessionManager.submitResponse(sessionId, response);
      expect(sessionManager.getSession(sessionId)?.pendingRequests).toBe(0);
    });
  });

  describe('removeSession', () => {
    it('should remove session and all its data', () => {
      const sessionId = sessionManager.createSession();
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      sessionManager.removeSession(sessionId);

      expect(sessionManager.getSession(sessionId)).toBeUndefined();
      expect(sessionManager.getQueue(sessionId)).toEqual([]);
    });

    it('should cancel pending requests', async () => {
      const sessionId = sessionManager.createSession();
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };

      sessionManager.queueRequest(sessionId, request);
      const responsePromise = sessionManager.waitForResponse(sessionId, 'req-1');
      
      sessionManager.removeSession(sessionId);
      
      await expect(responsePromise).rejects.toThrow('Session terminated');
    });
  });

  describe('concurrent sessions', () => {
    it('should handle multiple sessions independently', () => {
      const session1 = sessionManager.createSession();
      const session2 = sessionManager.createSession();

      const request1: HumanRequest = {
        id: 'req-1',
        sessionId: session1,
        question: 'Question for session 1',
        timestamp: new Date()
      };

      const request2: HumanRequest = {
        id: 'req-2',
        sessionId: session2,
        question: 'Question for session 2',
        timestamp: new Date()
      };

      sessionManager.queueRequest(session1, request1);
      sessionManager.queueRequest(session2, request2);

      expect(sessionManager.getQueue(session1)).toHaveLength(1);
      expect(sessionManager.getQueue(session2)).toHaveLength(1);
      expect(sessionManager.getQueue(session1)[0].question).toBe('Question for session 1');
      expect(sessionManager.getQueue(session2)[0].question).toBe('Question for session 2');
    });
  });

  describe('getActiveRequest', () => {
    it('should return the first pending request', () => {
      const sessionId = sessionManager.createSession();
      const requests: HumanRequest[] = [
        { id: 'req-1', sessionId, question: 'Question 1', timestamp: new Date() },
        { id: 'req-2', sessionId, question: 'Question 2', timestamp: new Date() }
      ];

      requests.forEach(req => sessionManager.queueRequest(sessionId, req));
      
      const active = sessionManager.getActiveRequest(sessionId);
      expect(active?.id).toBe('req-1');
      expect(active?.status).toBe('active');
    });

    it('should return undefined if no pending requests', () => {
      const sessionId = sessionManager.createSession();
      const active = sessionManager.getActiveRequest(sessionId);
      expect(active).toBeUndefined();
    });
  });
});