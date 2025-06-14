import { Injectable, signal, computed, effect } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { 
  HumanRequest, 
  HumanResponse, 
  ServerMessage, 
  MessageType,
  QueuedRequest 
} from '@ask-me-mcp/askme-shared';

/**
 * Service for communicating with the MCP server
 * 
 * @remarks
 * This service manages the real-time connection to the MCP server
 * using Server-Sent Events (SSE) and HTTP POST for responses.
 * It uses Angular signals for reactive state management.
 * 
 * @example
 * ```typescript
 * const mcpClient = inject(McpClientService);
 * 
 * // Connect to a session
 * mcpClient.connect(sessionId);
 * 
 * // React to new requests
 * effect(() => {
 *   const activeRequest = mcpClient.activeRequest();
 *   if (activeRequest) {
 *     console.log('New request:', activeRequest.question);
 *   }
 * });
 * 
 * // Send a response
 * mcpClient.sendResponse(requestId, 'Approved').subscribe();
 * ```
 * 
 * @mermaid
 * graph LR
 *   Service[MCP Client Service] -->|SSE| Server[MCP Server]
 *   Server -->|New Requests| Service
 *   Service -->|Signals| UI[Angular Components]
 *   UI -->|sendResponse| Service
 *   Service -->|HTTP POST| Server
 */
@Injectable({
  providedIn: 'root'
})
export class McpClientService {
  private readonly baseUrl = 'http://localhost:3000';
  private eventSource?: EventSource;
  private reconnectTimeout?: number;
  private reconnectDelay = 5000; // 5 seconds

  /**
   * Current session ID
   */
  readonly sessionId = signal<string | null>(null);

  /**
   * Connection status
   */
  readonly connected = signal(false);

  /**
   * List of requests in the queue
   */
  readonly requests = signal<QueuedRequest[]>([]);

  /**
   * Currently active request (first pending)
   */
  readonly activeRequest = computed(() => {
    const reqs = this.requests();
    return reqs.find(r => r.status === 'pending' || r.status === 'active') || null;
  });

  /**
   * Total number of requests
   */
  readonly requestCount = computed(() => this.requests().length);

  /**
   * Number of pending requests
   */
  readonly pendingCount = computed(() => 
    this.requests().filter(r => r.status === 'pending' || r.status === 'active').length
  );

  constructor(private http: HttpClient) {
    // Log connection status changes
    effect(() => {
      console.log('MCP Client connection status:', this.connected());
    });
  }

  /**
   * Connect to an MCP session
   * 
   * @param sessionId - The session ID to connect to
   */
  connect(sessionId: string): void {
    this.disconnect();
    
    this.sessionId.set(sessionId);
    this.setupEventSource(sessionId);
  }

  /**
   * Disconnect from the current session
   */
  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = undefined;
    }
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = undefined;
    }
    
    this.sessionId.set(null);
    this.connected.set(false);
    this.requests.set([]);
  }

  /**
   * Send a response for a request
   * 
   * @param requestId - The request ID to respond to
   * @param response - The human's response text
   * @returns Observable that completes when response is sent
   */
  sendResponse(requestId: string, response: string): Observable<any> {
    const sessionId = this.sessionId();
    if (!sessionId) {
      return throwError(() => new Error('Not connected to session'));
    }

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'mcp-session-id': sessionId
    });

    return this.http.post(`${this.baseUrl}/mcp/response`, {
      requestId,
      response
    }, { headers });
  }

  /**
   * Set up the EventSource connection
   */
  private setupEventSource(sessionId: string): void {
    const url = `${this.baseUrl}/mcp/browser-events?sessionId=${sessionId}`;
    this.eventSource = new EventSource(url);

    this.eventSource.onopen = () => {
      console.log('SSE connection established');
      this.connected.set(true);
    };

    this.eventSource.onmessage = (event) => {
      try {
        const message: ServerMessage = JSON.parse(event.data);
        this.handleMessage(message);
      } catch (error) {
        console.error('Failed to parse SSE message:', error);
      }
    };

    this.eventSource.onerror = (error) => {
      console.error('SSE connection error:', error);
      this.connected.set(false);
      
      // Attempt reconnection
      if (!this.reconnectTimeout) {
        this.reconnectTimeout = window.setTimeout(() => {
          this.reconnectTimeout = undefined;
          if (this.sessionId()) {
            console.log('Attempting to reconnect...');
            this.setupEventSource(this.sessionId()!);
          }
        }, this.reconnectDelay);
      }
    };
  }

  /**
   * Handle incoming server messages
   */
  private handleMessage(message: ServerMessage): void {
    switch (message.type) {
      case MessageType.NEW_REQUEST:
        const request = message.data as HumanRequest;
        this.requests.update(requests => [...requests, {
          ...request,
          status: 'pending'
        }]);
        break;

      case MessageType.REQUEST_UPDATE:
        const update = message.data as QueuedRequest;
        this.requests.update(requests => 
          requests.map(r => r.id === update.id ? update : r)
        );
        break;

      case MessageType.SESSION_UPDATE:
        // Handle session updates if needed
        break;

      case MessageType.ERROR:
        console.error('Server error:', message.data);
        break;
    }
  }
}