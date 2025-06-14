#!/usr/bin/env node

/**
 * Test script for the ask-me MCP server
 * This demonstrates how to properly initialize and use the ask-human tool
 */

async function testAskHuman() {
  console.log('Testing ask-me MCP server...\n');

  // First, let's create a demo session
  console.log('1. Creating demo session...');
  
  // Initialize with session ID 'demo' to match the UI
  const initResponse = await fetch('http://localhost:3000/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream',
      'mcp-session-id': 'demo'  // Suggest session ID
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
  console.log('Initialize response:', JSON.stringify(initResult, null, 2));
  
  // The session ID should be 'demo' now
  const sessionId = 'demo';

  // Step 2: Call the ask-human tool
  console.log('\n2. Calling ask-human tool with question "how i am"...');
  console.log('Check the UI at http://localhost:4200 to respond!\n');
  console.log('This request will wait until you respond in the UI...\n');
  
  const askResponse = await fetch('http://localhost:3000/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream',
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
            timestamp: new Date().toISOString(),
            note: 'This is a test question from the command line'
          }
        }
      },
      id: 2
    })
  });

  const askResult = await askResponse.json();
  console.log('\nHuman response received:', JSON.stringify(askResult, null, 2));

  // Don't clean up the session so the UI can stay connected
  console.log('\nSession kept alive for UI. To clean up, run:');
  console.log(`curl -X DELETE http://localhost:3000/mcp/${sessionId}`);
}

// Run the test
testAskHuman().catch(console.error);