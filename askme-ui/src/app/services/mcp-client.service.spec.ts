import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { McpClientService } from './mcp-client.service';
import { HumanRequest, HumanResponse, MessageType, ServerMessage } from '@ask-me-mcp/askme-shared';

describe('McpClientService', () => {
  let service: McpClientService;
  let httpMock: HttpTestingController;
  let mockEventSource: any;

  // Mock EventSource
  beforeEach(() => {
    mockEventSource = {
      onmessage: null,
      onerror: null,
      onopen: null,
      close: jest.fn(),
      readyState: 0 // CONNECTING
    };

    // Define EventSource constants
    (global as any).EventSource = jest.fn(() => mockEventSource);
    (global as any).EventSource.CONNECTING = 0;
    (global as any).EventSource.OPEN = 1;
    (global as any).EventSource.CLOSED = 2;
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [McpClientService]
    });
    service = TestBed.inject(McpClientService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    service.disconnect();
  });

  describe('connect', () => {
    it('should establish SSE connection', () => {
      const sessionId = 'test-session-123';
      
      service.connect(sessionId);
      
      expect(EventSource).toHaveBeenCalledWith(
        `http://localhost:3000/mcp/browser-events?sessionId=${sessionId}`
      );
      expect(service.connected()).toBe(false); // Not connected until onopen
      
      // Simulate connection open
      mockEventSource.readyState = 1; // OPEN
      mockEventSource.onopen({});
      
      expect(service.connected()).toBe(true);
    });

    it('should update sessionId signal', () => {
      const sessionId = 'test-session-123';
      
      service.connect(sessionId);
      
      expect(service.sessionId()).toBe(sessionId);
    });

    it('should handle SSE messages', () => {
      const sessionId = 'test-session-123';
      service.connect(sessionId);
      
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };
      
      const message: ServerMessage<HumanRequest> = {
        type: MessageType.NEW_REQUEST,
        data: request,
        timestamp: new Date()
      };
      
      // Simulate SSE message
      mockEventSource.onmessage({
        data: JSON.stringify(message)
      });
      
      expect(service.requests()).toHaveLength(1);
      expect(service.requests()[0]).toEqual(expect.objectContaining({
        id: request.id,
        sessionId: request.sessionId,
        question: request.question,
        status: 'pending'
      }));
    });

    it('should handle reconnection on error', () => {
      jest.useFakeTimers();
      const sessionId = 'test-session-123';
      
      service.connect(sessionId);
      expect(EventSource).toHaveBeenCalledTimes(1);
      
      // Simulate error
      mockEventSource.onerror({});
      
      // Should attempt reconnection after delay
      jest.advanceTimersByTime(5000);
      
      expect(EventSource).toHaveBeenCalledTimes(2);
      
      jest.useRealTimers();
    });
  });

  describe('disconnect', () => {
    it('should close SSE connection', () => {
      const sessionId = 'test-session-123';
      service.connect(sessionId);
      
      service.disconnect();
      
      expect(mockEventSource.close).toHaveBeenCalled();
      expect(service.connected()).toBe(false);
      expect(service.sessionId()).toBe(null);
    });

    it('should clear requests', () => {
      const sessionId = 'test-session-123';
      service.connect(sessionId);
      
      // Add a request
      const request: HumanRequest = {
        id: 'req-1',
        sessionId,
        question: 'Test question',
        timestamp: new Date()
      };
      
      mockEventSource.onmessage({
        data: JSON.stringify({
          type: MessageType.NEW_REQUEST,
          data: request,
          timestamp: new Date()
        })
      });
      
      expect(service.requests()).toHaveLength(1);
      
      service.disconnect();
      
      expect(service.requests()).toHaveLength(0);
    });
  });

  describe('sendResponse', () => {
    it('should send response via HTTP POST', () => {
      const sessionId = 'test-session-123';
      const requestId = 'req-1';
      const response = 'Test response';
      
      service.connect(sessionId);
      
      service.sendResponse(requestId, response).subscribe();
      
      const req = httpMock.expectOne('http://localhost:3000/mcp/response');
      expect(req.request.method).toBe('POST');
      expect(req.request.headers.get('mcp-session-id')).toBe(sessionId);
      expect(req.request.body).toEqual({
        requestId,
        response
      });
      
      req.flush({ success: true });
    });

    it('should throw error if not connected', (done) => {
      service.sendResponse('req-1', 'Test response').subscribe({
        error: (err) => {
          expect(err.message).toBe('Not connected to session');
          done();
        }
      });
    });
  });

  describe('activeRequest', () => {
    it('should compute the first pending request', () => {
      const sessionId = 'test-session-123';
      service.connect(sessionId);
      
      // Add multiple requests
      const requests: HumanRequest[] = [
        {
          id: 'req-1',
          sessionId,
          question: 'Question 1',
          timestamp: new Date()
        },
        {
          id: 'req-2',
          sessionId,
          question: 'Question 2',
          timestamp: new Date()
        }
      ];
      
      requests.forEach(req => {
        mockEventSource.onmessage({
          data: JSON.stringify({
            type: MessageType.NEW_REQUEST,
            data: req,
            timestamp: new Date()
          })
        });
      });
      
      expect(service.activeRequest()?.id).toBe('req-1');
    });

    it('should return null if no requests', () => {
      const sessionId = 'test-session-123';
      service.connect(sessionId);
      
      expect(service.activeRequest()).toBeNull();
    });
  });

  describe('requestCount', () => {
    it('should compute total request count', () => {
      const sessionId = 'test-session-123';
      service.connect(sessionId);
      
      expect(service.requestCount()).toBe(0);
      
      // Add a request
      mockEventSource.onmessage({
        data: JSON.stringify({
          type: MessageType.NEW_REQUEST,
          data: {
            id: 'req-1',
            sessionId,
            question: 'Test',
            timestamp: new Date()
          },
          timestamp: new Date()
        })
      });
      
      expect(service.requestCount()).toBe(1);
    });
  });

  describe('error handling', () => {
    it('should handle malformed SSE messages', () => {
      const sessionId = 'test-session-123';
      service.connect(sessionId);
      
      // Should not throw
      mockEventSource.onmessage({
        data: 'invalid json'
      });
      
      expect(service.requests()).toHaveLength(0);
    });

    it('should handle HTTP errors', () => {
      const sessionId = 'test-session-123';
      service.connect(sessionId);
      
      service.sendResponse('req-1', 'Test').subscribe({
        error: (err) => {
          expect(err.status).toBe(500);
        }
      });
      
      const req = httpMock.expectOne('http://localhost:3000/mcp/response');
      req.flush('Server error', { status: 500, statusText: 'Internal Server Error' });
    });
  });
});