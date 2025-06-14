import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { QueuedRequest } from '@ask-me-mcp/askme-shared';

/**
 * Component for displaying a human request
 * 
 * @remarks
 * This component shows the details of an MCP request including
 * the question, context, and metadata. It's used in both the
 * main view and the queue list.
 * 
 * @example
 * ```html
 * <app-request-display [request]="activeRequest"></app-request-display>
 * ```
 */
@Component({
  selector: 'app-request-display',
  standalone: true,
  imports: [CommonModule],
  template: `
    <article class="request-card" [class.active]="request.status === 'active'">
      <header class="request-header">
        <span class="request-id">{{ request.id }}</span>
        <time class="request-time" [dateTime]="request.timestamp">
          {{ formatTime(request.timestamp) }}
        </time>
      </header>
      
      <div class="request-body">
        <h3 class="request-question">{{ request.question }}</h3>
        
        @if (request.context && hasContext) {
          <details class="request-context">
            <summary>Context</summary>
            <pre>{{ formatContext(request.context) }}</pre>
          </details>
        }
      </div>
      
      <footer class="request-footer">
        <span class="request-status" [class]="'status-' + request.status">
          {{ request.status }}
        </span>
      </footer>
    </article>
  `,
  styles: [`
    .request-card {
      background: var(--card-bg, #fff);
      border: 1px solid var(--border-color, #e0e0e0);
      border-radius: 8px;
      padding: 1.5rem;
      transition: all 0.2s ease;
    }

    .request-card.active {
      border-color: var(--primary-color, #007bff);
      box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.1);
    }

    .request-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
    }

    .request-id {
      font-family: monospace;
      font-size: 0.875rem;
      color: var(--text-secondary, #666);
    }

    .request-time {
      font-size: 0.875rem;
      color: var(--text-secondary, #666);
    }

    .request-body {
      margin-bottom: 1rem;
    }

    .request-question {
      margin: 0 0 1rem 0;
      font-size: 1.125rem;
      font-weight: 500;
      color: var(--text-primary, #333);
      line-height: 1.5;
    }

    .request-context {
      margin-top: 1rem;
    }

    .request-context summary {
      cursor: pointer;
      color: var(--text-secondary, #666);
      font-size: 0.875rem;
      user-select: none;
    }

    .request-context pre {
      margin: 0.5rem 0 0 0;
      padding: 0.75rem;
      background: var(--bg-code, #f5f5f5);
      border-radius: 4px;
      font-size: 0.875rem;
      overflow-x: auto;
    }

    .request-footer {
      display: flex;
      justify-content: flex-end;
    }

    .request-status {
      display: inline-block;
      padding: 0.25rem 0.75rem;
      border-radius: 12px;
      font-size: 0.75rem;
      font-weight: 500;
      text-transform: uppercase;
    }

    .status-pending {
      background: var(--status-pending-bg, #ffc107);
      color: var(--status-pending-text, #000);
    }

    .status-active {
      background: var(--status-active-bg, #007bff);
      color: var(--status-active-text, #fff);
    }

    .status-completed {
      background: var(--status-completed-bg, #28a745);
      color: var(--status-completed-text, #fff);
    }
  `]
})
export class RequestDisplayComponent {
  @Input({ required: true }) request!: QueuedRequest;

  get hasContext(): boolean {
    return !!(this.request.context && Object.keys(this.request.context).length > 0);
  }

  formatTime(timestamp: Date | string): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    // Less than 1 minute
    if (diff < 60000) {
      return 'just now';
    }
    
    // Less than 1 hour
    if (diff < 3600000) {
      const minutes = Math.floor(diff / 60000);
      return `${minutes}m ago`;
    }
    
    // Less than 24 hours
    if (diff < 86400000) {
      const hours = Math.floor(diff / 3600000);
      return `${hours}h ago`;
    }
    
    // Format as date
    return date.toLocaleDateString();
  }

  formatContext(context: Record<string, unknown>): string {
    return JSON.stringify(context, null, 2);
  }
}