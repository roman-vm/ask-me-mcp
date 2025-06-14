import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createMcpServer } from '../mcp/mcp-server';

export default async function (fastify: FastifyInstance) {
  fastify.get('/', async function (request: FastifyRequest, reply: FastifyReply) {
    // Check if this is an SSE request from Claude Code
    const acceptHeader = request.headers.accept;
    
    console.log('Root request headers:', request.headers);
    
    if (acceptHeader && acceptHeader.includes('text/event-stream')) {
      // This is Claude Code trying to establish SSE connection
      console.log('SSE request detected at root endpoint from Claude Code');
      
      // Redirect to the proper MCP endpoint
      const host = request.headers.host || 'localhost:3000';
      const url = new URL(`http://${host}/mcp`);
      
      console.log('Redirecting to:', url.toString());
      return reply.redirect(url.toString());
    }
    
    // Default welcome message
    return { message: 'Hello API' };
  });
}
