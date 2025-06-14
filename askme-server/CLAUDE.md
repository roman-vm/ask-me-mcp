# askme-server CLAUDE.md

## Server Modes

The Ask-Me MCP server supports two transport modes:

1. **stdio Transport** (`main.ts`) - For direct integration with Claude Code and other MCP clients
2. **HTTP/SSE Transport** (`main-http.ts`) - For web-based clients and testing

### Running Different Modes

```bash
# stdio server (default)
npx nx serve askme-server

# HTTP server
npx nx serve-http askme-server
```

## Server-Specific Implementation Details

### MCP Protocol Integration
- The server implements the Model Context Protocol (MCP) using `@modelcontextprotocol/sdk`
- Uses `StreamableHTTPServerTransport` for handling multiple concurrent sessions
- Each session gets its own MCP server instance and transport

### Fastify Plugin Architecture
- MCP functionality is implemented as a Fastify plugin (`app/plugins/mcp.plugin.ts`)
- The plugin decorates the Fastify instance with:
  - `sessionManager`: SessionManager instance for managing all sessions
  - `mcpServers`: Map of session IDs to MCP server instances

### Route Implementation Details
- **POST /mcp**: Handles JSON-RPC requests
  - New sessions are created on `initialize` requests
  - Existing sessions route requests to their transport
  - Returns 406 for missing session headers on non-initialize requests
- **GET /mcp**: Server-Sent Events endpoint
  - Uses `reply.hijack()` to take control of the socket
  - Sends heartbeat every 30 seconds to keep connection alive
  - Automatically cleans up on client disconnect
- **DELETE /mcp/:sessionId**: Cleans up sessions
- **POST /mcp/response**: Receives human responses for queued requests

### Session Management
- Sessions are identified by UUIDs
- Each session maintains:
  - MCP server instance
  - StreamableHTTPServerTransport
  - Request queue (FIFO)
  - Active request tracking
- Automatic cleanup on session deletion

### Testing Challenges
- SSE tests using `reply.hijack()` don't work well with the test framework
- Some tests are skipped but functionality works in production
- The app.spec.ts needs to mock the decorators expected by the MCP plugin

### Error Handling
- Validates session headers on all requests except initialize
- Proper error responses for invalid requests
- Graceful cleanup on errors

### Browser Events Endpoint
- **GET /mcp/browser-events**: Custom SSE endpoint for browser UI
- Works around EventSource API limitation (cannot send custom headers)
- Accepts session ID as query parameter: `?sessionId=demo`
- Polls SessionManager every 500ms for queue changes
- Sends proper SSE formatted messages with `data: {json}\n\n`
- Includes heartbeat every 30 seconds to keep connection alive

### MCP Request Simulation
To test the ask-human tool, use:
```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "mcp-session-id: demo" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "ask-human",
      "arguments": {
        "question": "Your question here",
        "context": { "key": "value" }
      }
    },
    "id": 2
  }'
```
The request will block until a human responds in the UI.