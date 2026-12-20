import {
  cleanCode,
  cleanName,
  GAME_SOCKET_PATH,
  PROTOCOL_VERSION,
  SOCKET_PARAMS,
  type ServerMessage,
} from '../shared/protocol';
import { handleAdmin, isAdminRequest } from './admin';
import { CONNECT_PARAMS, endConnection, type ConnectRole } from './game';
import { REGISTRY_NAME, type Env } from './env';
import type { Admission } from './registry';

export { Game } from './game';
export { Registry } from './registry';

/** The address of the internal request that hands a connection to a game object. */
const GAME_CONNECT_URL = 'https://game/connect';

/**
 * The game server: a Cloudflare Worker. It answers requests under /api/; the game's own files are
 * served by Cloudflare from the built `dist/` folder (see wrangler.jsonc).
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, protocol: PROTOCOL_VERSION });
    }
    if (url.pathname === GAME_SOCKET_PATH) {
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('Expected a WebSocket', { status: 426 });
      }
      return connect(request, url.searchParams, env);
    }
    if (isAdminRequest(url)) return handleAdmin(request, url, env);
    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;

/** A browser connects to start or join a game. Admit it to the game, or refuse it. */
async function connect(request: Request, params: URLSearchParams, env: Env): Promise<Response> {
  if (Number(params.get(SOCKET_PARAMS.version)) !== PROTOCOL_VERSION) {
    return closedSocket({ type: 'reload' });
  }
  const name = cleanName(params.get(SOCKET_PARAMS.name) ?? '');
  if (name === undefined) return closedSocket({ type: 'refused', reason: 'bad-name' });

  const address = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const registry = env.REGISTRY.getByName(REGISTRY_NAME);
  let admission: Admission;
  let role: ConnectRole;
  let browserId: string;
  if (params.has(SOCKET_PARAMS.start)) {
    browserId = params.get(SOCKET_PARAMS.start) ?? '';
    admission = await registry.startGame(address, { name, browserId });
    role = 'host';
  } else if (params.has(SOCKET_PARAMS.join)) {
    // Coming back to a held place (with its secret) is checked as a join; the game checks the
    // secret.
    admission = await registry.findGame(address, cleanCode(params.get(SOCKET_PARAMS.join) ?? ''));
    role = 'guest';
    browserId = params.get(SOCKET_PARAMS.browser) ?? '';
  } else {
    return new Response('Start or join a game', { status: 400 });
  }
  if (!admission.ok) return closedSocket({ type: 'refused', reason: admission.refused });

  const handOver = new URL(GAME_CONNECT_URL);
  handOver.searchParams.set(CONNECT_PARAMS.code, admission.code);
  handOver.searchParams.set(CONNECT_PARAMS.role, role);
  handOver.searchParams.set(CONNECT_PARAMS.name, name);
  handOver.searchParams.set(CONNECT_PARAMS.address, address);
  handOver.searchParams.set(CONNECT_PARAMS.browser, browserId);
  const secret = params.get(SOCKET_PARAMS.rejoin);
  if (secret !== null) handOver.searchParams.set(CONNECT_PARAMS.secret, secret);
  return env.GAMES.getByName(admission.code).fetch(
    new Request(handOver, { headers: { Upgrade: 'websocket' } }),
  );
}

/**
 * Accept the connection only to send one message and close it: a browser cannot read why a
 * WebSocket was turned away, but it can read a message.
 */
function closedSocket(message: ServerMessage): Response {
  const [client, socket] = Object.values(new WebSocketPair());
  socket.accept();
  endConnection(socket, message);
  return new Response(null, { status: 101, webSocket: client });
}
