#!/bin/bash

echo "Testing MCP client connection requirements..."
echo ""

# Test 1: Initialize without Accept header
echo "1. Testing without Accept header:"
curl -v -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "initialize",
    "params": {
      "protocolVersion": "0.1.0",
      "capabilities": {
        "tools": { "call": true }
      },
      "clientInfo": {
        "name": "test-client",
        "version": "1.0.0"
      }
    },
    "id": 1
  }' 2>&1 | grep -E "(< HTTP|< mcp-session-id|406)"

echo ""
echo "2. Testing with correct Accept header:"
curl -v -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "method": "initialize",
    "params": {
      "protocolVersion": "0.1.0",
      "capabilities": {
        "tools": { "call": true }
      },
      "clientInfo": {
        "name": "test-client",
        "version": "1.0.0"
      }
    },
    "id": 1
  }' 2>&1 | grep -E "(< HTTP|< mcp-session-id)"

echo ""
echo "3. Testing connection to well-known endpoint:"
curl -I http://localhost:3000/.well-known/mcp