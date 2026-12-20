import { ADMIN_API_PATH, ADMIN_STATUS } from '../../shared/admin';

/** The outcome of an admin request. */
export type AdminAnswer<T> =
  { ok: true; value: T } | { ok: false; why: 'signed-out' | 'not-found' | 'unreachable' };

/**
 * Make an admin request (a route from ADMIN_ROUTES). The browser sends the session's cookie by
 * itself (src/admin/session.ts); without a live session the server answers "sign in first".
 */
export async function adminRequest<T>(
  route: string,
  init: RequestInit = {},
): Promise<AdminAnswer<T>> {
  let response: Response;
  try {
    response = await fetch(new URL(`${ADMIN_API_PATH}/${route}`, location.href), {
      ...init,
      cache: 'no-store',
    });
  } catch {
    return { ok: false, why: 'unreachable' };
  }
  if (response.status === ADMIN_STATUS.signInFirst) return { ok: false, why: 'signed-out' };
  if (response.status === ADMIN_STATUS.notFound) return { ok: false, why: 'not-found' };
  if (!response.ok) return { ok: false, why: 'unreachable' };
  if (response.status === ADMIN_STATUS.done) return { ok: true, value: undefined as T };
  try {
    return { ok: true, value: (await response.json()) as T };
  } catch {
    return { ok: false, why: 'unreachable' };
  }
}
