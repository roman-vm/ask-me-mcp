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

### Modular Architecture (Restructured)

The server follows MCP server patterns with a clean modular structure:

```
askme-server/src/
├── main.ts                    # Minimal entry point
├── core/                      # Core server functionality
│   ├── server.ts             # MCP server setup & tool registration
│   ├── browser-bridge.ts     # HTTP/SSE communication with browser
│   ├── request-manager.ts    # Request lifecycle management
│   └── index.ts              # Core module exports
└── tools/                     # Individual tool implementations
    ├── ask-one-question.tool.ts      # Single question tool
    ├── ask-multiple-choice.tool.ts   # Multiple choice tool
    └── index.ts                      # Tool exports & registry
```

#### Key Components:
- **Transport**: Uses `StdioServerTransport` for stdin/stdout communication
- **MCP SDK**: Implements the Model Context Protocol using `@modelcontextprotocol/sdk`
- **Request Management**: `RequestManager` class with Map-based storage for pending requests
- **Browser Bridge**: Embedded minimal HTTP server on port 3000 for UI communication
- **Tool Registration**: Centralized tool registration with clean separation of concerns

#### Benefits of Modular Structure:
- Each tool is in its own file for easier maintenance
- Core services are separated for better testability
- Easy to add new tools by creating new files in tools/ directory
- Follows established patterns from official MCP servers
- Clean imports and proper TypeScript typing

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

**Note**: Questions should be written in markdown format with proper formatting (headers, lists, code blocks, etc.) to make them clear and readable for humans.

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

#### challenge-hypothesis Tool
```
challenge-hypothesis {
  "title": "Market Analysis Hypotheses",
  "description": "Please evaluate these market predictions for Q4",
  "hypotheses": [
    "Our product will gain 15% market share by end of Q4",
    "Competitor X will launch a similar product within 3 months",
    "Customer satisfaction will improve by 25% with new features"
  ]
}
```

The requests will appear in the web UI at http://localhost:4200 and block until a human responds. 

- **Multiple choice questions**: Users can select multiple options and add comments to each choice
  - **New Feature**: Completion status buttons allow users to guide client behavior:
    - "Submit and I am done with Answering" → Server responds with instructions to stop asking questions
    - "Submit, drill deeper by asking more" → Server responds with instructions to ask follow-up questions
- **Hypothesis challenges**: Users evaluate each hypothesis on a 7-step agreement scale (😤 Fully Disagree to 😍 Fully Agree) with optional comments

### Response Processing Features

#### Multiple Choice Completion Status
The `ask-multiple-choice` tool now processes an optional `completionStatus` field in responses:

- **'done'**: Server includes instruction: "Do not ask additional questions. Proceed with implementation based on the answers provided."
- **'drill-deeper'**: Server includes instruction: "Ask follow-up questions to get more detailed information. Use ask-one-question for open-ended follow-ups or ask-multiple-choice for more structured options."

This feature allows humans to explicitly guide the MCP client's next actions, improving the human-in-the-loop workflow efficiency.