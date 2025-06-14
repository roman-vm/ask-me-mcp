/**
 * Browser Bridge
 * 
 * HTTP server that provides communication bridge between the MCP server
 * and the web UI running in the browser.
 */

import * as http from 'http';

/**
 * Set of active Server-Sent Events connections
 */
const sseConnections = new Set<http.ServerResponse>();

/**
 * Notify all browser connections of new messages
 */
export function notifyBrowser(message: any): void {
  const data = `data: ${JSON.stringify(message)}\n\n`;
  sseConnections.forEach(res => {
    try {
      res.write(data);
    } catch (error) {
      // Remove dead connections
      sseConnections.delete(res);
    }
  });
}

/**
 * Start the HTTP server that bridges communication with the browser
 */
export function startBrowserBridge(
  requestStorage: Map<string, any>,
  port: number = 3000
): http.Server {
  const server = http.createServer((req, res) => {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    const url = new URL(req.url || '', `http://${req.headers.host}`);
    
    // Browser SSE endpoint
    if (url.pathname === '/mcp/browser-events' && req.method === 'GET') {
      handleSSEConnection(req, res);
    }
    // Response endpoint
    else if (url.pathname === '/mcp/response' && req.method === 'POST') {
      handleResponseSubmission(req, res, requestStorage);
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  server.listen(port, () => {
    console.error(`[ask-me-mcp] Browser bridge listening on http://localhost:${port}`);
  });

  return server;
}

/**
 * Handle Server-Sent Events connection for real-time browser communication
 */
function handleSSEConnection(req: http.IncomingMessage, res: http.ServerResponse): void {
  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  });

  // Send initial connection
  res.write('data: {"type":"connected"}\n\n');

  // Add to connections
  sseConnections.add(res);

  // Cleanup on disconnect
  req.on('close', () => {
    sseConnections.delete(res);
  });

  // Heartbeat to keep connection alive
  const heartbeat = setInterval(() => {
    try {
      res.write(':heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
      sseConnections.delete(res);
    }
  }, 30000);

  req.on('close', () => {
    clearInterval(heartbeat);
  });
}

/**
 * Handle response submission from the browser UI
 */
function handleResponseSubmission(
  req: http.IncomingMessage, 
  res: http.ServerResponse,
  requestStorage: Map<string, any>
): void {
  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', () => {
    try {
      const data = JSON.parse(body);
      console.error('[browser-bridge] Received response:', JSON.stringify(data, null, 2));
      
      const pendingRequest = requestStorage.get(data.requestId);
      if (pendingRequest) {
        requestStorage.delete(data.requestId);
        
        if (data.type === 'multiple-choice') {
          // Handle multiple choice response
          pendingRequest.resolve({
            type: 'multiple-choice',
            questions: data.questions
          });
        } else if (data.type === 'hypothesis-challenge') {
          // Handle hypothesis challenge response
          pendingRequest.resolve({
            type: 'hypothesis-challenge',
            challenge: data.challenge
          });
        } else {
          // Handle single question response
          pendingRequest.resolve({
            content: [
              {
                type: 'text',
                text: data.response,
              },
            ],
          });
        }
      } else {
        console.error('[browser-bridge] No pending request found for ID:', data.requestId);
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true }));
    } catch (error) {
      console.error('[browser-bridge] Error processing response:', error);
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid request' }));
    }
  });
}