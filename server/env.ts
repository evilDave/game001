import type { Game } from './game';
import type { Registry } from './registry';

/** What Cloudflare gives the server (see wrangler.jsonc). */
export interface Env {
  /** One object per running game, named by its invite code. */
  GAMES: DurableObjectNamespace<Game>;
  /** One object for the whole server: running games, limits, admin sessions, the block list and history. */
  REGISTRY: DurableObjectNamespace<Registry>;
  /**
   * The admin password: a Worker secret, sent with every deploy from the `ADMIN_PASSWORD`
   * repository secret (.github/workflows/deploy-cloudflare.yml). Locally `npm start` sets it to
   * `admin` (vite.config.ts). There is no default here: unset, every admin request is refused.
   */
  ADMIN_PASSWORD?: string;
  /**
   * Set only on the local game server (`npm start`, vite.config.ts): the admin session cookie's
   * name there, carrying the server's port, and the cookie goes without `Secure`. Cookies ignore
   * ports, so the name keeps each checkout's sign-in apart. Never set on Cloudflare.
   */
  LOCAL_ADMIN_COOKIE?: string;
}

/** The name of the one registry object. */
export const REGISTRY_NAME = 'registry';
