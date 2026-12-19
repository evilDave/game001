import { adminRequest } from '../admin/api';
import { ADMIN_CONFIG } from '../config/admin';
import { ADMIN_ROUTES } from '../../shared/admin';

/**
 * Whether this tab is signed in to the admin page (design decision 35): its password is kept for
 * the tab, so this is true after signing in at /admin and then going to the game in the same tab.
 * The password is checked with the server, so an old or wrong one does not count.
 */
export async function isSignedInAsAdmin(): Promise<boolean> {
  let password: string | null = null;
  try {
    password = sessionStorage.getItem(ADMIN_CONFIG.passwordStorageKey);
  } catch {
    // Storage blocked: not signed in.
  }
  if (!password) return false;
  const answer = await adminRequest(ADMIN_ROUTES.games, password);
  return answer.ok;
}
