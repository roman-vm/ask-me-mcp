# AskMeMCP - Human-in-the-Loop MCP Server

AskMeMCP is a Model Context Protocol (MCP) server that enables AI assistants to request human input through a web interface. It implements the `ask-one-question` tool, allowing MCP clients like Claude Code to pause execution and wait for human responses.

## Features

- **stdio Transport**: Direct integration with Claude Code and other MCP clients
- **Web UI**: Modern Angular interface for responding to AI requests
- **Real-time Updates**: Browser notifications and live request queue
- **Session Management**: FIFO processing of requests with visual feedback

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Build the Projects

```bash
npx nx build askme-server
npx nx build askme-ui
```

### 3. Start the Web UI

```bash
npx nx serve askme-ui
```

The UI will be available at http://localhost:4200

### 4. Configure Claude Code

Add to your Claude Code configuration:

```json
{
  "mcpServers": {
    "ask-me": {
      "command": "bash",
      "args": ["/full/path/to/AskMeMCP/run-stdio-server.sh"]
    }
  }
}
```

## Usage

Once configured, you can use the available tools in Claude Code:

### ask-one-question Tool
```
Please use the ask-one-question tool to ask me what my favorite color is
```

### ask-multiple-choice Tool
```
Please use the ask-multiple-choice tool with these questions:
{
  "questions": [
    {
      "text": "Which deployment environments should we target?",
      "options": ["Development", "Staging", "Production"]
    },
    {
      "text": "Which features should be included in this release?",
      "options": ["User Authentication", "Dashboard Updates", "API Improvements", "Mobile Support"]
    }
  ]
}
```

All requests will appear in the web UI where you can provide responses. For multiple choice questions, you can select multiple options and add comments to each choice.

## Architecture

- **askme-server**: stdio MCP server with embedded HTTP bridge for browser communication
- **askme-ui**: Angular 20+ frontend with reactive UI using signals
- **askme-shared**: Shared TypeScript types for frontend-backend communication

## Development

```bash
# Run the UI in development mode
npx nx serve askme-ui

# Run the server in development mode
npx nx serve askme-server

# Run tests
npx nx test askme-ui
npx nx test askme-server

# Lint code
npx nx lint askme-ui
npx nx lint askme-server
```

# INSTALLATION

open `/Users/tl/Library/Application Support/Claude/claude_desktop_config.json`
