## Relevant Files

- `askme-server/src/app/mcp/mcp-server.ts` - Main MCP server implementation with StreamableHTTPServerTransport
- `askme-server/src/app/mcp/mcp-server.spec.ts` - Unit tests for MCP server
- `askme-server/src/app/mcp/session-manager.ts` - Session management logic for MCP connections
- `askme-server/src/app/mcp/session-manager.spec.ts` - Unit tests for session manager
- `askme-server/src/app/mcp/tools/ask-human.tool.ts` - MCP tool implementation for human interaction
- `askme-server/src/app/mcp/tools/ask-human.tool.spec.ts` - Unit tests for ask-human tool
- `askme-server/src/app/routes/mcp.route.ts` - HTTP route handlers for /mcp endpoint
- `askme-server/src/app/routes/mcp.route.spec.ts` - Unit tests for MCP routes
- `askme-server/src/app/routes/ui.route.ts` - Route handler for serving UI
- `askme-server/src/app/routes/ui.route.spec.ts` - Unit tests for UI routes
- `askme-ui/src/app/session/session.component.ts` - Main session UI component
- `askme-ui/src/app/session/session.component.spec.ts` - Unit tests for session component
- `askme-ui/src/app/session/request-display/request-display.component.ts` - Component for showing MCP requests
- `askme-ui/src/app/session/request-display/request-display.component.spec.ts` - Unit tests for request display
- `askme-ui/src/app/session/response-input/response-input.component.ts` - Component for user input
- `askme-ui/src/app/session/response-input/response-input.component.spec.ts` - Unit tests for response input
- `askme-ui/src/app/session/request-queue/request-queue.component.ts` - Visual queue component
- `askme-ui/src/app/session/request-queue/request-queue.component.spec.ts` - Unit tests for request queue
- `askme-ui/src/app/services/mcp-client.service.ts` - Angular service for MCP communication
- `askme-ui/src/app/services/mcp-client.service.spec.ts` - Unit tests for MCP client service
- `askme-ui/src/app/services/notification.service.ts` - Browser notification handling
- `askme-ui/src/app/services/notification.service.spec.ts` - Unit tests for notification service
- `askme-ui/src/styles/blueprint-steampunk.scss` - Custom theme styles
- `askme-shared/src/lib/mcp-messages.ts` - Shared TypeScript interfaces for MCP messages

### Notes

- Unit tests should typically be placed alongside the code files they are testing (e.g., `MyComponent.ts` and `MyComponent.spec.ts` in the same directory).
- Use `npx jest [optional/path/to/test/file]` to run tests. Running without a path executes all tests found by the Jest configuration.

## Tasks

- [ ] 1.0 Set up MCP server foundation with Fastify and TypeScript SDK
  - [ ] 1.1 Install @modelcontextprotocol/sdk and required dependencies
  - [ ] 1.2 Create MCP server class with StreamableHTTPServerTransport setup
  - [ ] 1.3 Implement the ask-human tool with proper MCP tool interface
  - [ ] 1.4 Configure Fastify plugin for MCP server integration
  - [ ] 1.5 Create shared TypeScript interfaces for MCP messages
  
- [ ] 2.0 Implement session management and request routing infrastructure
  - [ ] 2.1 Create session manager with UUID-based session generation
  - [ ] 2.2 Implement in-memory session store with request queuing
  - [ ] 2.3 Add session cleanup logic for disconnected clients
  - [ ] 2.4 Create MCP route handlers for POST, GET (SSE), and DELETE methods
  - [ ] 2.5 Implement CORS headers configuration
  - [ ] 2.6 Add request/response validation schemas
  
- [ ] 3.0 Create Angular UI components with Blueprint-Steampunk design system
  - [ ] 3.1 Set up Blueprint-Steampunk SCSS theme with Material Design integration
  - [ ] 3.2 Create session component with dynamic routing based on sessionId
  - [ ] 3.3 Implement request display component with Victorian mechanical aesthetics
  - [ ] 3.4 Build response input component with free text area and submit button
  - [ ] 3.5 Create session status indicator showing connection state
  - [ ] 3.6 Design request queue component with visual ordering and timestamps
  
- [ ] 4.0 Establish real-time communication between server and browser
  - [ ] 4.1 Implement Server-Sent Events (SSE) endpoint in Fastify
  - [ ] 4.2 Create MCP client service in Angular with HttpClient and EventSource
  - [ ] 4.3 Set up bidirectional message flow between server and UI
  - [ ] 4.4 Handle connection lifecycle events (connect, disconnect, reconnect)
  - [ ] 4.5 Implement error handling and retry logic for SSE connections
  
- [ ] 5.0 Implement request queue management and validation system
  - [ ] 5.1 Add FIFO queue logic to session manager
  - [ ] 5.2 Implement queue visualization in the UI with pending count
  - [ ] 5.3 Create request validation beyond basic MCP protocol requirements
  - [ ] 5.4 Add response validation before sending to MCP clients
  - [ ] 5.5 Implement indefinite request persistence without timeouts
  
- [ ] 6.0 Add browser notification support and UI polish
  - [ ] 6.1 Create notification service with permission handling
  - [ ] 6.2 Implement notification triggers for incoming requests
  - [ ] 6.3 Add smooth animations for state transitions
  - [ ] 6.4 Polish UI with monospace fonts and grid backgrounds
  - [ ] 6.5 Test browser compatibility across Chrome, Firefox, Safari, and Edge
  - [ ] 6.6 Write comprehensive unit tests for all components and services
