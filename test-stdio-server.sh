#!/bin/bash

echo "Testing Ask-Me MCP stdio server..."
echo ""

# Check if the UI is running
if ! curl -s http://localhost:4200 > /dev/null; then
    echo "❌ Web UI is not running!"
    echo "Please start the UI first: npx nx serve askme-ui"
    exit 1
fi

echo "✅ Web UI is running at http://localhost:4200"
echo ""

# Create test input for stdio server
cat << 'EOF' > test-stdio-input.json
{"jsonrpc":"2.0","method":"initialize","params":{"protocolVersion":"0.1.0","capabilities":{},"clientInfo":{"name":"test-client","version":"1.0.0"}},"id":1}
{"jsonrpc":"2.0","method":"initialized","params":{},"id":2}
{"jsonrpc":"2.0","method":"tools/list","params":{},"id":3}
{"jsonrpc":"2.0","method":"tools/call","params":{"name":"ask-human","arguments":{"question":"How are you doing today?","context":{"source":"stdio test"}}},"id":4}
EOF

echo "Starting stdio server and sending test requests..."
echo "👉 Please check http://localhost:4200 and respond to the question!"
echo ""
echo "Server logs:"
echo "------------"

# Run the server with test input
node dist/askme-server/main.js < test-stdio-input.json 2>&1

# Clean up
rm test-stdio-input.json