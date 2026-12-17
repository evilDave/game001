import type { PlayerId } from './protocol';

/**
 * The admin page's requests to the game server, and what they answer: shared by the server and
 * the admin page (admin.html, src/admin/). No browser or Cloudflare APIs.
 */

/** Every admin request is under this path, and carries the password (see adminAuthorization). */
export const ADMIN_API_PATH = '/api/admin';

/** The admin requests, each at ADMIN_API_PATH followed by a slash and its name. */
export const ADMIN_ROUTES = {
  /** GET: the running games, the block list and the "new games" switch (AdminGames). */
  games: 'games',
  /** POST an AdminStop: stop a running game. */
  stop: 'stop',
  /** POST an AdminRemove: remove a player from a running game. */
  remove: 'remove',
  /** POST an AdminAddress: block an address, removing every player connected from it. */
  block: 'block',
  /** POST an AdminAddress: unblock an address. */
  unblock: 'unblock',
  /** POST an AdminNewGames: switch the starting of new games on or off. */
  newGames: 'new-games',
} as const;

/** The value of the Authorization header that carries the admin password. */
export function adminAuthorization(password: string): string {
  return `Bearer ${password}`;
}

/** The password in an Authorization header, if it holds one. */
export function passwordFrom(authorization: string | null): string | undefined {
  const match = /^Bearer (.+)$/.exec(authorization ?? '');
  return match?.[1];
}

/** A player in a running game, as the admin sees them. */
export interface AdminPlayer {
  /** Their number within the game (the host's is HOST_ID). */
  id: PlayerId;
  name: string;
  address: string;
  role: 'host' | 'guest';
  /** When they joined (for the host, when they started the game), milliseconds since 1970. */
  joinedAt: number;
}

/** A player waiting for the host's answer. */
export interface AdminWaiting {
  name: string;
  address: string;
  /** When they asked to join, milliseconds since 1970. */
  askedAt: number;
}

export interface AdminGame {
  /** The invite code, its words joined by SHARED_RULES.codeSeparator. */
  code: string;
  /** When it started, milliseconds since 1970. */
  startedAt: number;
  players: AdminPlayer[];
  waiting: AdminWaiting[];
}

/** A blocked network address. */
export interface AdminBlocked {
  address: string;
  /** When it was blocked, milliseconds since 1970. */
  blockedAt: number;
}

/** The answer to ADMIN_ROUTES.games. */
export interface AdminGames {
  games: AdminGame[];
  blocked: AdminBlocked[];
  /** Whether new games may be started. */
  newGamesOn: boolean;
}

/** The body of ADMIN_ROUTES.stop. */
export interface AdminStop {
  code: string;
}

/** The body of ADMIN_ROUTES.remove. Removing the host ends the game. */
export interface AdminRemove {
  code: string;
  id: PlayerId;
}

/** The body of ADMIN_ROUTES.block and ADMIN_ROUTES.unblock. */
export interface AdminAddress {
  address: string;
}

/** The body of ADMIN_ROUTES.newGames. */
export interface AdminNewGames {
  on: boolean;
}
