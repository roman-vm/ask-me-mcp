# ask-me-mcp

Human-in-the-Loop Model Context Protocol (MCP) Server that enables AI assistants to request human input through an embedded web interface.

## Installation

```bash
npm install -g ask-me-mcp
```

## Usage

### With Claude Code

Add to your Claude Code configuration (`~/Library/Application Support/Claude/claude_code_config.json` on macOS):

```json
{
  "mcpServers": {
    "ask-me": {
      "command": "ask-me-mcp"
    }
  }
}
```

Or with a custom port:

```json
{
  "mcpServers": {
    "ask-me": {
      "command": "ask-me-mcp",
      "args": ["--port", "8080"]
    }
  }
}
```

### Command Line Options

```bash
ask-me-mcp [options]

Options:
  --port, -p <number>    Port for the browser bridge HTTP server (default: 3000)
  --help, -h             Show help message
```

## Features

- **Self-contained**: Includes embedded Angular UI - no separate UI server needed
- **Auto-browser opening**: Automatically opens browser when requests arrive
- **Dynamic port allocation**: Finds available port if default is in use
- **Multiple tools**: `ask-one-question`, `ask-multiple-choice`, `challenge-hypothesis`, `choose-next`
- **MCP Prompts**: Template-based prompts for consistent human guidance

## How It Works

1. The MCP server starts and listens on stdio for Claude Code connections
2. When a tool is invoked, the server automatically opens your browser
3. The embedded web UI is served on the specified port (default: 3000)
4. You respond to questions in the browser
5. The server returns your response to Claude Code

## Available Tools

### ask-one-question
Request a single text response from a human.

### ask-multiple-choice
Present multiple choice questions with selectable options.

### challenge-hypothesis
Evaluate hypotheses on a 7-point agreement scale.

### choose-next
Make workflow decisions with visual option cards.

## License

MIT

## Repository

https://github.com/yourusername/AskMeMCP