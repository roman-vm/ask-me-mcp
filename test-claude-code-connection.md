# Connecting Ask-Me MCP Server to Claude Code

## Issue
Claude Code expects the MCP server to accept requests with specific headers. The current error "Dynamic client registration failed: HTTP 404" suggests Claude Code might be trying a different initialization flow.

## Solution

The Ask-Me MCP server is now properly configured with:
1. A discovery endpoint at `/.well-known/mcp`
2. Proper handling of the Accept header requirement
3. Session management via the `mcp-session-id` header

## Testing the Connection

1. Make sure the server is running:
   ```bash
   npx nx serve askme-server
   ```

2. Try adding the server to Claude Code with:
   - URL: `http://localhost:3000/mcp`
   - The server requires the Accept header: `application/json, text/event-stream`

## Manual Testing

You can test the server is working correctly:

```bash
# Initialize a session
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "method": "initialize",
    "params": {
      "protocolVersion": "0.1.0",
      "capabilities": {"tools": {"call": true}},
      "clientInfo": {"name": "test", "version": "1.0"}
    },
    "id": 1
  }'
```

## Known Limitations

If Claude Code still cannot connect, it might be because:
1. Claude Code doesn't send the required Accept header
2. Claude Code expects a different initialization flow
3. Claude Code might need a different endpoint structure

## Workaround

If the connection still fails, you can use the test script to interact with the server:
```bash
./test-ask-me.sh
```