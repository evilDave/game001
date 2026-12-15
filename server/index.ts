import { PROTOCOL_VERSION } from '../shared/protocol';

/**
 * The game server: a Cloudflare Worker. It answers requests under /api/; the game's own files are
 * served by Cloudflare from the built `dist/` folder (see wrangler.jsonc).
 */
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, protocol: PROTOCOL_VERSION });
    }
    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler;
