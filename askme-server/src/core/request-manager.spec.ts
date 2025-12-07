/**
 * Request Manager Test Suite
 * 
 * Tests for request storage, lifecycle management, and reconnection support
 */

import { RequestManager, PendingRequest } from './request-manager.js';

describe('RequestManager', () => {
  let requestManager: RequestManager;

  beforeEach(() => {
    requestManager = new RequestManager();
  });

  describe('Basic Operations', () => {
    it('should store and retrieve pending requests', () => {
      const resolve = jest.fn();
      const reject = jest.fn();
      
      requestManager.addPendingRequest('req-1', resolve, reject);
      
      expect(requestManager.hasPendingRequest('req-1')).toBe(true);
      const stored = requestManager.getPendingRequest('req-1');
      expect(stored).toBeDefined();
      expect(stored?.requestId).toBe('req-1');
    });

    it('should remove pending requests', () => {
      const resolve = jest.fn();
      const reject = jest.fn();
      
      requestManager.addPendingRequest('req-1', resolve, reject);
      requestManager.removePendingRequest('req-1');
      
      expect(requestManager.hasPendingRequest('req-1')).toBe(false);
    });

    it('should return all pending request IDs', () => {
      requestManager.addPendingRequest('req-1', jest.fn(), jest.fn());
      requestManager.addPendingRequest('req-2', jest.fn(), jest.fn());
      
      const ids = requestManager.getPendingRequestIds();
      expect(ids).toHaveLength(2);
      expect(ids).toContain('req-1');
      expect(ids).toContain('req-2');
    });

    it('should return correct count of pending requests', () => {
      expect(requestManager.getPendingRequestCount()).toBe(0);
      
      requestManager.addPendingRequest('req-1', jest.fn(), jest.fn());
      expect(requestManager.getPendingRequestCount()).toBe(1);
      
      requestManager.addPendingRequest('req-2', jest.fn(), jest.fn());
      expect(requestManager.getPendingRequestCount()).toBe(2);
    });

    it('should clear all pending requests', () => {
      requestManager.addPendingRequest('req-1', jest.fn(), jest.fn());
      requestManager.addPendingRequest('req-2', jest.fn(), jest.fn());
      
      requestManager.clearAllPendingRequests();
      
      expect(requestManager.getPendingRequestCount()).toBe(0);
    });
  });

  describe('Request Data Storage for Reconnection', () => {
    it('should store request data alongside resolve/reject', () => {
      const requestData = {
        id: 'req-1',
        question: 'Test question?',
        type: 'single-question' as const,
        timestamp: new Date(),
        context: { foo: 'bar' }
      };
      
      requestManager.addPendingRequest('req-1', jest.fn(), jest.fn(), requestData);
      
      const stored = requestManager.getPendingRequest('req-1');
      expect(stored?.requestData).toEqual(requestData);
    });

    it('should retrieve all pending requests with their data', () => {
      const requestData1 = {
        id: 'req-1',
        question: 'Question 1?',
        type: 'single-question' as const,
        timestamp: new Date()
      };
      const requestData2 = {
        id: 'req-2',
        question: 'Question 2?',
        type: 'multiple-choice' as const,
        timestamp: new Date(),
        context: { questions: [] }
      };
      
      requestManager.addPendingRequest('req-1', jest.fn(), jest.fn(), requestData1);
      requestManager.addPendingRequest('req-2', jest.fn(), jest.fn(), requestData2);
      
      const allRequests = requestManager.getPendingRequestsWithData();
      expect(allRequests).toHaveLength(2);
      expect(allRequests[0].requestData).toEqual(requestData1);
      expect(allRequests[1].requestData).toEqual(requestData2);
    });

    it('should return empty array when no pending requests', () => {
      const allRequests = requestManager.getPendingRequestsWithData();
      expect(allRequests).toHaveLength(0);
    });

    it('should work without request data (backward compatibility)', () => {
      requestManager.addPendingRequest('req-1', jest.fn(), jest.fn());
      
      const stored = requestManager.getPendingRequest('req-1');
      expect(stored?.requestData).toBeUndefined();
    });
  });
});
