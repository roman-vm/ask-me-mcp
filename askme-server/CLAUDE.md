# askme-server CLAUDE.md

## stdio Server Implementation

The Ask-Me MCP server uses stdio transport for direct integration with Claude Code and other MCP clients.

### Running the Server

```bash
# Build and serve with Nx
npx nx serve askme-server

# Or run directly after building
node dist/askme-server/askme-server/src/main.js
```

### Architecture

- **Transport**: Uses `StdioServerTransport` for stdin/stdout communication
- **MCP SDK**: Implements the Model Context Protocol using `@modelcontextprotocol/sdk`
- **Session Management**: Uses a single 'demo' session for all stdio connections
- **Browser Bridge**: Embedded minimal HTTP server on port 3000 for UI communication

### Browser Bridge Endpoints

The stdio server includes a minimal HTTP server for browser UI communication:

- **GET /mcp/browser-events**: SSE endpoint for real-time updates
  - Accepts session ID as query parameter: `?sessionId=demo`
  - Sends proper SSE formatted messages
  - Includes heartbeat every 30 seconds
- **POST /mcp/response**: Receives human responses from the UI

### Session Management

- Uses SessionManager to queue requests and track responses
- All stdio connections use the 'demo' session ID
- FIFO processing of human requests
- Automatic session creation if not exists

### Testing the ask-human Tool

From Claude Code or any MCP client connected via stdio:
```
ask-human "What is your favorite color?"
```

The request will appear in the web UI at http://localhost:4200 and block until a human responds.