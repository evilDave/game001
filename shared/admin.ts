import type { PlayerId } from './protocol';

/**
 * The admin page's requests to the game server, and what they answer: shared by the server and
 * the admin page (admin.html, src/admin/). No browser or Cloudflare APIs.
 */

/**
 * Every admin request is under this path. Each needs a session (the cookie set by signing in at
 * ADMIN_ROUTES.session), except that route itself.
 */
export const ADMIN_API_PATH = '/api/admin';

/** The admin requests, each at ADMIN_API_PATH followed by a slash and its name. */
export const ADMIN_ROUTES = {
  /**
   * GET: whether this browser is signed in (AdminSessionAnswer). POST an AdminSignInRequest: sign
   * in, which sets the session cookie. DELETE: sign out.
   */
  session: 'session',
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
  /** GET: the history of games (AdminHistory). */
  history: 'history',
} as const;

/** What signing in sends. */
export interface AdminSignInRequest {
  password: string;
}

/** The answer to asking whether signed in, to signing in and to signing out. */
export interface AdminSessionAnswer {
  signedIn: boolean;
}

/** HTTP statuses of the admin answers, for the server and the admin page alike. */
export const ADMIN_STATUS = {
  /** Done; nothing more to say. */
  done: 204,
  /** The request's body is not what the action needs. */
  badRequest: 400,
  /** No session, or one that has ended: sign in first. */
  signInFirst: 401,
  /** Signing in with a wrong password. */
  wrongPassword: 403,
  /** No such action, or the game or player is no longer there. */
  notFound: 404,
  methodNotAllowed: 405,
  /** Too many wrong passwords from this address: refused without checking. */
  tooManyTries: 429,
  /** The server has no admin password, so nobody can sign in. */
  notSetUp: 503,
} as const;

/** A player in a running game, as the admin sees them. */
export interface AdminPlayer {
  /** Their number within the game (the host's is HOST_ID). */
  id: PlayerId;
  name: string;
  address: string;
  role: 'host' | 'guest';
  /** When they joined (for the host, when they started the game), milliseconds since 1970. */
  joinedAt: number;
  /**
   * Set while the player is away (their connection ended and their place is held): when the
   * place stops being held, milliseconds since 1970.
   */
  awayUntil?: number;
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

/** Something that happened to a player in a game. */
export interface AdminHistoryEvent {
  kind: 'accepted' | 'refused' | 'left' | 'removed';
  name: string;
  address: string;
  /** When, milliseconds since 1970. */
  at: number;
  /** Why a player was refused (a Refusal from shared/protocol.ts). */
  reason?: string;
  /** The player's browser's own random identifier, to tell people apart; missing if it sent none. */
  browserId?: string;
}

/** One round of a game, numbered from 1, and how it ended. */
export type AdminHistoryRound = { number: number; startedAt: number } & (
  | { outcome: 'playing' }
  | { outcome: 'not-finished'; endedAt: number }
  | {
      outcome: 'won';
      endedAt: number;
      seconds: number;
      /** The names of those the creature caught on the last level. */
      caught: string[];
    }
  | {
      outcome: 'abandoned';
      endedAt: number;
      seconds: number;
      /** How many got out, of how many players. */
      escaped: number;
      players: number;
      /** The names of those left behind. */
      abandoned: string[];
      /** The names of those the creature caught on that level. */
      caught: string[];
    }
  /** The creature caught everyone still inside a level, and nobody got out of it. */
  | { outcome: 'caught'; endedAt: number; seconds: number }
);

/** A game in the history. */
export interface AdminHistoryGame {
  code: string;
  startedAt: number;
  /** When it ended; missing while it is running. */
  endedAt?: number;
  /** `browserId` is the host browser's own random identifier, to tell hosts apart. */
  host: { name: string; address: string; browserId: string };
  /** The most players it had at once, the host included. */
  peakPlayers: number;
  /** Oldest first. */
  events: AdminHistoryEvent[];
  rounds: AdminHistoryRound[];
}

/** One day's long-term counts: no names, addresses or identifiers. */
export interface AdminDayCounts {
  /** The day, as YYYY-MM-DD, in the server's counting time zone. */
  day: string;
  gamesStarted: number;
  roundsPlayed: number;
  /** Guests let in to games. */
  playersJoined: number;
}

/** The answer to ADMIN_ROUTES.history. */
export interface AdminHistory {
  /** Newest first. */
  games: AdminHistoryGame[];
  /** Every day with anything counted, newest first; kept without limit of time. */
  days: AdminDayCounts[];
}
