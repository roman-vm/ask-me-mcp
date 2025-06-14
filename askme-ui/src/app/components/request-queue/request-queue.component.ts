import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { QueuedRequest } from '@ask-me-mcp/askme-shared';

/**
 * Component for displaying the request queue
 * 
 * @remarks
 * This component shows a list of pending requests in the queue.
 * It provides a compact view of all waiting requests with their
 * position and basic information.
 * 
 * @example
 * ```html
 * <app-request-queue [requests]="pendingRequests"></app-request-queue>
 * ```
 */
@Component({
  selector: 'app-request-queue',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="queue-container">
      @if (requests.length === 0) {
        <div class="empty-queue">
          <p>No pending requests</p>
        </div>
      } @else {
        <ol class="queue-list">
          @for (request of requests; track request.id) {
            <li 
              class="queue-item" 
              [class.active]="request.status === 'active'"
              [class.completed]="request.status === 'completed'">
              <div class="queue-position">{{ $index + 1 }}</div>
              <div class="queue-content">
                <div class="queue-question">{{ truncateQuestion(request.question) }}</div>
                <div class="queue-meta">
                  <span class="queue-id">{{ request.id }}</span>
                  <span class="queue-time">{{ formatTime(request.timestamp) }}</span>
                </div>
              </div>
              <div class="queue-status">
                <span class="status-dot" [class]="'status-' + request.status"></span>
              </div>
            </li>
          }
        </ol>
      }
    </div>
  `,
  styles: [`
    .queue-container {
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .empty-queue {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text-secondary, #666);
      font-size: 0.875rem;
    }

    .queue-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .queue-item {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.75rem;
      background: var(--queue-item-bg, #f8f9fa);
      border: 1px solid var(--border-color, #e0e0e0);
      border-radius: 6px;
      transition: all 0.2s ease;
    }

    .queue-item:hover {
      background: var(--queue-item-hover-bg, #e9ecef);
    }

    .queue-item.active {
      background: var(--queue-item-active-bg, #e3f2fd);
      border-color: var(--primary-color, #007bff);
    }

    .queue-item.completed {
      opacity: 0.6;
    }

    .queue-position {
      width: 24px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--queue-position-bg, #666);
      color: white;
      border-radius: 50%;
      font-size: 0.75rem;
      font-weight: 600;
      flex-shrink: 0;
    }

    .queue-item.active .queue-position {
      background: var(--primary-color, #007bff);
    }

    .queue-content {
      flex: 1;
      min-width: 0;
    }

    .queue-question {
      font-size: 0.875rem;
      color: var(--text-primary, #333);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-bottom: 0.25rem;
    }

    .queue-meta {
      display: flex;
      gap: 0.75rem;
      font-size: 0.75rem;
      color: var(--text-secondary, #666);
    }

    .queue-id {
      font-family: monospace;
    }

    .queue-status {
      flex-shrink: 0;
    }

    .status-dot {
      display: block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--status-pending, #ffc107);
    }

    .status-dot.status-active {
      background: var(--status-active, #007bff);
      animation: pulse 2s infinite;
    }

    .status-dot.status-completed {
      background: var(--status-completed, #28a745);
    }

    @keyframes pulse {
      0% {
        box-shadow: 0 0 0 0 rgba(0, 123, 255, 0.4);
      }
      70% {
        box-shadow: 0 0 0 6px rgba(0, 123, 255, 0);
      }
      100% {
        box-shadow: 0 0 0 0 rgba(0, 123, 255, 0);
      }
    }
  `]
})
export class RequestQueueComponent {
  @Input() requests: QueuedRequest[] = [];

  truncateQuestion(question: string, maxLength: number = 50): string {
    if (question.length <= maxLength) {
      return question;
    }
    return question.substring(0, maxLength) + '...';
  }

  formatTime(timestamp: Date | string): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    if (diff < 60000) {
      return 'now';
    }
    
    if (diff < 3600000) {
      const minutes = Math.floor(diff / 60000);
      return `${minutes}m`;
    }
    
    const hours = Math.floor(diff / 3600000);
    return `${hours}h`;
  }
}