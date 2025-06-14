# Human-in-the-Loop MCP Interaction Server - Product Requirements Document

## Introduction/Overview

The Human-in-the-Loop MCP Interaction Server is a lightweight relay service that bridges machine-driven Message Control Protocol (MCP) workflows with human decision-making through a modern web interface. This server enables MCP clients (internal automation systems) to delegate specific decision points to technical users via a browser-based UI, ensuring timely human validation and oversight in automated processes.

The system addresses the critical need for human judgment in automated pipelines—such as system provisioning approvals, configuration validation, safety checks, and custom data enrichment—by providing a seamless integration layer between machine protocols and user interfaces.

## Goals

1. Enable MCP clients to request human input through a standardized protocol interface
2. Provide a responsive, modern web UI for technical users to review and respond to machine requests
3. Support multiple concurrent MCP sessions with isolated contexts
4. Deliver real-time bidirectional communication between MCP clients and browser sessions
5. Maintain zero authentication overhead for rapid deployment and testing
6. Achieve sub-second latency for request/response cycles
7. Support local deployment on developer workstations

## User Stories

1. **As an automation system**, I want to send a decision request to a human operator so that critical actions can be validated before execution.

2. **As a technical user**, I want to receive machine requests in my browser at a specific URL so that I can review and respond without installing additional software.

3. **As an automation system**, I want to receive structured responses from human decisions so that I can continue my workflow based on the input.

4. **As a technical user**, I want to see the full context of a machine request so that I can make informed decisions.

5. **As an automation system**, I want to maintain a persistent session with the server so that multiple related requests can be handled in sequence.

6. **As a technical user**, I want the UI to remain responsive and update in real-time so that I don't miss any incoming requests.

## Functional Requirements

1. **The system must expose an MCP-compliant HTTP endpoint at `/mcp` that accepts JSON-RPC 2.0 messages**
2. **The system must support MCP's Streamable HTTP transport with session management**
3. **The system must generate unique session IDs using UUID v4 for each new MCP client connection**
4. **The system must serve a web interface at `/ui/{sessionId}` accessible via modern browsers**
5. **The system must relay MCP requests to the corresponding browser session in real-time**
6. **The system must support free text input responses from the web UI**
7. **The system must return human responses to the MCP client as properly formatted JSON-RPC responses**
8. **The system must handle multiple concurrent MCP sessions without cross-contamination**
8a. **The system must queue multiple requests per session and process them in FIFO order**
8b. **The system must display the request queue visually in the UI**
9. **The system must support HTTP POST, GET (SSE), and DELETE methods on the `/mcp` endpoint**
10. **The system must clean up sessions when clients disconnect or send DELETE requests**
11. **The system must implement proper CORS headers for browser compatibility**
12. **The system must wait indefinitely for human responses without timing out**
13. **The system must support stateless operation without persistent storage**
14. **The system must expose at least one MCP tool that triggers human interaction**
15. **The system must implement browser notifications for incoming requests**
16. **The system must validate request/response schemas beyond MCP protocol requirements**
15. **The system must follow the Blueprint-Steampunk design system for the web UI**

## Non-Goals (Out of Scope)

1. **Authentication and authorization** - The initial version will have open access
2. **Multiple question types** - Only free text input is supported initially
3. **User routing logic** - Requests are routed by explicit session ID only
4. **Response history or audit trails** - No persistence of past interactions
5. **File uploads or binary data handling**
6. **Push notifications or alerts outside the browser**
7. **Mobile-specific UI optimizations**
8. **Multi-language support**
9. **Deployment to cloud environments** - Local operation only
10. **Load balancing or horizontal scaling**

## Design Considerations

### UI/UX Requirements
- **Framework**: Angular (as specified in the monorepo structure)
- **Design System**: Blueprint-Steampunk theme with Material Design components
- **Key Visual Elements**:
  - Victorian mechanical aesthetics with brass and copper accents
  - Blueprint-style backgrounds with grid patterns
  - Monospace fonts for technical content
  - Smooth animations for state transitions
  - Clear visual feedback for pending/completed requests

### Component Structure
- **Request Display Component**: Shows the incoming MCP request details
- **Response Input Component**: Free text area with submit button
- **Session Status Indicator**: Shows connection state and session ID
- **Request Queue Component**: Visual queue showing pending requests with:
  - Order indicators
  - Request preview/summary
  - Timestamp of arrival
  - Visual distinction between current and queued requests
- **Notification Permission Component**: Handles browser notification opt-in flow

## Technical Considerations

### Backend Architecture
- **Framework**: Fastify 5.x (as per monorepo setup)
- **MCP SDK**: Use `@modelcontextprotocol/sdk` TypeScript implementation
- **Transport**: Implement `StreamableHTTPServerTransport` for multi-session support
- **Real-time Communication**: Server-Sent Events (SSE) for server-to-client updates
- **Session Management**: In-memory session store with UUID-based IDs

### Frontend Architecture
- **Communication**: Use Angular's HttpClient for REST calls and EventSource for SSE
- **State Management**: Local component state (no external state management needed)
- **Routing**: Dynamic routes based on session ID parameter

### Integration Points
- **MCP Endpoint**: `/mcp` - Handles all MCP protocol communication
- **UI Endpoint**: `/ui/:sessionId` - Serves the web interface
- **SSE Stream**: Established via GET request to `/mcp` with session header

### Development Considerations
- **Monorepo Structure**: Leverage Nx workspace capabilities
- **Shared Types**: Define TypeScript interfaces for request/response formats
- **Testing**: Unit tests for both frontend and backend components
- **Local Development**: Support hot reload for both Angular and Fastify

## Success Metrics

1. **Response Time**: 95% of requests displayed in browser within 500ms of receipt
2. **Session Reliability**: 99.9% of sessions complete without unexpected disconnection
3. **Developer Experience**: Setup to first request in under 5 minutes
4. **User Response Time**: Average human decision time under 30 seconds
5. **Concurrent Sessions**: Support at least 10 simultaneous active sessions
6. **Memory Efficiency**: Less than 100MB RAM usage with 10 active sessions
7. **Browser Compatibility**: Works on Chrome, Firefox, Safari, and Edge (latest versions)

## Additional Requirements (from Design Review)

### Notification System
- **The system must implement browser notification API support to alert users when new requests arrive**
- Users should be prompted for notification permissions on first visit
- Notifications should include request preview text when possible

### Request Queue Management
- **The system must implement a request queue to handle multiple incoming requests**
- **The queue must be visualized in the UI with clear ordering and status indicators**
- **Requests must be processed in FIFO (First In, First Out) order**
- The UI should display pending request count prominently

### Validation Requirements
- **The system must implement request/response schema validation beyond basic MCP protocol requirements**
- Invalid requests should be rejected with clear error messages
- Response validation should ensure data integrity before sending to MCP clients

### Session History
- History of answered requests within the current session is deferred to a future version
- Focus remains on real-time request handling for initial release

### Request Persistence
- **Requests must remain open indefinitely until answered by the user**
- No automatic expiration or timeout mechanisms
- MCP clients are responsible for their own timeout handling

### Large Payload Handling
- Large request payloads and complex JSON structures are not supported in the initial version
- Future versions may implement collapsible JSON viewers or pagination
