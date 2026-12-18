import type { Game } from './game';
import type { Registry } from './registry';

/** What Cloudflare gives the server (see wrangler.jsonc). */
export interface Env {
  /** One object per running game, named by its invite code. */
  GAMES: DurableObjectNamespace<Game>;
  /** One object for the whole server: running games, limits, admin password tries, and later the block list and history. */
  REGISTRY: DurableObjectNamespace<Registry>;
  /**
   * The admin password: a Worker secret, sent with every deploy from the `ADMIN_PASSWORD`
   * repository secret (.github/workflows/deploy-cloudflare.yml), and for local development in
   * `.dev.vars`, which git ignores. Unset, every admin request is refused.
   */
  ADMIN_PASSWORD?: string;
}

/** The name of the one registry object. */
export const REGISTRY_NAME = 'registry';
