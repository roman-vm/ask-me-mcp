#!/usr/bin/env node

/**
 * MCP Server for Human-in-the-Loop - stdio transport
 * 
 * This server implements the Model Context Protocol with stdio transport,
 * allowing MCP clients like Claude Code to interact with human input tools
 * through standard input/output.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { 
  CallToolRequestSchema, 
  ListToolsRequestSchema,
  McpError,
  ErrorCode
} from '@modelcontextprotocol/sdk/types.js';
import { MultipleChoiceQuestion } from '@ask-me-mcp/askme-shared';
import * as http from 'http';

// Simple in-memory storage for pending requests
const pendingRequests = new Map<string, {
  requestId: string;
  resolve: (response: any) => void;
  reject: (error: any) => void;
}>();

// Create the MCP server with our tools
const server = new Server(
  {
    name: 'ask-me-mcp',
    version: '1.0.0',
    description: 'Human-in-the-Loop MCP Server',
  },
  {
    capabilities: {
      tools: {
        call: true,
      },
    },
  }
);

// Register the list tools handler
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'ask-one-question',
        description: 'Request human input by asking one question through a web interface',
        inputSchema: {
          type: 'object',
          properties: {
            question: {
              type: 'string',
              description: 'The question or request for the human',
            },
            context: {
              type: 'object',
              description: 'Optional context object with any relevant information',
              additionalProperties: true,
            },
            options: {
              type: 'array',
              description: 'Optional array of predefined response options',
              items: {
                type: 'string',
              },
            },
          },
          required: ['question'],
        },
      },
      {
        name: 'ask-multiple-choice',
        description: 'Request human input through multiple choice questions with selectable options and comments',
        inputSchema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              description: 'Array of questions with multiple choice options',
              items: {
                type: 'object',
                properties: {
                  text: {
                    type: 'string',
                    description: 'The question text',
                  },
                  options: {
                    type: 'array',
                    description: 'Array of option texts',
                    items: {
                      type: 'string',
                    },
                  },
                },
                required: ['text', 'options'],
              },
            },
          },
          required: ['questions'],
        },
      },
    ],
  };
});

// Register the tool call handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const toolName = request.params.name;
  
  if (toolName === 'ask-one-question') {
    return await handleAskOneQuestion(request);
  } else if (toolName === 'ask-multiple-choice') {
    return await handleAskMultipleChoice(request);
  } else {
    throw new McpError(ErrorCode.InvalidRequest, `Unknown tool: ${toolName}`);
  }
});

// Handler for ask-one-question tool
async function handleAskOneQuestion(request: any) {
  const { question, context, options } = request.params.arguments as {
    question: string;
    context?: Record<string, unknown>;
    options?: string[];
  };

  const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  console.error(`[ask-one-question] New request: ${requestId}`);
  console.error(`[ask-one-question] Question: ${question}`);
  if (options) {
    console.error(`[ask-one-question] Options: ${options.join(', ')}`);
  }
  console.error(`[ask-one-question] Please respond at http://localhost:4200`);

  // Create a promise that will be resolved when the human responds
  return new Promise((resolve, reject) => {
    pendingRequests.set(requestId, { requestId, resolve, reject });
    
    // Send the request to the browser via server-sent events
    notifyBrowser({
      type: 'new_request',
      data: {
        id: requestId,
        question,
        context: context || (options ? { options } : undefined),
        timestamp: new Date(),
        type: 'single-question',
      },
    });

    // Set a timeout to prevent indefinite waiting
    setTimeout(() => {
      if (pendingRequests.has(requestId)) {
        pendingRequests.delete(requestId);
        reject(new Error('Request timeout'));
      }
    }, 300000); // 5 minutes timeout
  });
}

// Handler for ask-multiple-choice tool
async function handleAskMultipleChoice(request: any) {
  const { questions } = request.params.arguments as {
    questions: Array<{
      text: string;
      options: string[];
    }>;
  };

  const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  // Transform input format to internal format
  const multipleChoiceQuestions: MultipleChoiceQuestion[] = questions.map((q, qIndex) => ({
    id: `q-${qIndex}`,
    text: q.text,
    options: q.options.map((optionText, optIndex) => ({
      id: `q-${qIndex}-opt-${optIndex}`,
      text: optionText,
      selected: false,
      comment: undefined,
      priority: undefined,
      wontAnswer: false,
    })),
  }));

  console.error(`[ask-multiple-choice] New request: ${requestId}`);
  console.error(`[ask-multiple-choice] Questions: ${questions.length}`);
  questions.forEach((q, i) => {
    console.error(`[ask-multiple-choice] Q${i + 1}: ${q.text}`);
    console.error(`[ask-multiple-choice] Options: ${q.options.join(', ')}`);
  });
  console.error(`[ask-multiple-choice] Please respond at http://localhost:4200`);

  // Create a promise that will be resolved when the human responds
  return new Promise((resolve, reject) => {
    pendingRequests.set(requestId, { 
      requestId, 
      resolve: (response) => {
        // Format the response for the MCP client
        let responseText = 'Multiple Choice Response:\n\n';
        
        if (response.type === 'multiple-choice' && response.questions) {
          response.questions.forEach((question: MultipleChoiceQuestion, qIndex: number) => {
            responseText += `Question ${qIndex + 1}: "${question.text}"\n`;
            
            // Check if any option has wontAnswer=true for this question
            const hasWontAnswer = question.options.some(option => option.wontAnswer);
            
            if (hasWontAnswer) {
              responseText += `Status: Unanswered (User chose "Won't answer")\n`;
              if (question.whyNotAnswering) {
                responseText += `Reason: ${question.whyNotAnswering}\n`;
              }
            } else {
              question.options.forEach((option) => {
                const checkmark = option.selected ? '✓' : '✗';
                responseText += `- ${checkmark} ${option.text}`;
                
                // Add priority arrows if selected and has priority rating
                if (option.selected && option.priority !== undefined) {
                  let priorityDisplay = '';
                  if (option.priority === -3) priorityDisplay = ' [Priority: ↓↓↓ (Lowest)]';
                  else if (option.priority === -2) priorityDisplay = ' [Priority: ↓↓ (Lower)]';
                  else if (option.priority === -1) priorityDisplay = ' [Priority: ↓ (Low)]';
                  else if (option.priority === 0) priorityDisplay = ' [Priority: → (Neutral)]';
                  else if (option.priority === 1) priorityDisplay = ' [Priority: ↑ (High)]';
                  else if (option.priority === 2) priorityDisplay = ' [Priority: ↑↑ (Higher)]';
                  else if (option.priority === 3) priorityDisplay = ' [Priority: ↑↑↑ (Highest)]';
                  
                  responseText += priorityDisplay;
                }
                
                if (option.comment) {
                  responseText += ` (Comment: ${option.comment})`;
                }
                responseText += '\n';
              });
            }
            responseText += '\n';
          });
        } else {
          responseText += 'No response provided';
        }
        
        resolve({
          content: [
            {
              type: 'text',
              text: responseText,
            },
          ],
        });
      },
      reject 
    });
    
    // Send the request to the browser via server-sent events
    notifyBrowser({
      type: 'new_request',
      data: {
        id: requestId,
        question: `Multiple Choice: ${questions.length} question(s)`,
        context: { 
          type: 'multiple-choice',
          questions: multipleChoiceQuestions 
        },
        timestamp: new Date(),
        type: 'multiple-choice',
      },
    });

    // Set a timeout to prevent indefinite waiting
    setTimeout(() => {
      if (pendingRequests.has(requestId)) {
        pendingRequests.delete(requestId);
        reject(new Error('Request timeout'));
      }
    }, 300000); // 5 minutes timeout
  });
}

// Store SSE connections
const sseConnections = new Set<http.ServerResponse>();

// Notify all browser connections of new requests
function notifyBrowser(message: any) {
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

// Start a minimal HTTP server for browser communication
function startBrowserBridge() {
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

      // Heartbeat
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
    // Response endpoint
    else if (url.pathname === '/mcp/response' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        try {
          const data = JSON.parse(body);
          console.error('[browser-bridge] Received response:', JSON.stringify(data, null, 2));
          
          const pendingRequest = pendingRequests.get(data.requestId);
          if (pendingRequest) {
            pendingRequests.delete(data.requestId);
            
            if (data.type === 'multiple-choice') {
              // Handle multiple choice response
              pendingRequest.resolve({
                type: 'multiple-choice',
                questions: data.questions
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
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  server.listen(3000, () => {
    console.error('[ask-me-mcp] Browser bridge listening on http://localhost:3000');
  });

  return server;
}

// Start the stdio transport
async function main() {
  console.error('[ask-me-mcp] Starting stdio MCP server...');
  console.error('[ask-me-mcp] Process ID:', process.pid);
  console.error('[ask-me-mcp] Node version:', process.version);
  console.error('[ask-me-mcp] Human responses can be provided at http://localhost:4200');
  console.error('[ask-me-mcp] Make sure the web UI is running: npx nx serve askme-ui');
  
  // Start the browser bridge
  const httpServer = startBrowserBridge();
  
  const transport = new StdioServerTransport();
  
  // Add transport event handlers for debugging
  transport.onclose = () => {
    console.error('[ask-me-mcp] Transport closed');
  };
  
  transport.onerror = (error) => {
    console.error('[ask-me-mcp] Transport error:', error);
  };
  
  await server.connect(transport);
  
  console.error('[ask-me-mcp] Server ready for connections');
  
  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.error('[ask-me-mcp] Received SIGINT, shutting down...');
    httpServer.close();
    await server.close();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    console.error('[ask-me-mcp] Received SIGTERM, shutting down...');
    httpServer.close();
    await server.close();
    process.exit(0);
  });
  
  // Keep the process alive
  process.stdin.resume();
}

main().catch((error) => {
  console.error('[ask-me-mcp] Fatal error:', error);
  console.error('[ask-me-mcp] Stack trace:', error.stack);
  process.exit(1);
});