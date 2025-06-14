# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AskMeMCP is a Human-in-the-Loop MCP (Model Context Protocol) Server implemented as an Nx monorepo. It bridges automation systems with human decision-making through a web interface, allowing MCP clients to request human input via the `ask-human` tool.

### Key Components:
- **askme-ui**: Angular 20+ frontend with reactive UI for displaying and responding to MCP requests
- **askme-server**: MCP server supporting both stdio (for Claude Code) and HTTP/SSE transports
- **askme-shared**: Shared TypeScript types for MCP communication between frontend and backend

## Claude Code Configuration

To use Ask-Me MCP with Claude Code, add this to your Claude configuration:

```json
{
  "mcpServers": {
    "ask-me": {
      "command": "/full/path/to/AskMeMCP/run-stdio-server.sh"
    }
  }
}
```

Or if you prefer to use node directly:

```json
{
  "mcpServers": {
    "ask-me": {
      "command": "node",
      "args": ["/full/path/to/AskMeMCP/dist/askme-server/askme-server/src/main.js"]
    }
  }
}
```

**Prerequisites:**
1. Build the server: `npx nx build askme-server`
2. Start the web UI: `npx nx serve askme-ui`
3. Use the full absolute path in the configuration

## Essential Commands

All commands use Nx and follow the pattern `npx nx <target> <project>`

### Development
```bash
# Serve applications (with hot reload)
npx nx serve askme-ui         # Frontend on http://localhost:4200
npx nx serve askme-server     # stdio MCP server (for Claude Code)
npx nx serve-http askme-server # HTTP/SSE server on http://localhost:3000

# Build for production
npx nx build askme-ui
npx nx build askme-server
```

### Testing
```bash
# Unit tests
npx nx test askme-ui
npx nx test askme-server
npx nx test askme-shared

# Run all tests
npx nx run-many --target=test --all

# E2E tests
npx nx e2e askme-ui-e2e    # Playwright tests
npx nx e2e askme-server-e2e # Jest integration tests

# Run a single test file
npx nx test askme-ui --testFile=app.spec.ts
npx nx test askme-server --testFile=app.spec.ts
```

### Code Quality
```bash
# Lint
npx nx lint askme-ui
npx nx lint askme-server

# Format code
npx nx format
```

### Nx-specific
```bash
# View project dependency graph
npx nx graph

# Run commands only on affected projects
npx nx affected:test
npx nx affected:lint
```

## Architecture

### Frontend (askme-ui)
- **Framework**: Angular 20 with standalone components
- **Entry**: `askme-ui/src/main.ts`
- **Routing**: Configured in `askme-ui/src/app/app.routes.ts`
- **Styling**: SCSS preprocessor
- **Key files**:
  - `app.config.ts` - Application configuration (providers, routing)
  - `app.routes.ts` - Route definitions
  - `app.ts` - Root component
- **Modern Angular Features**:
  - Use modern Angular 20+ features such as standalone and signals

### Backend (askme-server)
- **Framework**: Fastify 5.x
- **Entry**: `askme-server/src/main.ts`
- **Structure**:
  - `app/app.ts` - Main Fastify instance configuration
  - `app/plugins/` - Fastify plugins
  - `app/routes/` - API route handlers
- **Default port**: 3000

### Shared Configuration
- **TypeScript**: Base config in `tsconfig.base.json`
- **Testing**: Jest configured via `jest.preset.js`
- **Linting**: ESLint via `eslint.config.mjs`
- **Formatting**: Prettier with single quotes (`.prettierrc`)

### Nx Workspace Features
- **Caching**: Build outputs are cached automatically
- **Task Pipeline**: Dependencies between projects are managed by Nx
- **Affected Commands**: Only rebuild/retest what changed
- **Plugin Architecture**: Angular and Node plugins provide executors and generators

## Development Guidelines
- Always when you code keep the test <file>.spec.ts up to date, run the tests to check you implementation efforts

## Documentation Standards
- Always document well in TSDoc
- Add examples to the TSDoc 
- If necessary, add Mermaid diagrams to provide visual explanations of complex code structures or workflows

## Known Issues and Solutions

### Browser SSE Connection
- The MCP SDK's `StreamableHTTPServerTransport` expects custom headers that browser EventSource cannot send
- Solution: Created a dedicated `/mcp/browser-events` endpoint for browser clients that:
  - Accepts session ID as query parameter instead of header
  - Implements proper SSE protocol (text/event-stream)
  - Sends initial "connected" event
  - Uses polling to check for new requests in the session queue

### TypeScript Import Resolution
- When importing from `@ask-me-mcp/askme-shared` in the server, the build may fail with "Cannot find module" error
- This is because the shared module needs to be built first and the import resolution can fail
- Solution: Use generic types (`any`) instead of importing specific types from the shared module in the server routes

## MCP Protocol Implementation Details

### Server Architecture
- Uses `@modelcontextprotocol/sdk` for MCP protocol implementation
- Implements `StreamableHTTPServerTransport` for multi-session HTTP support
- Session management with UUID-based session IDs
- FIFO queue processing for human requests
- Real-time updates via Server-Sent Events (SSE)

### Key Server Components
- **SessionManager** (`askme-server/src/app/mcp/session-manager.ts`): Manages MCP sessions, request queues, and response handling
- **MCP Server Factory** (`askme-server/src/app/mcp/mcp-server.ts`): Creates MCP server instances with the `ask-human` tool
- **MCP Routes** (`askme-server/src/app/routes/mcp.route.ts`): HTTP endpoints for MCP protocol (POST for JSON-RPC, GET for SSE, DELETE for cleanup)

### Frontend Architecture
- Uses Angular signals for reactive state management
- Real-time communication with backend via EventSource API
- Browser notifications for new requests
- Component structure:
  - **SessionComponent**: Main container managing the MCP session UI
  - **RequestDisplayComponent**: Shows human request details
  - **ResponseInputComponent**: Form for human responses with quick actions
  - **RequestQueueComponent**: Displays pending requests in FIFO order

### Testing Approach
- Test-driven development with comprehensive test coverage
- Mock EventSource and Notification APIs in tests
- Fastify route tests use `reply.hijack()` for SSE (some tests skipped due to test framework limitations)
- Angular component tests use TestBed with mocked services