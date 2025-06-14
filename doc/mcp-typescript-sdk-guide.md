# Model Context Protocol (MCP) Server – TypeScript SDK Documentation

## Introduction to MCP and Key Concepts

**Model Context Protocol (MCP)** is an open protocol that standardizes how AI applications (LLMs and their hosts) connect to external data sources and tools. MCP enables AI systems to retrieve resources, invoke tools, and apply predefined prompts through a standardized interface, enhancing interoperability.

### Key MCP Concepts

- **Resources**: Read-only contextual data (e.g., files, configs)
- **Tools**: Executable functions or operations (e.g., fetch data, trigger an action)
- **Prompts**: Predefined prompt templates to guide model behavior
- **Sampling**: Client-requested LLM completions from the server side
- **Sessions and Events**: State maintained during a client-server session, enabling reactive updates

## Overview of the TypeScript SDK

The official TypeScript SDK allows you to build MCP-compliant servers in a type-safe and protocol-compliant way, abstracting low-level JSON-RPC details.

### Features

- Manages server lifecycle and client connections
- Allows registering resources, tools, prompts
- Provides built-in transport layers (e.g., STDIO, HTTP)
- Encourages schema validation with Zod

## Getting Started

### Basic Server Setup

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// Create server instance
const server = new McpServer({
  name: "DemoServer",
  version: "1.0.0"
});

// Register a tool
server.tool(
  "add",
  { a: z.number(), b: z.number() },
  async ({ a, b }) => ({ 
    content: [{ type: "text", text: String(a + b) }] 
  })
);

// Register a resource
server.resource(
  "greeting",
  new ResourceTemplate("greeting://{name}", { list: undefined }),
  async (uri, { name }) => ({
    contents: [{ uri: uri.href, text: `Hello, ${name}!` }]
  })
);

// Connect via STDIO transport
const transport = new StdioServerTransport();
await server.connect(transport);
```

## API Details

### McpServer

The main server class that handles capability registration and dispatch.

```typescript
new McpServer({ name, version, capabilities? })
```

### Resources

Resources provide read-only access to data. Use static URIs or `ResourceTemplate` for dynamic URIs.

#### Static Resource

```typescript
server.resource("config", "config://app", async (uri) => ({
  contents: [{ uri: uri.href, text: "App settings..." }]
}));
```

#### Dynamic Resource with Template

```typescript
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/index.js";

server.resource(
  "file",
  new ResourceTemplate("file://{path}", { list: true }),
  async (uri, { path }) => ({
    contents: [{ uri: uri.href, text: await readFile(path) }]
  })
);
```

### Tools

Tools execute functions with validated input schemas using Zod.

```typescript
server.tool(
  "calculate-bmi",
  {
    weightKg: z.number().describe("Weight in kilograms"),
    heightM: z.number().describe("Height in meters")
  },
  async ({ weightKg, heightM }) => {
    const bmi = weightKg / (heightM * heightM);
    return { 
      content: [{ 
        type: "text", 
        text: `BMI = ${bmi.toFixed(2)}` 
      }] 
    };
  }
);
```

#### Runtime Control

Tools support runtime management:

```typescript
const tool = server.tool(...);
tool.disable();  // Temporarily disable
tool.enable();   // Re-enable
tool.remove();   // Permanently remove
```

### Prompts

Prompts provide reusable templates for model interactions.

```typescript
server.prompt(
  "review-code",
  { code: z.string().describe("Source code to review") },
  ({ code }) => ({
    messages: [
      { 
        role: "system", 
        content: { 
          type: "text", 
          text: "You are a senior code reviewer." 
        } 
      },
      { 
        role: "user", 
        content: { 
          type: "text", 
          text: `Please review the following:\n${code}` 
        } 
      }
    ]
  })
);
```

## Connecting via Transports

### STDIO Transport

Standard input/output transport for CLI applications.

```typescript
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const transport = new StdioServerTransport();
await server.connect(transport);
```

### HTTP Transport (Session-based)

HTTP transport with session management using Express.

```typescript
import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const app = express();
app.use(express.json());

// Store active sessions
const transports = new Map<string, StreamableHTTPServerTransport>();

// Initialize session
app.post("/mcp", async (req, res) => {
  const sessionId = req.body.sessionId || crypto.randomUUID();
  const transport = new StreamableHTTPServerTransport();
  transports.set(sessionId, transport);
  
  await server.connect(transport);
  res.json({ sessionId });
});

// SSE stream for messages
app.get("/mcp", async (req, res) => {
  const sessionId = req.query.sessionId as string;
  const transport = transports.get(sessionId);
  
  if (!transport) {
    return res.status(404).json({ error: "Session not found" });
  }
  
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive"
  });
  
  // Stream messages to client
  transport.pipe(res);
});

// Clean up session
app.delete("/mcp", async (req, res) => {
  const sessionId = req.body.sessionId;
  const transport = transports.get(sessionId);
  
  if (transport) {
    transport.close();
    transports.delete(sessionId);
  }
  
  res.json({ status: "closed" });
});

app.listen(3000, () => {
  console.log("MCP server running on port 3000");
});
```

## Advanced Features

### Error Handling

```typescript
server.tool(
  "divide",
  { a: z.number(), b: z.number() },
  async ({ a, b }) => {
    if (b === 0) {
      throw new Error("Division by zero");
    }
    return { 
      content: [{ 
        type: "text", 
        text: String(a / b) 
      }] 
    };
  }
);
```

### Notifications

Send notifications to clients:

```typescript
server.sendNotification({
  method: "resource/updated",
  params: { uri: "config://app" }
});
```

### Request Context

Access request metadata:

```typescript
server.tool(
  "context-aware",
  {},
  async (args, request) => {
    console.log("Client info:", request.meta);
    return { content: [{ type: "text", text: "Done" }] };
  }
);
```

## Best Practices

1. **Schema Validation**: Always use Zod schemas for tool inputs
2. **Error Messages**: Provide clear, actionable error messages
3. **Resource URIs**: Follow consistent URI patterns (e.g., `protocol://path`)
4. **Async Operations**: Handle promises properly and avoid blocking
5. **Memory Management**: Clean up resources in session handlers

## Conclusion

The TypeScript SDK provides a robust foundation for building MCP servers with:

- Type-safe development experience
- Built-in protocol compliance
- Flexible transport options
- Rich feature set for AI integration

## Resources

- [GitHub Repository](https://github.com/modelcontextprotocol/typescript-sdk)
- [Official Documentation](https://modelcontextprotocol.io)
- [Example Implementations](https://modelcontextprotocol.io/examples)
- [Protocol Specification](https://spec.modelcontextprotocol.io)