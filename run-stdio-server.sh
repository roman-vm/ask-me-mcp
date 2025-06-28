#!/bin/bash
# Run the Ask-Me MCP stdio server

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SERVER_PATH="$SCRIPT_DIR/dist/askme-server/main.js"

# Check if server is built
if [ ! -f "$SERVER_PATH" ]; then
    echo "Error: Server not built. Run: npx nx build askme-server" >&2
    exit 1
fi

# Run the server with all passed arguments
exec node "$SERVER_PATH" "$@"