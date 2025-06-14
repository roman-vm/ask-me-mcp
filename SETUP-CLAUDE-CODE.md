# Setting up Ask-Me MCP with Claude Code

This guide will help you configure Ask-Me MCP to work with Claude Code.

## Prerequisites

1. Node.js installed (v18 or higher)
2. Ask-Me MCP repository cloned
3. Claude Code installed

## Setup Steps

### 1. Build the Server

```bash
cd /Users/tl/hack/AskMeMCP
npx nx build askme-server
```

### 2. Start the Web UI

In a separate terminal:
```bash
cd /Users/tl/hack/AskMeMCP
npx nx serve askme-ui
```

The UI should now be running at http://localhost:4200

### 3. Configure Claude Code

Add the following to your Claude Code configuration file:

```json
{
  "mcpServers": {
    "ask-me": {
      "command": "bash",
      "args": ["/Users/tl/hack/AskMeMCP/run-stdio-server.sh"]
    }
  }
}
```

**Note**: Replace `/Users/tl/hack/AskMeMCP` with the actual path to your AskMeMCP directory.

### 4. Restart Claude Code

After updating the configuration, restart Claude Code to load the new server.

## Testing

Once configured, you can test the integration by asking Claude:

```
Please use the ask-human tool to ask me "How are you doing today?"
```

You should see:
1. The request appear in the web UI at http://localhost:4200
2. You can type your response in the UI
3. Claude will receive your response and continue

## Troubleshooting

### Server doesn't connect

1. Check the server logs:
   ```bash
   cat ~/.claude/logs/ask-me.log
   ```

2. Test the server manually:
   ```bash
   node /Users/tl/hack/AskMeMCP/dist/askme-server/askme-server/src/main.js
   ```
   
   You should see:
   ```
   [ask-me-mcp] Starting stdio MCP server...
   [ask-me-mcp] Process ID: xxxxx
   [ask-me-mcp] Node version: vxx.x.x
   [ask-me-mcp] Human responses can be provided at http://localhost:4200
   [ask-me-mcp] Make sure the web UI is running: npx nx serve askme-ui
   [ask-me-mcp] Server ready for connections
   ```

3. Ensure the path in your configuration is absolute and correct

### Web UI not receiving requests

1. Make sure the UI is running (`npx nx serve askme-ui`)
2. Check browser console for errors
3. Verify the UI is accessible at http://localhost:4200

### Alternative Configuration

If the bash script doesn't work, you can use node directly:

```json
{
  "mcpServers": {
    "ask-me": {
      "command": "node",
      "args": ["/Users/tl/hack/AskMeMCP/dist/askme-server/askme-server/src/main.js"]
    }
  }
}
```