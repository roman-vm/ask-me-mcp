# askme-ui CLAUDE.md

## UI-Specific Implementation Details

### Angular 20+ Modern Features
- **Standalone Components**: All components use the standalone: true flag
- **Signals**: Reactive state management using Angular signals
- **New Control Flow**: Uses @if and @for instead of *ngIf and *ngFor
- **Computed Signals**: Used for derived state (activeRequest, requestCount, etc.)

### Component Architecture
1. **SessionComponent** (`components/session/session.component.ts`)
   - Main container component
   - Manages MCP client connection
   - Handles routing parameters for session ID
   - Requests notification permissions on init

2. **RequestDisplayComponent** (`components/request-display/request-display.component.ts`)
   - Pure presentation component
   - Displays request details with relative timestamps
   - Shows context in collapsible details element

3. **ResponseInputComponent** (`components/response-input/response-input.component.ts`)
   - Form component with quick response buttons
   - Custom response textarea with character limit (1000)
   - Ctrl/Cmd+Enter to submit

4. **RequestQueueComponent** (`components/request-queue/request-queue.component.ts`)
   - Shows FIFO queue with position numbers
   - Visual status indicators with pulse animation for active requests
   - Compact view for sidebar display

### Service Layer
- **McpClientService**: 
  - Manages SSE connection via EventSource API
  - Reactive state with signals
  - Auto-reconnection with 5-second delay
  - HTTP POST for sending responses
  
- **NotificationService**:
  - Wrapper around browser Notification API
  - Permission management with signal
  - Auto-close notifications with timeout

### Testing Specifics
- Mock EventSource with proper constants (CONNECTING, OPEN, CLOSED)
- Mock Notification API as jest.fn() with properties
- Use TestBed.inject() for service instances
- Handle zone.js warnings in tests (normal behavior)
- Text content assertions need .trim() due to Angular formatting

### Routing
- Single route: `/session/:sessionId`
- Default redirect to `/session/demo`
- Lazy loaded components for better performance

### State Management
- All state managed through signals in services
- Components expose service signals directly
- No additional state management library needed

### Browser Compatibility
- EventSource API for SSE (wide support)
- Notification API with permission handling
- Graceful degradation when features unavailable

### SSE Connection
- Connects to `/mcp/browser-events?sessionId={sessionId}` endpoint
- EventSource API cannot send custom headers (browser limitation)
- Connection status shown in top-right corner (green = connected, red = disconnected)
- Automatic reconnection with 5-second delay on connection errors
- Expects initial message `{ type: 'connected' }` to confirm connection