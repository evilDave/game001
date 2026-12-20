import {
  ADMIN_API_PATH,
  ADMIN_ROUTES,
  ADMIN_STATUS,
  type AdminSessionAnswer,
  type AdminSignInRequest,
} from '../../shared/admin';
import { ADMIN_CONFIG } from '../config/admin';
import { pagesPasswordMatches, type PagesPasswordHash } from './pagesPassword';

/** Why a sign-in was refused. */
export type SignInRefusal = 'wrong-password' | 'too-many-tries' | 'not-set-up' | 'unreachable';

/**
 * Being signed in as admin, as the game and the admin page see it (design decision 35). Signing in
 * happens only on the admin page; the game asks whether it has, to show the Dev and Admin buttons.
 * A sign-in lasts across visits until Sign out.
 */
export interface AdminSession {
  /** Whether this browser is signed in as admin. Rejects when the server cannot be reached. */
  signedIn(): Promise<boolean>;
  /** Sign in: why it was refused, or null once signed in. */
  signIn(password: string): Promise<SignInRefusal | null>;
  signOut(): Promise<void>;
}

/** The parts of localStorage a session uses. */
type KeptItems = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * The game server's sessions (`npm start` and the Cloudflare copy): an HttpOnly cookie the server
 * sets for 30 days and renews on use, which the browser sends with every admin request by itself.
 * `base` is the page's address, which the session route is found from.
 */
export function serverSession(base: string, fetcher: typeof fetch = fetch): AdminSession {
  const url = new URL(`${ADMIN_API_PATH}/${ADMIN_ROUTES.session}`, base);
  const ask = (init: RequestInit) => fetcher(url, { ...init, cache: 'no-store' });
  return {
    async signedIn() {
      const response = await ask({ method: 'GET' });
      if (!response.ok)
        throw new Error(`The admin session could not be checked (${response.status})`);
      return ((await response.json()) as AdminSessionAnswer).signedIn;
    },
    async signIn(password) {
      const body: AdminSignInRequest = { password };
      let response: Response;
      try {
        response = await ask({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      } catch {
        return 'unreachable';
      }
      if (response.ok) return null;
      if (response.status === ADMIN_STATUS.wrongPassword) return 'wrong-password';
      if (response.status === ADMIN_STATUS.tooManyTries) return 'too-many-tries';
      if (response.status === ADMIN_STATUS.notSetUp) return 'not-set-up';
      return 'unreachable';
    },
    async signOut() {
      await ask({ method: 'DELETE' });
    },
  };
}

/**
 * The GitHub Pages copy's sign-in, which has no server: the password is checked in the browser
 * against the hash its build keeps (null when built without one, which refuses every sign-in), and
 * the browser keeps that hash while signed in, so a new password signs everyone out.
 */
export function pagesSession(kept: PagesPasswordHash | null, storage: KeptItems): AdminSession {
  const key = ADMIN_CONFIG.pagesStorageKey;
  return {
    async signedIn() {
      return kept !== null && storage.getItem(key) === kept.hash;
    },
    async signIn(password) {
      if (!kept) return 'not-set-up';
      if (!(await pagesPasswordMatches(password, kept))) return 'wrong-password';
      storage.setItem(key, kept.hash);
      return null;
    },
    async signOut() {
      storage.removeItem(key);
    },
  };
}

/** Where a build is deployed, as the workflows name it in `VITE_DEPLOY_TARGET`. */
export const DEPLOY_TARGETS = { pages: 'pages', cloudflare: 'cloudflare' } as const;

/** Whether this copy signs in in the browser, with no server: the GitHub Pages copy. */
export const SIGNS_IN_IN_BROWSER = import.meta.env.VITE_DEPLOY_TARGET === DEPLOY_TARGETS.pages;

/**
 * Remove the password the admin page kept itself before sign-in made a session, so no browser
 * holds on to it.
 */
export function forgetOldPassword(storage: KeptItems): void {
  storage.removeItem(ADMIN_CONFIG.oldPasswordStorageKey);
}

/** This copy's admin sign-in. */
export function adminSession(): AdminSession {
  try {
    forgetOldPassword(localStorage);
  } catch {
    // Storage blocked: nothing kept to forget.
  }
  return SIGNS_IN_IN_BROWSER
    ? pagesSession(__PAGES_PASSWORD__, localStorage)
    : serverSession(location.href);
}
