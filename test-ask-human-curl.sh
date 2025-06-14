#!/bin/bash

echo "Testing ask-me MCP server with curl..."
echo ""

# Step 1: Initialize session
echo "1. Initializing MCP session..."
INIT_RESPONSE=$(curl -s -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "mcp-session-id: demo" \
  -d '{
    "jsonrpc": "2.0",
    "method": "initialize",
    "params": {
      "protocolVersion": "0.1.0",
      "capabilities": {
        "tools": {
          "call": true
        }
      }
    },
    "id": 1
  }')

echo "Initialize response: $INIT_RESPONSE"
echo ""

# Step 2: Call ask-human tool
echo "2. Calling ask-human tool with question 'how i am'..."
echo "Check the UI at http://localhost:4200 to respond!"
echo "This request will wait until you respond in the UI..."
echo ""

curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "mcp-session-id: demo" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "ask-human",
      "arguments": {
        "question": "how i am",
        "context": {
          "source": "test script",
          "timestamp": "'$(date -u +%Y-%m-%dT%H:%M:%SZ)'",
          "note": "This is a test question from the command line"
        }
      }
    },
    "id": 2
  }'

echo ""
echo "Response received!"
echo ""
echo "Session kept alive for UI. To clean up, run:"
echo "curl -X DELETE http://localhost:3000/mcp/demo"