import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import path from 'path';

/**
 * UI route handler for serving the Angular application
 * 
 * @remarks
 * This route serves the compiled Angular application for the
 * human-in-the-loop interface. In development, you would typically
 * use the Angular dev server, but this allows serving the built
 * application in production.
 * 
 * @example
 * ```typescript
 * // Access the UI at: http://localhost:3000/ui/{sessionId}
 * ```
 */
export default async function uiRoute(
  fastify: FastifyInstance,
  opts: FastifyPluginOptions
) {
  // Serve the Angular app for any /ui/* route
  fastify.get('/ui/*', async (request, reply) => {
    // In production, this would serve the built Angular files
    // For now, we'll return a placeholder response
    reply.type('text/html').send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>AskMe MCP Interface</title>
          <meta charset="utf-8">
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              margin: 0;
              background: #f5f5f5;
            }
            .container {
              text-align: center;
              padding: 2rem;
              background: white;
              border-radius: 8px;
              box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            }
            code {
              background: #f0f0f0;
              padding: 0.2rem 0.4rem;
              border-radius: 3px;
              font-family: 'Roboto Mono', monospace;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>AskMe MCP Interface</h1>
            <p>The Angular UI will be served here.</p>
            <p>In development, run <code>npx nx serve askme-ui</code> to start the Angular dev server.</p>
            <p>Session ID: <code>${request.params['*']}</code></p>
          </div>
        </body>
      </html>
    `);
  });

  // Health check endpoint
  fastify.get('/ui', async (request, reply) => {
    reply.send({
      status: 'ok',
      message: 'UI route is working. Access /ui/{sessionId} to view the interface.'
    });
  });
}