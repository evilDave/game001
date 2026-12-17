import { ADMIN_API_PATH, ADMIN_ROUTES, passwordFrom, type AdminGames } from '../shared/admin';
import { REGISTRY_NAME, type Env } from './env';

/** HTTP statuses of the admin requests. */
const STATUS = {
  /** No password, or a wrong one. */
  unauthorised: 401,
  /** Too many wrong passwords from this address: refused without checking. */
  tooManyTries: 429,
  notFound: 404,
  methodNotAllowed: 405,
} as const;

/** Admin answers hold names and addresses: never keep a copy anywhere along the way. */
const NO_STORE = { 'Cache-Control': 'no-store' };

/** Whether a request is an admin request (see shared/admin.ts). */
export function isAdminRequest(url: URL): boolean {
  return url.pathname === ADMIN_API_PATH || url.pathname.startsWith(`${ADMIN_API_PATH}/`);
}

/**
 * Answer an admin request. Every one needs the admin password; without it, the answer is an empty
 * refusal that says nothing about games, players or the server.
 */
export async function handleAdmin(request: Request, url: URL, env: Env): Promise<Response> {
  const address = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const registry = env.REGISTRY.getByName(REGISTRY_NAME);
  const access = await registry.checkAdminPassword(
    address,
    passwordFrom(request.headers.get('Authorization')),
  );
  if (access === 'locked-out') return empty(STATUS.tooManyTries);
  if (access === 'wrong') return empty(STATUS.unauthorised);

  const route = url.pathname.slice(ADMIN_API_PATH.length + 1);
  switch (route) {
    case ADMIN_ROUTES.games: {
      if (request.method !== 'GET') return empty(STATUS.methodNotAllowed);
      const answer: AdminGames = { games: await registry.runningGames() };
      return Response.json(answer, { headers: NO_STORE });
    }
    default:
      return empty(STATUS.notFound);
  }
}

function empty(status: number): Response {
  return new Response(null, { status, headers: NO_STORE });
}
