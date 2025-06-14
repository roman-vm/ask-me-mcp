#!/bin/bash

echo "Testing ask-me MCP server..."
echo ""

# Step 1: Initialize session with proper clientInfo
echo "1. Initializing MCP session with 'demo' session ID..."
curl -s -X POST http://localhost:3000/mcp \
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
      },
      "clientInfo": {
        "name": "test-client",
        "version": "1.0.0"
      }
    },
    "id": 1
  }' | head -1

echo ""
echo ""

# Step 2: Call ask-human tool
echo "2. Sending question 'how i am' to the ask-human tool..."
echo "   👉 Check http://localhost:4200 and respond in the UI!"
echo "   ⏳ This will wait for your response..."
echo ""

RESPONSE=$(curl -s -X POST http://localhost:3000/mcp \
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
          "source": "command line test",
          "timestamp": "'$(date -u +%Y-%m-%dT%H:%M:%SZ)'"
        }
      }
    },
    "id": 2
  }')

echo "✅ Response received:"
echo "$RESPONSE" | grep -o '"text":"[^"]*"' | cut -d'"' -f4
echo ""
echo "Session 'demo' is still active. The UI can continue receiving requests."