# Building a Multi-Session MCP Server with Fastify (TypeScript)

## Introduction to MCP and HTTP Transport

The Model Context Protocol (MCP) is an open standard that enables Large Language Model (LLM) applications to securely access external data sources and tools in a structured way. Think of MCP as a web API designed for LLM interactions – it separates the job of providing context (data and functions) from the LLM's own processing. An MCP server can expose:

- **Resources**: Read-only data endpoints (analogous to GET requests) that supply context information to the LLM
- **Tools**: Action endpoints (analogous to POST requests) that perform operations or side effects on behalf of the LLM
- **Prompts**: Predefined interaction templates (optional – we'll focus on resources and tools here)

Under the hood, MCP uses JSON-RPC 2.0 messages for communication between a client (in the LLM application) and a server (your service exposing data/functions). For remote integrations, MCP supports an HTTP transport using a single endpoint (e.g. `/mcp`) that handles both client requests and server-to-client messages. 

Specifically, the Streamable HTTP transport uses HTTP POST for incoming requests and can leverage Server-Sent Events (SSE) over HTTP GET to stream responses or notifications back to the client. In practical terms, this means our Fastify server will expose one route (`/mcp`) supporting multiple HTTP methods:

- **POST**: To receive JSON-RPC requests from the client (LLM host)
- **GET**: To establish an SSE connection for streaming responses/notifications to the client
- **DELETE**: To clean up and terminate a session when finished

## Multi-Session Support with StreamableHTTPServerTransport

In many cases, your MCP server will handle multiple concurrent sessions, meaning multiple independent conversations or users connecting to the same server. MCP sessions are stateful interactions that begin with an initialization handshake and continue with subsequent requests. To support this, the TypeScript SDK provides `StreamableHTTPServerTransport`, which manages session IDs and SSE streams for you.

When using the Streamable HTTP transport in stateful mode, the server will generate a unique session ID for each new session and expect the client to include this ID in a header (`Mcp-Session-Id`) on future requests. The session ID should be globally unique and hard to guess (we'll use `crypto.randomUUID()` to generate it). 

According to the MCP specification:
- The server includes the session ID in the response to the initial handshake (so the client knows it)
- All subsequent POST/GET/DELETE requests must carry this ID – otherwise the server should reject them as bad requests
- The client, when done, is expected to send an HTTP DELETE to explicitly terminate the session

To implement multi-session support, we'll maintain an in-memory session store mapping each active session ID to its `StreamableHTTPServerTransport` (and the associated `McpServer`). This can be as simple as a JavaScript object or Map storing session IDs as keys. Each session will have its own `McpServer` instance bound to a transport, isolating state between sessions.

### How Session Initialization Works

1. The first request from a client will be a JSON-RPC "initialize" message (handshake)
2. Our server will detect this and create a new `McpServer` and `StreamableHTTPServerTransport` for the session
3. The transport is configured with a session ID generator and an `onsessioninitialized` callback to capture the generated ID and save it in our session store
4. Once the new `McpServer` is connected to the transport, the transport's `handleRequest` method will process the initialize message and automatically include the `Mcp-Session-Id` header in the HTTP response

Subsequent requests from the same session will include the `Mcp-Session-Id` in headers; our server will look up the corresponding transport and forward the request to it. Both server responses and any server-initiated events (like progress updates or tool results) are delivered to the client via SSE on the GET connection. If a client disconnects or sends a DELETE request, the transport will close the session, and we'll remove it from the store and clean up the `McpServer` to free resources.

## Setting Up the Fastify Server and Session Management

Let's walk through building the Fastify server with the necessary routes and session management. We'll use the MCP TypeScript SDK's server utilities and Fastify's HTTP capabilities (including raw response handling for SSE).

### Initial Setup

First, we set up our project and import required modules:

```typescript
import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';
import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';  // for schema definitions in tools/resources

// In-memory session store: sessionId -> { transport, server } pair
const sessions: Record<string, { 
  transport: StreamableHTTPServerTransport, 
  server: McpServer 
}> = {};

// Helper to create a new MCP server instance with its resources/tools
function createMcpServer(): McpServer {
  const server = new McpServer({ 
    name: 'DemoServer', 
    version: '1.0.0' 
  });
  // Resources and tools will be added here – see next section
  return server;
}

const fastify = Fastify();
// Optional: adds convenient reply methods like .badRequest
fastify.register(import('@fastify/sensible'));
```

In the code above, we define:
- A `sessions` object to keep track of active sessions
- A `createMcpServer()` factory function that returns a new `McpServer` configured with our resources and tools
- A Fastify instance (with JSON body parsing enabled by default)

### POST /mcp – Handling Client JSON-RPC Requests

Next, we implement the POST route to handle incoming JSON-RPC requests from the client. This endpoint is the main entry for all client-initiated messages (including the initial handshake and subsequent method calls).

Here's what the handler needs to do:

1. **Check for an `mcp-session-id` header on the request:**
   - If a session ID is provided and we have a matching session in our store, reuse that session's transport
   - If no session ID is provided (meaning this might be a new session) and the request body is an MCP initialization message, create a new session
   - Otherwise (no session ID but not an initialization request, or unknown session ID), return an error

2. **If creating a new session:**
   - Instantiate a `StreamableHTTPServerTransport` with a `sessionIdGenerator` and an `onsessioninitialized` callback
   - Create a new `McpServer` via our `createMcpServer()` function
   - Connect the `McpServer` to the new transport with `server.connect(transport)`
   - Set up a cleanup handler for when the transport or session closes

3. **Delegate JSON-RPC processing:**
   - Call `transport.handleRequest(req, res, body)` to process the message
   - Use Fastify's `reply.hijack()` to take over the low-level response handling

Below is the code for the POST handler:

```typescript
fastify.post('/mcp', async (request, reply) => {
  const sessionId = request.headers['mcp-session-id'] as string | undefined;
  let transport: StreamableHTTPServerTransport;

  if (sessionId && sessions[sessionId]) {
    // Existing session: reuse its transport
    transport = sessions[sessionId].transport;
  } else if (!sessionId && isInitializeRequest(request.body)) {
    // New session initialization
    const server = createMcpServer();
    transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
      onsessioninitialized: (newSessionId) => {
        // Store the transport and server for this session
        sessions[newSessionId] = { transport, server };
      }
    });
    
    // Clean up when the session/transport closes
    transport.onclose = () => {
      if (transport.sessionId) {
        delete sessions[transport.sessionId];
      }
      server.close();  // gracefully shut down this session's server
    };
    
    // Bind the MCP server to the transport
    await server.connect(transport);
  } else {
    // Invalid request: missing session ID or not an init
    return reply.status(400).send({
      jsonrpc: '2.0',
      error: { 
        code: -32000, 
        message: 'Bad Request: No valid session ID provided' 
      },
      id: null
    });
  }

  // Delegate JSON-RPC handling to the transport
  reply.hijack();  // take control of the raw response for streaming
  await transport.handleRequest(request.raw, reply.raw, request.body);
});
```

#### Key Implementation Details

- **Session Detection**: We use `isInitializeRequest(request.body)` to detect the initialization message for a new session
- **Session Storage**: The `onsessioninitialized` callback stores the transport and server after the initialize request is processed
- **Cleanup Handler**: The `onclose` handler removes the session from memory and calls `server.close()` to release resources
- **Connection**: `await server.connect(transport)` links the `McpServer` to the transport
- **Response Handling**: `reply.hijack()` prevents Fastify from auto-sending a response, allowing the MCP transport to handle low-level response writing

### GET /mcp – Server-Sent Events for Notifications/Responses

The GET route is used by the client to receive streaming responses or server-initiated notifications via Server-Sent Events. Typically, the client will open a persistent GET request (with the session header) after the initial handshake.

Our Fastify handler for GET will:

1. Verify that an `mcp-session-id` header is present and corresponds to a known session
2. If the session is valid, retrieve the associated transport from our store
3. Call `transport.handleRequest(req, res)` without a body to open the SSE channel
4. Use `reply.hijack()` to handle the SSE stream

Here's the GET route implementation:

```typescript
fastify.get('/mcp', async (request, reply) => {
  const sessionId = request.headers['mcp-session-id'] as string | undefined;
  
  if (!sessionId || !sessions[sessionId]) {
    return reply.status(400).send('Invalid or missing session ID');
  }
  
  const { transport } = sessions[sessionId];
  reply.hijack();
  await transport.handleRequest(request.raw, reply.raw);
});
```

With this in place, the transport will attach the Fastify response to an event stream. The server can then push JSON-RPC messages through this stream as SSE events. The connection remains alive until the session is closed or the client disconnects.

> **Note**: Ensure your client sets `Accept: text/event-stream` in the POST requests as per MCP spec, so the server knows the client can handle SSE.

### DELETE /mcp – Session Termination

The DELETE route allows a client to explicitly terminate a session. According to the MCP spec, a client that no longer needs a session should send an HTTP DELETE to the MCP endpoint with the session ID.

Our handler will:

1. Check for a valid `mcp-session-id` header and session in the store
2. If valid, retrieve the transport and call `transport.handleRequest(req, res)` for the DELETE request
3. Use `reply.hijack()` as the SDK will close the session/transport

```typescript
fastify.delete('/mcp', async (request, reply) => {
  const sessionId = request.headers['mcp-session-id'] as string | undefined;
  
  if (!sessionId || !sessions[sessionId]) {
    return reply.status(400).send('Invalid or missing session ID');
  }
  
  const { transport } = sessions[sessionId];
  reply.hijack();
  await transport.handleRequest(request.raw, reply.raw);
  
  // Note: transport.handleRequest will internally close the session transport.
  // Our transport.onclose handler will then remove it from the sessions store 
  // and close the McpServer.
});
```

### Starting the Server

Finally, we start the Fastify server:

```typescript
// Start the Fastify server (listening on port 3000)
fastify.listen({ port: 3000 }, (err, address) => {
  if (err) {
    fastify.log.error(err);
    process.exit(1);
  }
  console.log(`MCP Fastify server listening at ${address}`);
});
```

The server is now up and will accept MCP connections on `http://localhost:3000/mcp`. At initialization, a client will POST (no `Mcp-Session-Id` header) and get back a session ID in the response header, then use that for the SSE GET and future POSTs.

## Defining Resources and Tools in Each Session

With the transport and routing in place, we need to give our MCP server something useful to expose! In MCP, you define resources and tools on the `McpServer` for each session.

We'll add:
- **Resource**: A read-only piece of data accessible via a URI
- **Tool**: An executable function the LLM can invoke

We register these in the `createMcpServer()` function so that every new session's `McpServer` has them available:

```typescript
function createMcpServer(): McpServer {
  const server = new McpServer({ 
    name: 'DemoServer', 
    version: '1.0.0' 
  });

  // Define a tool: "add" – adds two numbers and returns the result
  server.tool(
    'add',
    { 
      a: z.number().describe("First number"),
      b: z.number().describe("Second number") 
    },
    async ({ a, b }) => {
      // Tool implementation: returns a JSON-RPC result with content
      return {
        content: [{ 
          type: 'text', 
          text: String(a + b) 
        }]
      };
    }
  );

  // Define a resource: "greeting" – generates a greeting message
  server.resource(
    'greeting',
    new ResourceTemplate(
      'greeting://{name}', 
      { list: undefined }
    ),
    async (uri, { name }) => {
      return {
        contents: [{
          uri: uri.href,
          text: `Hello, ${name}!`
        }]
      };
    }
  );

  return server;
}
```

### Implementation Notes

- **Unique Names**: Each tool and resource has a unique name used by the client to request the action or data
- **Tool Schema**: Uses Zod for runtime validation of parameters
- **Resource Templates**: Define URI patterns with path parameters
- **Session Isolation**: Every session gets its own `McpServer` instance with these capabilities

You can add more resources and tools as needed. Just ensure they are added before connecting the server to the transport.

## Best Practices for Session Lifecycle & Cleanup

Building a multi-session MCP server introduces several considerations for robust operation:

### 1. Session ID Management
- Ensure session IDs are truly unique and hard to guess
- Use `crypto.randomUUID()` (UUID v4) as a good default
- Never use predictable IDs (like an index counter) in production

### 2. Validating Session Usage
- Always verify the session ID on incoming requests
- Return 400 Bad Request for missing or invalid session IDs
- This prevents mixing of contexts and is required by the protocol

### 3. Resource Cleanup
- Attach an `onclose` handler to each transport
- Remove sessions from memory to prevent leaks
- Call `server.close()` to release resources and stop ongoing operations

### 4. Client-Initiated Termination
- Encourage clients to use the DELETE call to clean up sessions
- This helps the server promptly reclaim resources
- DELETE triggers the same cleanup logic as a disconnect

### 5. Handling Disconnects
- Handle cases where the SSE connection drops unexpectedly
- The `onclose` event fires when connections break
- `StreamableHTTPServerTransport` ties session lifecycle to the connection

### 6. Error Handling
```typescript
try {
  await transport.handleRequest(request.raw, reply.raw, request.body);
} catch (error) {
  // Log error and return JSON-RPC error response
  console.error('Request handling error:', error);
  reply.send({
    jsonrpc: '2.0',
    error: { 
      code: -32603, 
      message: 'Internal Error' 
    },
    id: null
  });
}
```

### 7. Graceful Shutdown
```typescript
process.on('SIGTERM', async () => {
  // Close all active sessions
  for (const sessionId in sessions) {
    const { transport } = sessions[sessionId];
    transport.close();
  }
  
  // Stop accepting new requests
  await fastify.close();
  process.exit(0);
});
```

### 8. Security Considerations

Our example does not include authentication or authorization. In a real deployment:

- **Restrict Access**: Limit to trusted origins or require API keys/Bearer tokens
- **Validate Origin**: Check the Origin header to prevent DNS rebinding attacks
- **Implement Auth**: Add an authentication layer before processing requests
- **Rate Limiting**: Consider implementing rate limiting per session

Example authentication middleware:

```typescript
fastify.addHook('onRequest', async (request, reply) => {
  const authHeader = request.headers.authorization;
  
  if (!authHeader || !isValidToken(authHeader)) {
    reply.status(401).send({ error: 'Unauthorized' });
  }
});
```

## Conclusion

By following these patterns and best practices, you'll have a Fastify-based MCP server that can handle multiple sessions reliably. Each session operates with its own context, allowing multiple LLM clients to interact with your server concurrently without interfering with each other.

You can now:
- Register additional resources and tools on the server
- Implement custom business logic
- Scale to handle many concurrent sessions
- Build production-ready MCP services

Happy building!

## References

- [MCP Specification](https://spec.modelcontextprotocol.io)
- [TypeScript SDK Documentation](https://github.com/modelcontextprotocol/typescript-sdk)
- [Fastify Documentation](https://www.fastify.io/docs/)
- [Server-Sent Events (SSE) Specification](https://html.spec.whatwg.org/multipage/server-sent-events.html)