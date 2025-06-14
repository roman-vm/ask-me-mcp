import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RequestQueueComponent } from './request-queue.component';
import { QueuedRequest } from '@ask-me-mcp/askme-shared';

describe('RequestQueueComponent', () => {
  let component: RequestQueueComponent;
  let fixture: ComponentFixture<RequestQueueComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RequestQueueComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(RequestQueueComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('truncateQuestion', () => {
    it('should return full question if under limit', () => {
      const question = 'Short question';
      expect(component.truncateQuestion(question)).toBe(question);
    });

    it('should truncate long questions', () => {
      const question = 'This is a very long question that should be truncated because it exceeds the maximum length';
      const result = component.truncateQuestion(question, 20);
      expect(result).toBe('This is a very long ...');
    });

    it('should use default max length of 50', () => {
      const question = 'a'.repeat(60);
      const result = component.truncateQuestion(question);
      expect(result.length).toBe(53); // 50 + '...'
    });
  });

  describe('formatTime', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2024-01-01T12:00:00Z'));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should format as "now" for recent times', () => {
      const timestamp = new Date('2024-01-01T11:59:30Z');
      expect(component.formatTime(timestamp)).toBe('now');
    });

    it('should format as minutes', () => {
      const timestamp = new Date('2024-01-01T11:45:00Z');
      expect(component.formatTime(timestamp)).toBe('15m');
    });

    it('should format as hours', () => {
      const timestamp = new Date('2024-01-01T09:00:00Z');
      expect(component.formatTime(timestamp)).toBe('3h');
    });

    it('should handle string timestamps', () => {
      const timestamp = '2024-01-01T11:30:00Z';
      expect(component.formatTime(timestamp)).toBe('30m');
    });
  });

  describe('template', () => {
    it('should show empty state when no requests', () => {
      component.requests = [];
      fixture.detectChanges();

      const emptyElement = fixture.nativeElement.querySelector('.empty-queue');
      expect(emptyElement).toBeTruthy();
      expect(emptyElement.textContent).toContain('No pending requests');
    });

    it('should render request list', () => {
      const mockRequests: QueuedRequest[] = [
        createMockRequest({ id: 'req-1', question: 'First question' }),
        createMockRequest({ id: 'req-2', question: 'Second question' })
      ];

      component.requests = mockRequests;
      fixture.detectChanges();

      const items = fixture.nativeElement.querySelectorAll('.queue-item');
      expect(items.length).toBe(2);
    });

    it('should show queue position', () => {
      const mockRequests: QueuedRequest[] = [
        createMockRequest({ id: 'req-1' }),
        createMockRequest({ id: 'req-2' }),
        createMockRequest({ id: 'req-3' })
      ];

      component.requests = mockRequests;
      fixture.detectChanges();

      const positions = fixture.nativeElement.querySelectorAll('.queue-position');
      expect(positions[0].textContent).toBe('1');
      expect(positions[1].textContent).toBe('2');
      expect(positions[2].textContent).toBe('3');
    });

    it('should truncate long questions', () => {
      const longQuestion = 'This is a very long question that definitely needs to be truncated in the queue display';
      const mockRequests: QueuedRequest[] = [
        createMockRequest({ question: longQuestion })
      ];

      component.requests = mockRequests;
      fixture.detectChanges();

      const questionElement = fixture.nativeElement.querySelector('.queue-question');
      expect(questionElement.textContent).toContain('...');
      expect(questionElement.textContent.length).toBeLessThan(longQuestion.length);
    });

    it('should show request metadata', () => {
      const mockRequests: QueuedRequest[] = [
        createMockRequest({ 
          id: 'req-123',
          timestamp: new Date('2024-01-01T11:45:00Z')
        })
      ];

      jest.useFakeTimers();
      jest.setSystemTime(new Date('2024-01-01T12:00:00Z'));

      component.requests = mockRequests;
      fixture.detectChanges();

      const idElement = fixture.nativeElement.querySelector('.queue-id');
      const timeElement = fixture.nativeElement.querySelector('.queue-time');

      expect(idElement.textContent).toBe('req-123');
      expect(timeElement.textContent).toBe('15m');

      jest.useRealTimers();
    });

    it('should apply active class to active requests', () => {
      const mockRequests: QueuedRequest[] = [
        createMockRequest({ status: 'pending' }),
        createMockRequest({ status: 'active' })
      ];

      component.requests = mockRequests;
      fixture.detectChanges();

      const items = fixture.nativeElement.querySelectorAll('.queue-item');
      expect(items[0].classList.contains('active')).toBe(false);
      expect(items[1].classList.contains('active')).toBe(true);
    });

    it('should apply completed class to completed requests', () => {
      const mockRequests: QueuedRequest[] = [
        createMockRequest({ status: 'completed' })
      ];

      component.requests = mockRequests;
      fixture.detectChanges();

      const item = fixture.nativeElement.querySelector('.queue-item');
      expect(item.classList.contains('completed')).toBe(true);
    });

    it('should show status indicator', () => {
      const mockRequests: QueuedRequest[] = [
        createMockRequest({ status: 'pending' }),
        createMockRequest({ status: 'active' }),
        createMockRequest({ status: 'completed' })
      ];

      component.requests = mockRequests;
      fixture.detectChanges();

      const statusDots = fixture.nativeElement.querySelectorAll('.status-dot');
      expect(statusDots[0].classList.contains('status-pending')).toBe(true);
      expect(statusDots[1].classList.contains('status-active')).toBe(true);
      expect(statusDots[2].classList.contains('status-completed')).toBe(true);
    });
  });
});

function createMockRequest(overrides: Partial<QueuedRequest> = {}): QueuedRequest {
  return {
    id: 'req-1',
    sessionId: 'session-1',
    question: 'Test question',
    status: 'pending',
    timestamp: new Date(),
    ...overrides
  };
}