import type { Game } from './game';
import type { Registry } from './registry';

/** What Cloudflare gives the server (see wrangler.jsonc). */
export interface Env {
  /** One object per running game, named by its invite code. */
  GAMES: DurableObjectNamespace<Game>;
  /** One object for the whole server: running games, limits, and later the block list and history. */
  REGISTRY: DurableObjectNamespace<Registry>;
}

/** The name of the one registry object. */
export const REGISTRY_NAME = 'registry';
