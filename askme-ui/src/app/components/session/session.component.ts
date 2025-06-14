import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { McpClientService } from '../../services/mcp-client.service';
import { NotificationService } from '../../services/notification.service';
import { RequestDisplayComponent } from '../request-display/request-display.component';
import { ResponseInputComponent } from '../response-input/response-input.component';
import { RequestQueueComponent } from '../request-queue/request-queue.component';

/**
 * Main session view component
 * 
 * @remarks
 * This component manages the MCP session UI, displaying the current
 * request, queue, and response input. It connects to the MCP server
 * via SSE and handles the request/response flow.
 * 
 * @example
 * ```html
 * <app-session></app-session>
 * ```
 * 
 * @mermaid
 * graph TB
 *   Session[Session Component] --> Display[Request Display]
 *   Session --> Input[Response Input]
 *   Session --> Queue[Request Queue]
 *   Session --> Service[MCP Client Service]
 *   Service --> Server[MCP Server]
 */
@Component({
  selector: 'app-session',
  standalone: true,
  imports: [
    CommonModule,
    RequestDisplayComponent,
    ResponseInputComponent,
    RequestQueueComponent
  ],
  template: `
    <div class="session-container">
      <header class="session-header">
        <h1>MCP Session: {{ sessionId }}</h1>
        <div class="connection-status" [class.connected]="connected()">
          <span class="status-indicator"></span>
          {{ connected() ? 'Connected' : 'Disconnected' }}
        </div>
      </header>

      <main class="session-content">
        <section class="current-request">
          <h2>Current Request</h2>
          @if (activeRequest(); as request) {
            <app-request-display [request]="request"></app-request-display>
            <app-response-input 
              [requestId]="request.id"
              (responseSubmitted)="onResponseSubmitted($event)">
            </app-response-input>
          } @else {
            <div class="no-request">
              <p>No active request</p>
            </div>
          }
        </section>

        <aside class="request-queue">
          <h2>Request Queue ({{ pendingCount() }})</h2>
          <app-request-queue [requests]="requests()"></app-request-queue>
        </aside>
      </main>
    </div>
  `,
  styles: [`
    .session-container {
      height: 100vh;
      display: flex;
      flex-direction: column;
      background: var(--bg-primary, #f5f5f5);
    }

    .session-header {
      background: var(--bg-secondary, #fff);
      border-bottom: 1px solid var(--border-color, #e0e0e0);
      padding: 1rem 2rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .session-header h1 {
      margin: 0;
      font-size: 1.5rem;
      color: var(--text-primary, #333);
    }

    .connection-status {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--text-secondary, #666);
    }

    .status-indicator {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--status-disconnected, #dc3545);
    }

    .connection-status.connected .status-indicator {
      background: var(--status-connected, #28a745);
    }

    .session-content {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 300px;
      gap: 2rem;
      padding: 2rem;
      overflow: hidden;
    }

    .current-request {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .current-request h2,
    .request-queue h2 {
      margin: 0 0 1rem 0;
      font-size: 1.25rem;
      color: var(--text-primary, #333);
    }

    .no-request {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg-secondary, #fff);
      border-radius: 8px;
      padding: 2rem;
    }

    .no-request p {
      margin: 0;
      color: var(--text-secondary, #666);
    }

    .request-queue {
      background: var(--bg-secondary, #fff);
      border-radius: 8px;
      padding: 1.5rem;
      overflow-y: auto;
    }

    @media (max-width: 768px) {
      .session-content {
        grid-template-columns: 1fr;
      }

      .request-queue {
        order: -1;
        max-height: 200px;
      }
    }
  `]
})
export class SessionComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private mcpClient = inject(McpClientService);
  private notifications = inject(NotificationService);

  sessionId: string = '';
  
  // Expose service signals
  connected = this.mcpClient.connected;
  requests = this.mcpClient.requests;
  activeRequest = this.mcpClient.activeRequest;
  pendingCount = this.mcpClient.pendingCount;

  ngOnInit() {
    // Get session ID from route params
    this.sessionId = this.route.snapshot.params['sessionId'];
    
    if (!this.sessionId) {
      // Redirect to home if no session ID
      this.router.navigate(['/']);
      return;
    }

    // Request notification permission
    if (this.notifications.isSupported() && 
        this.notifications.permission() === 'default') {
      this.notifications.requestPermission();
    }

    // Connect to session
    this.mcpClient.connect(this.sessionId);
  }

  ngOnDestroy() {
    // Disconnect when component is destroyed
    this.mcpClient.disconnect();
  }

  onResponseSubmitted(response: { requestId: string; response: string }) {
    this.mcpClient.sendResponse(response.requestId, response.response)
      .subscribe({
        next: () => {
          console.log('Response sent successfully');
        },
        error: (err) => {
          console.error('Failed to send response:', err);
          // TODO: Show error toast
        }
      });
  }
}