# Ask-Me MCP Server - stdio Transport

This is the stdio transport version of the Ask-Me MCP server, designed to work with Claude Code and other MCP clients that support stdio communication.

## Setup

1. Build the server:
   ```bash
   npx nx build askme-server
   ```

2. Start the web UI (in a separate terminal):
   ```bash
   npx nx serve askme-ui
   ```
   The UI will be available at http://localhost:4200

3. Configure Claude Code to use the stdio server by adding to your Claude configuration:
   ```json
   {
     "mcpServers": {
       "ask-me": {
         "command": "node",
         "args": ["/path/to/AskMeMCP/dist/askme-server/main.js"]
       }
     }
   }
   ```

## Usage

Once configured, Claude Code will automatically start the stdio server when needed. You can then use the `ask-human` tool:

```
Please use the ask-human tool to ask me "How are you doing today?"
```

The request will appear in the web UI at http://localhost:4200, where you can provide your response.

## How it Works

1. Claude Code starts the stdio server as a subprocess
2. Communication happens via stdin/stdout using JSON-RPC messages
3. When the ask-human tool is called, the server creates a request
4. The request appears in the web UI
5. Human provides a response in the UI
6. The response is sent back to Claude Code

## Development

To run in development mode:
```bash
# Terminal 1: Run the UI
npx nx serve askme-ui

# Terminal 2: Run the stdio server
npx nx serve askme-server
```

## Testing

You can test the stdio server directly:
```bash
# Build first
npx nx build askme-server

# Run with logging visible
node dist/askme-server/main.js 2>server.log
```

Then send JSON-RPC messages to stdin and receive responses on stdout.