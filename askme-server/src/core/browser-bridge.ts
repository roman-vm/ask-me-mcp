/**
 * Browser Bridge
 * 
 * HTTP server that provides communication bridge between the MCP server
 * and the web UI running in the browser.
 */

import * as http from 'http';
import { exec } from 'child_process';
import * as os from 'os';

/**
 * Set of active Server-Sent Events connections
 */
const sseConnections = new Set<http.ServerResponse>();

/**
 * Check if any UI connections are active
 */
export function hasActiveUIConnections(): boolean {
  return sseConnections.size > 0;
}

/**
 * Attempt to open the browser with the UI URL
 */
function openBrowser(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const platform = os.platform();
    let command: string;
    
    switch (platform) {
      case 'darwin': // macOS
        command = `open "${url}"`;
        break;
      case 'win32': // Windows
        command = `start "" "${url}"`;
        break;
      case 'linux': // Linux
        command = `xdg-open "${url}"`;
        break;
      default:
        reject(new Error(`Unsupported platform: ${platform}`));
        return;
    }
    
    console.error(`[browser-bridge] Attempting to open browser with: ${command}`);
    
    exec(command, (error) => {
      if (error) {
        console.error(`[browser-bridge] Failed to open browser: ${error.message}`);
        reject(error);
      } else {
        console.error(`[browser-bridge] Successfully opened browser`);
        resolve();
      }
    });
  });
}

/**
 * Ensure UI is available for user interaction
 * Attempts to open browser if no UI connections are active
 */
export async function ensureUIAvailable(): Promise<string | null> {
  if (hasActiveUIConnections()) {
    return null; // UI is already available
  }
  
  const uiUrl = 'http://localhost:4200';
  
  try {
    console.error(`[browser-bridge] No UI connections detected, opening browser...`);
    await openBrowser(uiUrl);
    
    // Give the browser a moment to start and connect
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    if (hasActiveUIConnections()) {
      return null; // Successfully opened and connected
    } else {
      // Browser opened but UI hasn't connected yet, provide manual instructions
      return `🌐 I've attempted to open your browser to ${uiUrl} but the UI hasn't connected yet. Please:\n\n` +
             `1. Make sure the UI is running: npx nx serve askme-ui\n` +
             `2. Open your browser to: ${uiUrl}\n` +
             `3. Try your request again once the UI is loaded\n\n` +
             `The UI is required to handle your request with human input.`;
    }
  } catch (error) {
    // Failed to open browser, provide manual instructions
    return `❌ I couldn't automatically open your browser. Please manually:\n\n` +
           `1. Make sure the UI is running: npx nx serve askme-ui\n` +
           `2. Open your browser to: ${uiUrl}\n` +
           `3. Try your request again once the UI is loaded\n\n` +
           `Error: ${error instanceof Error ? error.message : String(error)}\n\n` +
           `The UI is required to handle your request with human input.`;
  }
}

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
            questions: data.questions,
            completionStatus: data.completionStatus
          });
        } else if (data.type === 'hypothesis-challenge') {
          // Handle hypothesis challenge response
          pendingRequest.resolve({
            type: 'hypothesis-challenge',
            challenge: data.challenge,
            completionStatus: data.completionStatus
          });
        } else if (data.type === 'choose-next') {
          // Handle choose-next response
          pendingRequest.resolve({
            type: 'choose-next',
            action: data.action,
            selectedOption: data.selectedOption,
            message: data.message
          });
        } else {
          // Handle single question response
          let responseText = data.response;
          
          // Add completion status instructions for single questions
          if (data.completionStatus) {
            responseText += '\n\n--- COMPLETION STATUS ---\n';
            if (data.completionStatus === 'done') {
              responseText += '✅ User indicated they are DONE with answering questions on this topic.\n';
              responseText += 'INSTRUCTION: Do not ask additional questions. Proceed with implementation based on the answers provided.\n';
            } else if (data.completionStatus === 'drill-deeper') {
              responseText += '🔍 User wants to DRILL DEEPER with more questions on this topic.\n';
              responseText += 'INSTRUCTION: Ask more detailed follow-up questions using the ask-one-question tool to get more specific information on this topic.\n';
            }
          }
          
          pendingRequest.resolve({
            content: [
              {
                type: 'text',
                text: responseText,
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