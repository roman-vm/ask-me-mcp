import { randomUUID } from 'crypto';
import {
  HumanRequest,
  HumanResponse,
  QueuedRequest,
  SessionInfo
} from '@ask-me-mcp/askme-shared';

/**
 * Manages MCP sessions with request queuing and lifecycle
 * 
 * @remarks
 * This class handles multiple concurrent MCP sessions, each with its own
 * request queue. It ensures proper session isolation and FIFO processing
 * of requests within each session.
 * 
 * @example
 * ```typescript
 * const manager = new SessionManager();
 * 
 * // Create a new session
 * const sessionId = manager.createSession();
 * 
 * // Queue a request
 * manager.queueRequest(sessionId, {
 *   id: 'req-123',
 *   sessionId,
 *   question: 'Please approve this action',
 *   timestamp: new Date()
 * });
 * 
 * // Wait for human response
 * const response = await manager.waitForResponse(sessionId, 'req-123');
 * console.log('Human said:', response.response);
 * ```
 * 
 * @mermaid
 * stateDiagram-v2
 *   [*] --> Created: createSession()
 *   Created --> Active: queueRequest()
 *   Active --> Active: queueRequest()
 *   Active --> Waiting: waitForResponse()
 *   Waiting --> Active: submitResponse()
 *   Active --> [*]: removeSession()
 */
export class SessionManager {
  /** Map of session IDs to session data */
  private sessions = new Map<string, SessionData>();
  
  /** Map of request IDs to response resolvers */
  private responseResolvers = new Map<string, ResponseResolver>();

  /**
   * Creates a new session with a unique ID
   * 
   * @returns The session ID
   * 
   * @example
   * ```typescript
   * const sessionId = manager.createSession();
   * console.log(sessionId); // e.g., "550e8400-e29b-41d4-a716-446655440000"
   * ```
   */
  createSession(sessionId?: string): string {
    const id = sessionId || randomUUID();
    this.sessions.set(id, {
      info: {
        id: id,
        createdAt: new Date(),
        pendingRequests: 0,
        totalRequests: 0
      },
      queue: []
    });
    return id;
  }

  /**
   * Gets session information
   * 
   * @param sessionId - The session ID
   * @returns Session info or undefined if not found
   */
  getSession(sessionId: string): SessionInfo | undefined {
    return this.sessions.get(sessionId)?.info;
  }

  /**
   * Gets the request queue for a session
   * 
   * @param sessionId - The session ID
   * @returns Array of queued requests
   */
  getQueue(sessionId: string): QueuedRequest[] {
    return this.sessions.get(sessionId)?.queue || [];
  }

  /**
   * Adds a request to the session queue
   * 
   * @param sessionId - The session ID
   * @param request - The human request
   * @throws Error if session not found
   * 
   * @example
   * ```typescript
   * manager.queueRequest(sessionId, {
   *   id: 'req-123',
   *   sessionId,
   *   question: 'Should we proceed with deployment?',
   *   context: { environment: 'production' },
   *   timestamp: new Date()
   * });
   * ```
   */
  queueRequest(sessionId: string, request: HumanRequest): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    const queuedRequest: QueuedRequest = {
      ...request,
      status: 'pending'
    };

    session.queue.push(queuedRequest);
    session.info.pendingRequests++;
    session.info.totalRequests++;
  }

  /**
   * Gets the active (first pending) request for a session
   * 
   * @param sessionId - The session ID
   * @returns The active request or undefined
   */
  getActiveRequest(sessionId: string): QueuedRequest | undefined {
    const queue = this.getQueue(sessionId);
    const active = queue.find(req => req.status === 'pending');
    if (active) {
      active.status = 'active';
    }
    return active;
  }

  /**
   * Waits for a response to a specific request
   * 
   * @param sessionId - The session ID
   * @param requestId - The request ID
   * @param timeoutMs - Optional timeout in milliseconds (default: no timeout)
   * @returns Promise that resolves with the response
   * @throws Error on timeout or session termination
   * 
   * @example
   * ```typescript
   * try {
   *   const response = await manager.waitForResponse(sessionId, 'req-123');
   *   console.log('Human responded:', response.response);
   * } catch (error) {
   *   console.error('Failed to get response:', error);
   * }
   * ```
   */
  async waitForResponse(
    sessionId: string,
    requestId: string,
    timeoutMs?: number
  ): Promise<HumanResponse> {
    return new Promise((resolve, reject) => {
      const resolverKey = `${sessionId}:${requestId}`;
      
      // Store the resolver
      this.responseResolvers.set(resolverKey, { resolve, reject });

      // Set up timeout if specified
      if (timeoutMs) {
        setTimeout(() => {
          const resolver = this.responseResolvers.get(resolverKey);
          if (resolver) {
            this.responseResolvers.delete(resolverKey);
            resolver.reject(new Error('Request timeout'));
          }
        }, timeoutMs);
      }
    });
  }

  /**
   * Submits a response for a request
   * 
   * @param sessionId - The session ID
   * @param response - The human response
   * 
   * @example
   * ```typescript
   * manager.submitResponse(sessionId, {
   *   requestId: 'req-123',
   *   sessionId,
   *   response: 'Yes, proceed with deployment',
   *   timestamp: new Date()
   * });
   * ```
   */
  submitResponse(sessionId: string, response: HumanResponse): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return;
    }

    // Find the request in the queue
    const request = session.queue.find(req => req.id === response.requestId);
    if (request) {
      request.status = 'completed';
      request.response = response;
      session.info.pendingRequests--;
    }

    // Resolve any waiting promise
    const resolverKey = `${sessionId}:${response.requestId}`;
    const resolver = this.responseResolvers.get(resolverKey);
    if (resolver) {
      this.responseResolvers.delete(resolverKey);
      resolver.resolve(response);
    }
  }

  /**
   * Removes a session and cancels all pending requests
   * 
   * @param sessionId - The session ID
   */
  removeSession(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return;
    }

    // Cancel all pending requests
    session.queue.forEach(request => {
      if (request.status === 'pending' || request.status === 'active') {
        const resolverKey = `${sessionId}:${request.id}`;
        const resolver = this.responseResolvers.get(resolverKey);
        if (resolver) {
          this.responseResolvers.delete(resolverKey);
          resolver.reject(new Error('Session terminated'));
        }
      }
    });

    this.sessions.delete(sessionId);
  }

  /**
   * Cleans up all sessions (for testing)
   */
  cleanup(): void {
    // Cancel all pending requests
    this.responseResolvers.forEach(resolver => {
      resolver.reject(new Error('Manager cleanup'));
    });
    
    this.sessions.clear();
    this.responseResolvers.clear();
  }
}

/**
 * Internal session data structure
 */
interface SessionData {
  info: SessionInfo;
  queue: QueuedRequest[];
}

/**
 * Response resolver for promises
 */
interface ResponseResolver {
  resolve: (response: HumanResponse) => void;
  reject: (error: Error) => void;
}