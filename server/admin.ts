import {
  ADMIN_API_PATH,
  ADMIN_ROUTES,
  passwordFrom,
  type AdminAddress,
  type AdminGames,
  type AdminHistory,
  type AdminNewGames,
  type AdminRemove,
  type AdminStop,
} from '../shared/admin';
import { SERVER_CONFIG } from './config';
import { REGISTRY_NAME, type Env } from './env';

/** HTTP statuses of the admin requests. */
const STATUS = {
  /** No password, or a wrong one. */
  unauthorised: 401,
  /** Too many wrong passwords from this address: refused without checking. */
  tooManyTries: 429,
  /** Done; nothing more to say. */
  done: 204,
  /** The request's body is not what the action needs. */
  badRequest: 400,
  /** No such action, or the game or player is no longer there. */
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
      const answer: AdminGames = {
        games: await registry.runningGames(),
        blocked: await registry.blockedAddresses(),
        newGamesOn: await registry.newGamesOn(),
      };
      return Response.json(answer, { headers: NO_STORE });
    }
    case ADMIN_ROUTES.stop: {
      if (request.method !== 'POST') return empty(STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isStop(body)) return empty(STATUS.badRequest);
      return empty((await registry.stopGame(body.code)) ? STATUS.done : STATUS.notFound);
    }
    case ADMIN_ROUTES.remove: {
      if (request.method !== 'POST') return empty(STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isRemove(body)) return empty(STATUS.badRequest);
      const removed = await registry.removePlayer(body.code, body.id);
      return empty(removed ? STATUS.done : STATUS.notFound);
    }
    case ADMIN_ROUTES.block: {
      if (request.method !== 'POST') return empty(STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isAddress(body)) return empty(STATUS.badRequest);
      await registry.block(body.address);
      return empty(STATUS.done);
    }
    case ADMIN_ROUTES.unblock: {
      if (request.method !== 'POST') return empty(STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isAddress(body)) return empty(STATUS.badRequest);
      return empty((await registry.unblock(body.address)) ? STATUS.done : STATUS.notFound);
    }
    case ADMIN_ROUTES.newGames: {
      if (request.method !== 'POST') return empty(STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isNewGames(body)) return empty(STATUS.badRequest);
      await registry.setNewGames(body.on);
      return empty(STATUS.done);
    }
    case ADMIN_ROUTES.history: {
      if (request.method !== 'GET') return empty(STATUS.methodNotAllowed);
      const answer: AdminHistory = {
        games: await registry.historyGames(),
        days: await registry.historyDays(),
      };
      return Response.json(answer, { headers: NO_STORE });
    }
    default:
      return empty(STATUS.notFound);
  }
}

function empty(status: number): Response {
  return new Response(null, { status, headers: NO_STORE });
}

/** A request's JSON body, if it has one no larger than the server accepts from a game. */
async function readBody(request: Request): Promise<Record<string, unknown> | undefined> {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > SERVER_CONFIG.maxMessageBytes) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

function isStop(
  body: Record<string, unknown> | undefined,
): body is AdminStop & Record<string, unknown> {
  return typeof body?.code === 'string';
}

function isRemove(
  body: Record<string, unknown> | undefined,
): body is AdminRemove & Record<string, unknown> {
  return typeof body?.code === 'string' && Number.isInteger(body.id);
}

function isAddress(
  body: Record<string, unknown> | undefined,
): body is AdminAddress & Record<string, unknown> {
  return typeof body?.address === 'string' && body.address.trim() !== '';
}

function isNewGames(
  body: Record<string, unknown> | undefined,
): body is AdminNewGames & Record<string, unknown> {
  return typeof body?.on === 'boolean';
}
