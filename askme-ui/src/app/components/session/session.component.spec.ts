import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { signal } from '@angular/core';
import { SessionComponent } from './session.component';
import { McpClientService } from '../../services/mcp-client.service';
import { NotificationService } from '../../services/notification.service';

describe('SessionComponent', () => {
  let component: SessionComponent;
  let fixture: ComponentFixture<SessionComponent>;
  let mockRouter: any;
  let mockActivatedRoute: any;
  let mockMcpClient: any;
  let mockNotifications: any;

  beforeEach(async () => {
    mockRouter = {
      navigate: jest.fn()
    };

    mockActivatedRoute = {
      snapshot: {
        params: {
          sessionId: 'test-session-123'
        }
      }
    };

    mockMcpClient = {
      connected: signal(false),
      requests: signal([]),
      activeRequest: signal(null),
      pendingCount: signal(0),
      connect: jest.fn(),
      disconnect: jest.fn(),
      sendResponse: jest.fn().mockReturnValue(of({}))
    };

    mockNotifications = {
      isSupported: jest.fn().mockReturnValue(true),
      permission: signal('default'),
      requestPermission: jest.fn()
    };

    await TestBed.configureTestingModule({
      imports: [SessionComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: McpClientService, useValue: mockMcpClient },
        { provide: NotificationService, useValue: mockNotifications }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SessionComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should get session ID from route params', () => {
      fixture.detectChanges();
      expect(component.sessionId).toBe('test-session-123');
    });

    it('should redirect to home if no session ID', () => {
      mockActivatedRoute.snapshot.params = {};
      fixture.detectChanges();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/']);
    });

    it('should request notification permission if needed', () => {
      fixture.detectChanges();
      expect(mockNotifications.requestPermission).toHaveBeenCalled();
    });

    it('should not request permission if already granted', () => {
      mockNotifications.permission = signal('granted');
      fixture.detectChanges();
      expect(mockNotifications.requestPermission).not.toHaveBeenCalled();
    });

    it('should connect to MCP session', () => {
      fixture.detectChanges();
      expect(mockMcpClient.connect).toHaveBeenCalledWith('test-session-123');
    });
  });

  describe('ngOnDestroy', () => {
    it('should disconnect from session', () => {
      fixture.detectChanges();
      component.ngOnDestroy();
      expect(mockMcpClient.disconnect).toHaveBeenCalled();
    });
  });

  describe('onResponseSubmitted', () => {
    it('should send response via MCP client', () => {
      const response = {
        requestId: 'req-1',
        response: 'Test response'
      };

      component.onResponseSubmitted(response);

      expect(mockMcpClient.sendResponse).toHaveBeenCalledWith(
        'req-1', 
        'Test response'
      );
    });

    it('should handle successful response', (done) => {
      const response = {
        requestId: 'req-1',
        response: 'Test response'
      };

      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      component.onResponseSubmitted(response);

      setTimeout(() => {
        expect(consoleSpy).toHaveBeenCalledWith('Response sent successfully');
        consoleSpy.mockRestore();
        done();
      }, 0);
    });

    it('should handle error response', (done) => {
      const error = new Error('Network error');
      mockMcpClient.sendResponse.mockReturnValue(throwError(() => error));

      const response = {
        requestId: 'req-1',
        response: 'Test response'
      };

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      component.onResponseSubmitted(response);

      setTimeout(() => {
        expect(consoleSpy).toHaveBeenCalledWith('Failed to send response:', error);
        consoleSpy.mockRestore();
        done();
      }, 0);
    });
  });

  describe('template', () => {
    it('should display session ID', () => {
      fixture.detectChanges();
      const header = fixture.nativeElement.querySelector('h1');
      expect(header.textContent).toContain('test-session-123');
    });

    it('should show connection status', () => {
      fixture.detectChanges();
      let status = fixture.nativeElement.querySelector('.connection-status');
      expect(status.textContent).toContain('Disconnected');
      expect(status.classList.contains('connected')).toBe(false);

      mockMcpClient.connected.set(true);
      fixture.detectChanges();
      status = fixture.nativeElement.querySelector('.connection-status');
      expect(status.textContent).toContain('Connected');
      expect(status.classList.contains('connected')).toBe(true);
    });

    it('should show no active request message', () => {
      fixture.detectChanges();
      const noRequest = fixture.nativeElement.querySelector('.no-request');
      expect(noRequest.textContent).toContain('No active request');
    });

    it('should show request display when active', () => {
      const request = {
        id: 'req-1',
        sessionId: 'test-session-123',
        question: 'Test question',
        status: 'active',
        timestamp: new Date()
      };

      mockMcpClient.activeRequest.set(request);
      fixture.detectChanges();

      const requestDisplay = fixture.nativeElement.querySelector('app-request-display');
      const responseInput = fixture.nativeElement.querySelector('app-response-input');
      
      expect(requestDisplay).toBeTruthy();
      expect(responseInput).toBeTruthy();
    });

    it('should show pending count', () => {
      mockMcpClient.pendingCount.set(3);
      fixture.detectChanges();
      
      const queueHeader = fixture.nativeElement.querySelector('.request-queue h2');
      expect(queueHeader.textContent.trim()).toContain('Request Queue (3)');
    });
  });
});