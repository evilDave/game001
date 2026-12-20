import { adminRequest } from '../admin/api';
import { ADMIN_CONFIG } from '../config/admin';
import { ADMIN_ROUTES } from '../../shared/admin';

/**
 * Whether this browser is signed in to the admin page (design decision 35): its password is kept by
 * the browser until Sign out, so this is true in every tab once it has signed in at /admin. The
 * password is checked with the server, so an old or wrong one does not count.
 */
export async function isSignedInAsAdmin(): Promise<boolean> {
  let password: string | null = null;
  try {
    password = localStorage.getItem(ADMIN_CONFIG.passwordStorageKey);
  } catch {
    // Storage blocked: not signed in.
  }
  if (!password) return false;
  const answer = await adminRequest(ADMIN_ROUTES.games, password);
  return answer.ok;
}
