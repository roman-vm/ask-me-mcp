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
- **Request Management**: Simple Map-based storage for pending requests with promise-based resolution
- **Browser Bridge**: Embedded minimal HTTP server on port 3000 for UI communication

### Browser Bridge Endpoints

The stdio server includes a minimal HTTP server for browser UI communication:

- **GET /mcp/browser-events**: SSE endpoint for real-time updates
  - No session ID required (simplified single-request model)
  - Sends proper SSE formatted messages
  - Includes heartbeat every 30 seconds
- **POST /mcp/response**: Receives human responses from the UI

### Request Management

- Uses simple Map for pending request storage with promise-based resolution
- No sessions or queues - direct request/response model
- Each request gets a unique ID and awaits human response
- 5-minute timeout per request to prevent indefinite waiting

### Testing the Tools

From Claude Code or any MCP client connected via stdio:

#### ask-one-question Tool
```
ask-one-question "What is your favorite color?"
```

#### ask-multiple-choice Tool
```
ask-multiple-choice {
  "questions": [
    {
      "text": "Which deployment environments should we use?",
      "options": ["Development", "Staging", "Production"]
    },
    {
      "text": "Which features are ready for release?",
      "options": ["User Auth", "Dashboard", "Reports", "API v2"]
    }
  ]
}
```

The requests will appear in the web UI at http://localhost:4200 and block until a human responds. For multiple choice questions, users can select multiple options and add comments to each choice.