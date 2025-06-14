#!/usr/bin/env node

/**
 * Test script for the ask-me MCP server
 * This demonstrates how to properly initialize and use the ask-human tool
 */

const fetch = require('node-fetch');

async function testAskHuman() {
  console.log('Testing ask-me MCP server...\n');

  // Step 1: Initialize the session
  console.log('1. Initializing MCP session...');
  const initResponse = await fetch('http://localhost:3000/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'initialize',
      params: {
        protocolVersion: '0.1.0',
        capabilities: {
          tools: {
            call: true
          }
        }
      },
      id: 1
    })
  });

  const initResult = await initResponse.json();
  const sessionId = initResponse.headers.get('mcp-session-id');
  
  console.log('Session initialized:', sessionId);
  console.log('Server capabilities:', JSON.stringify(initResult, null, 2));

  // Step 2: Call the ask-human tool
  console.log('\n2. Calling ask-human tool with question "how i am"...');
  console.log('Check the UI at http://localhost:4200 to respond!\n');
  
  const askResponse = await fetch('http://localhost:3000/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'mcp-session-id': sessionId
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'tools/call',
      params: {
        name: 'ask-human',
        arguments: {
          question: 'how i am',
          context: {
            source: 'test script',
            timestamp: new Date().toISOString()
          }
        }
      },
      id: 2
    })
  });

  const askResult = await askResponse.json();
  console.log('\nHuman response received:', JSON.stringify(askResult, null, 2));

  // Step 3: Clean up session
  console.log('\n3. Cleaning up session...');
  await fetch(`http://localhost:3000/mcp/${sessionId}`, {
    method: 'DELETE'
  });
  
  console.log('Session cleaned up successfully!');
}

// Run the test
testAskHuman().catch(console.error);