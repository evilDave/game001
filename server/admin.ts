import {
  ADMIN_API_PATH,
  ADMIN_ROUTES,
  ADMIN_STATUS,
  type AdminAddress,
  type AdminGames,
  type AdminHistory,
  type AdminNewGames,
  type AdminRemove,
  type AdminSessionAnswer,
  type AdminStop,
} from '../shared/admin';
import { adminCookie, readCookie, sessionCookieHeader, type AdminCookie } from './adminSessions';
import { SERVER_CONFIG } from './config';
import { REGISTRY_NAME, type Env } from './env';
import type { Registry } from './registry';

/** Admin answers hold names and addresses: never keep a copy anywhere along the way. */
const NO_STORE = { 'Cache-Control': 'no-store' };

/** Whether a request is an admin request (see shared/admin.ts). */
export function isAdminRequest(url: URL): boolean {
  return url.pathname === ADMIN_API_PATH || url.pathname.startsWith(`${ADMIN_API_PATH}/`);
}

/**
 * Answer an admin request (design decision 35). Signing in, out, and asking whether signed in are
 * at ADMIN_ROUTES.session; every other request needs a live session, and without one the answer is
 * an empty refusal that says nothing about games, players or the server. Each answer to a live
 * session sets its cookie again, so the sign-in lasts while it is used.
 */
export async function handleAdmin(request: Request, url: URL, env: Env): Promise<Response> {
  const registry = env.REGISTRY.getByName(REGISTRY_NAME);
  const cookie = adminCookie(env.LOCAL_ADMIN_COOKIE);
  const token = readCookie(request.headers.get('Cookie'), cookie.name);
  const route = url.pathname.slice(ADMIN_API_PATH.length + 1);
  if (route === ADMIN_ROUTES.session) return session(request, registry, cookie, token);
  if (!(await registry.adminSession(token))) return empty(ADMIN_STATUS.signInFirst);
  const answer = await adminAction(request, route, registry);
  answer.headers.set('Set-Cookie', sessionCookieHeader(cookie, token ?? ''));
  return answer;
}

/** Sign in (POST), sign out (DELETE), or ask whether signed in (GET). */
async function session(
  request: Request,
  registry: DurableObjectStub<Registry>,
  cookie: AdminCookie,
  token: string | undefined,
): Promise<Response> {
  switch (request.method) {
    case 'GET': {
      const live = await registry.adminSession(token);
      return sessionAnswer(live, live && token ? sessionCookieHeader(cookie, token) : undefined);
    }
    case 'DELETE':
      await registry.adminSignOut(token);
      return sessionAnswer(false, sessionCookieHeader(cookie, ''));
    case 'POST': {
      const body = await readBody(request);
      const password = typeof body?.password === 'string' ? body.password : undefined;
      const address = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      const result = await registry.adminSignIn(address, password);
      switch (result.kind) {
        case 'signed-in':
          return sessionAnswer(true, sessionCookieHeader(cookie, result.token));
        case 'wrong':
          // Waited out here, not in the Registry, so a guesser never holds up the one object.
          await new Promise((resolve) =>
            setTimeout(resolve, SERVER_CONFIG.admin.wrongPasswordDelayMs),
          );
          return empty(ADMIN_STATUS.wrongPassword);
        case 'locked-out':
          return empty(ADMIN_STATUS.tooManyTries);
        case 'not-set-up':
          return empty(ADMIN_STATUS.notSetUp);
      }
      break;
    }
  }
  return empty(ADMIN_STATUS.methodNotAllowed);
}

function sessionAnswer(signedIn: boolean, setCookie: string | undefined): Response {
  const body: AdminSessionAnswer = { signedIn };
  const response = Response.json(body, { headers: NO_STORE });
  if (setCookie) response.headers.set('Set-Cookie', setCookie);
  return response;
}

/** One of the admin page's requests, from a signed-in admin. */
async function adminAction(
  request: Request,
  route: string,
  registry: DurableObjectStub<Registry>,
): Promise<Response> {
  switch (route) {
    case ADMIN_ROUTES.games: {
      if (request.method !== 'GET') return empty(ADMIN_STATUS.methodNotAllowed);
      const answer: AdminGames = {
        games: await registry.runningGames(),
        blocked: await registry.blockedAddresses(),
        newGamesOn: await registry.newGamesOn(),
      };
      return Response.json(answer, { headers: NO_STORE });
    }
    case ADMIN_ROUTES.stop: {
      if (request.method !== 'POST') return empty(ADMIN_STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isStop(body)) return empty(ADMIN_STATUS.badRequest);
      return empty(
        (await registry.stopGame(body.code)) ? ADMIN_STATUS.done : ADMIN_STATUS.notFound,
      );
    }
    case ADMIN_ROUTES.remove: {
      if (request.method !== 'POST') return empty(ADMIN_STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isRemove(body)) return empty(ADMIN_STATUS.badRequest);
      const removed = await registry.removePlayer(body.code, body.id);
      return empty(removed ? ADMIN_STATUS.done : ADMIN_STATUS.notFound);
    }
    case ADMIN_ROUTES.block: {
      if (request.method !== 'POST') return empty(ADMIN_STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isAddress(body)) return empty(ADMIN_STATUS.badRequest);
      await registry.block(body.address);
      return empty(ADMIN_STATUS.done);
    }
    case ADMIN_ROUTES.unblock: {
      if (request.method !== 'POST') return empty(ADMIN_STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isAddress(body)) return empty(ADMIN_STATUS.badRequest);
      return empty(
        (await registry.unblock(body.address)) ? ADMIN_STATUS.done : ADMIN_STATUS.notFound,
      );
    }
    case ADMIN_ROUTES.newGames: {
      if (request.method !== 'POST') return empty(ADMIN_STATUS.methodNotAllowed);
      const body = await readBody(request);
      if (!isNewGames(body)) return empty(ADMIN_STATUS.badRequest);
      await registry.setNewGames(body.on);
      return empty(ADMIN_STATUS.done);
    }
    case ADMIN_ROUTES.history: {
      if (request.method !== 'GET') return empty(ADMIN_STATUS.methodNotAllowed);
      const answer: AdminHistory = {
        games: await registry.historyGames(),
        days: await registry.historyDays(),
      };
      return Response.json(answer, { headers: NO_STORE });
    }
    default:
      return empty(ADMIN_STATUS.notFound);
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
