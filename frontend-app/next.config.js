// Where the Next.js *server* reaches the backend (not the browser: that uses
// NEXT_PUBLIC_API_URL). Baked into the route manifest at build time.
const BACKEND = (process.env.API_PROXY_TARGET || 'http://localhost:8080').replace(/\/$/, '');

const wantsLlm = [{ type: 'query', key: 'format', value: 'llm' }];

module.exports = {
  async rewrites() {
    return {
      // Board page URLs with ?format=llm answer with the API's plain-text rendering,
      // so an agent handed a link to a card or project can read it directly.
      beforeFiles: [
        // The site root is the plain-text agent guide; the visual board lives at /kanban.
        { source: '/', destination: `${BACKEND}/llms.txt` },
        { source: '/kanban', has: wantsLlm, destination: `${BACKEND}/api/cards` },
        { source: '/projects', has: wantsLlm, destination: `${BACKEND}/api/projects` },
        { source: '/project/:id', has: wantsLlm, destination: `${BACKEND}/api/projects/:id/categories` },
        { source: '/card/:id', has: wantsLlm, destination: `${BACKEND}/api/cards/:id` },
        {
          source: '/card/:id/comment/:commentId',
          has: wantsLlm,
          destination: `${BACKEND}/api/cards/:id/comments/:commentId`,
        },
      ],
      // The agent guide and the whole REST API are reachable on the frontend's
      // origin, so agents only need the one URL they were given.
      afterFiles: [
        { source: '/llms.txt', destination: `${BACKEND}/llms.txt` },
        { source: '/api/:path*', destination: `${BACKEND}/api/:path*` },
        // The MCP endpoint (POST only), so MCP clients can use the same URL: <board URL>/mcp
        { source: '/mcp', destination: `${BACKEND}/mcp` },
      ],
    };
  },
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'Link', value: '</llms.txt>; rel="help"; type="text/plain"' }] }];
  },
};
