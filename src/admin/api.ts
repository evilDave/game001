import { ADMIN_API_PATH, adminAuthorization } from '../../shared/admin';

/**
 * HTTP statuses the server answers an admin request with when it refuses it, or when what it acts
 * on has gone (server/admin.ts).
 */
const REFUSED = { wrongPassword: 401, tooManyTries: 429, notFound: 404 } as const;
/** HTTP status of a request that was carried out and has nothing to say. */
const NO_CONTENT = 204;

/** The outcome of an admin request. */
export type AdminAnswer<T> =
  | { ok: true; value: T }
  | { ok: false; why: 'wrong-password' | 'too-many-tries' | 'not-found' | 'unreachable' };

/** Make an admin request (a route from ADMIN_ROUTES) with the password. */
export async function adminRequest<T>(
  route: string,
  password: string,
  init: RequestInit = {},
): Promise<AdminAnswer<T>> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', adminAuthorization(password));
  let response: Response;
  try {
    response = await fetch(new URL(`${ADMIN_API_PATH}/${route}`, location.href), {
      ...init,
      cache: 'no-store',
      headers,
    });
  } catch {
    return { ok: false, why: 'unreachable' };
  }
  if (response.status === REFUSED.wrongPassword) return { ok: false, why: 'wrong-password' };
  if (response.status === REFUSED.tooManyTries) return { ok: false, why: 'too-many-tries' };
  if (response.status === REFUSED.notFound) return { ok: false, why: 'not-found' };
  if (!response.ok) return { ok: false, why: 'unreachable' };
  if (response.status === NO_CONTENT) return { ok: true, value: undefined as T };
  try {
    return { ok: true, value: (await response.json()) as T };
  } catch {
    return { ok: false, why: 'unreachable' };
  }
}
