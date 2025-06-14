const { spawn } = require('child_process');
const path = require('path');

// Start the stdio server
const serverPath = path.join(__dirname, 'dist/askme-server/askme-server/src/main.js');
console.log('Starting server:', serverPath);

const server = spawn('node', [serverPath], {
  stdio: ['pipe', 'pipe', 'pipe']
});

// Handle server stderr (logs)
server.stderr.on('data', (data) => {
  console.error('[SERVER LOG]', data.toString());
});

// Handle server stdout (MCP responses)
server.stdout.on('data', (data) => {
  console.log('[SERVER RESPONSE]', data.toString());
});

// Handle server exit
server.on('exit', (code) => {
  console.log('[SERVER EXIT] Code:', code);
});

// Send initialize request
const initRequest = {
  jsonrpc: "2.0",
  method: "initialize",
  params: {
    protocolVersion: "0.1.0",
    capabilities: {},
    clientInfo: {
      name: "test-client",
      version: "1.0.0"
    }
  },
  id: 1
};

console.log('Sending initialize request...');
server.stdin.write(JSON.stringify(initRequest) + '\n');

// Give it time to respond
setTimeout(() => {
  console.log('Test complete, closing server...');
  server.kill();
}, 2000);