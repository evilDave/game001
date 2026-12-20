/**
 * The messages between the game and the game server, used by both. Plain types and pure
 * functions only: no browser or Cloudflare APIs.
 *
 * The server understands the session messages here (start, join, rejoin, answer, leave, positions) and
 * forwards the round's own messages without reading them: they travel as `payload`, typed by the
 * game (see src/multiplayer/). Raise PROTOCOL_VERSION whenever any message, here or in the
 * game's round messages, changes in a way an older copy of the game would not understand.
 */

/** The version of the messages. A browser with a different version is told to reload. */
export const PROTOCOL_VERSION = 6;

/** The path the game connects to for a multiplayer game (a WebSocket). */
export const GAME_SOCKET_PATH = '/api/game';
/** The query parameters of a connection to GAME_SOCKET_PATH. */
export const SOCKET_PARAMS = {
  /** The game's PROTOCOL_VERSION. */
  version: 'v',
  /** The player's name. */
  name: 'name',
  /** Present to start a game: the browser's own random identifier (for the admin's history). */
  start: 'start',
  /** Present to ask to join a game: the invite code as typed. */
  join: 'join',
  /**
   * Sent with `join`: the browser's own random identifier (for the admin's history). A page from
   * before it was added sends none, and is kept in the history without one.
   */
  browser: 'browser',
  /**
   * Sent with `join` to come back to a place held in that game (after a reload or a dropped
   * connection): the place's secret, from `started` or `accepted`.
   */
  rejoin: 'rejoin',
} as const;

/** Rules the game and the server must agree on. */
export const SHARED_RULES = {
  /** Longest a player's name may be, characters after trimming spaces. */
  nameMaxLength: 16,
  /** Words in an invite code. */
  codeWords: 5,
  /** Between the words of an invite code in links and on screen. */
  codeSeparator: '-',
  /**
   * How long a player's place is held after their connection ends without them leaving on
   * purpose (a reload, a lost connection, a suspended page), seconds. The same for host and
   * guests. The server holds the place; the game keeps trying to come back for as long.
   */
  awayHoldSeconds: 300,
  /**
   * While connected, the game sends HEARTBEAT.ping this often, seconds, and the server answers
   * HEARTBEAT.pong (without waking the game object).
   */
  heartbeatSeconds: 5,
  /**
   * A ping unanswered for this long means the connection has died quietly, seconds: the game
   * reconnects.
   */
  heartbeatTimeoutSeconds: 15,
  /**
   * The server, when it is awake anyway, closes a player's connection that has sent no ping for
   * this long, and holds their place, seconds. More than a minute, as a browser may slow a hidden
   * page's timers to once a minute.
   */
  silentSeconds: 75,
} as const;

/** The heartbeat's messages: plain text, not JSON, so the server can answer without reading them. */
export const HEARTBEAT = {
  ping: 'ping',
  pong: 'pong',
} as const;

/** A player's number within one game, given by the server. The host is always HOST_ID. */
export type PlayerId = number;
export const HOST_ID: PlayerId = 1;

/** A player as every player in the game sees them. */
export interface PlayerInfo {
  id: PlayerId;
  name: string;
}

/** A player whose place is held, and how long it is still held, seconds. */
export interface AwayPlayer {
  id: PlayerId;
  secondsLeft: number;
}

/** Where a player stands and which way they face (metres, and radians of yaw). */
export interface Pose {
  x: number;
  z: number;
  yaw: number;
}

/** Why the server would not let a player start or join a game. */
export type Refusal =
  /** No running game has that code. */
  | 'not-found'
  /** The game already has the most players allowed. */
  | 'full'
  /** Someone in the game already has that name, ignoring case. */
  | 'name-taken'
  /** The name is empty, too long, or has characters that cannot be shown. */
  | 'bad-name'
  /** The host answered no. */
  | 'host-said-no'
  /** The admin has switched off starting new games. */
  | 'new-games-off'
  /** The server is running as many games as it allows. */
  | 'busy'
  /** This address has tried too many wrong codes, or started too many games, lately. */
  | 'too-many-tries'
  /** The admin has blocked this address. */
  | 'blocked'
  /** Coming back to a held place that is no longer held (ran out, or was removed). */
  | 'place-gone'
  /** The host has banned this player from this game. */
  | 'banned';

/** Why a game ended for everyone in it. */
export type GameOverReason = 'host-left' | 'stopped';

/** Why a player left a game. */
export type LeftReason = 'left' | 'removed';

/** Who removed a player from a game. */
export type RemovedBy = 'admin' | 'host';

/** From the game to the server. `P` is the round's own messages, which the server only forwards. */
export type ClientMessage<P = unknown> =
  /** The host's answer to a player waiting to join. */
  | { type: 'answer'; id: PlayerId; accept: boolean }
  /** Where the sender stands now; forwarded to every other player in the game. */
  | { type: 'pose'; pose: Pose }
  /** A round message from a guest to the host. */
  | { type: 'to-host'; payload: P }
  /** A round message from the host to one player, or to every guest if `to` is left out. */
  | { type: 'from-host'; to?: PlayerId; payload: P }
  /** From the host: a round has started (the first, or the next on playing again), for the admin's history. */
  | { type: 'round-started' }
  /** From the host: how a round ended, for the admin's history. */
  | { type: 'round-result'; result: RoundResult }
  /** Leaving the game on purpose: at once, with no place held. A host leaving ends the game. */
  | { type: 'leave' }
  /**
   * From the host: remove guest `id` from the game, connected or away; with `ban`, the game
   * refuses them from then on.
   */
  | { type: 'kick'; id: PlayerId; ban: boolean };

/** From the server to the game. `P` is the round's own messages. */
export type ServerMessage<P = unknown> =
  /** The browser's version of the messages is not the server's: reload the page. */
  | { type: 'reload' }
  /** Refused at the door; the connection closes. */
  | { type: 'refused'; reason: Refusal }
  /**
   * To the host: the game was created. The code's words are joined by codeSeparator. `secret`
   * is the place's secret, to come back to it (SOCKET_PARAMS.rejoin).
   */
  | { type: 'started'; code: string; you: PlayerId; secret: string }
  /** To a joining player: the host has been asked; wait for an answer. */
  | { type: 'waiting' }
  /**
   * To a joining player: the host said yes. `players` are everyone in the game, you included;
   * `away` those of them whose place is held. `secret` is the place's secret, as for `started`.
   */
  | {
      type: 'accepted';
      code: string;
      you: PlayerId;
      players: PlayerInfo[];
      away: AwayPlayer[];
      secret: string;
    }
  /** To a player who came back to their held place: the game as it is now, as for `accepted`. */
  | { type: 'rejoined'; code: string; you: PlayerId; players: PlayerInfo[]; away: AwayPlayer[] }
  /** To everyone else in the game: a player's connection ended, and their place is held. */
  | { type: 'player-away'; id: PlayerId; secondsLeft: number }
  /**
   * To everyone else in the game: a player came back to their place, held or still connected
   * (a reload the server had not yet seen close).
   */
  | { type: 'player-back'; id: PlayerId }
  /** To a connection whose place was taken by a newer one with its secret; the connection closes. */
  | { type: 'replaced' }
  /** To the host: someone asks to join. */
  | { type: 'join-request'; player: PlayerInfo }
  /** To the host: a waiting player gave up (or was refused by the server) before an answer. */
  | { type: 'join-withdrawn'; id: PlayerId }
  /** To everyone else in the game: a player was accepted. */
  | { type: 'player-joined'; player: PlayerInfo }
  /** To everyone else in the game: a player left. */
  | { type: 'player-left'; id: PlayerId; reason: LeftReason }
  /** To a player the admin or the host removed; the connection closes. */
  | { type: 'removed'; by: RemovedBy }
  /** The game is over for everyone; the connection closes. */
  | { type: 'game-over'; reason: GameOverReason }
  /** Another player's position. */
  | { type: 'pose'; from: PlayerId; pose: Pose }
  /** A round message from a guest, to the host. */
  | { type: 'from-player'; from: PlayerId; payload: P }
  /** A round message from the host. */
  | { type: 'from-host'; payload: P }
  /** The last message was too large or not understood, and was ignored. */
  | { type: 'ignored'; reason: 'too-large' | 'malformed' | 'not-allowed' };

/**
 * How a round ended, as the host reports it for the admin's history. `caught` names those the
 * creature caught on the last level; 'caught' is a round lost to the creature.
 */
export type RoundResult =
  | { outcome: 'won'; seconds: number; caught: string[] }
  | {
      outcome: 'abandoned';
      seconds: number;
      escaped: number;
      of: number;
      abandoned: string[];
      caught: string[];
    }
  | { outcome: 'caught'; seconds: number };

/**
 * A name as it is used: spaces trimmed. Returns undefined if the name is empty, too long, or
 * holds control characters.
 */
export function cleanName(name: string): string | undefined {
  const trimmed = name.normalize('NFC').trim();
  const length = [...trimmed].length;
  if (length === 0 || length > SHARED_RULES.nameMaxLength) return undefined;
  if (/\p{Cc}/u.test(trimmed)) return undefined;
  return trimmed;
}

/** Whether two names count as the same in one game: case is ignored. */
export function sameName(a: string, b: string): boolean {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase();
}

/**
 * An invite code as typed (any letter case, words separated by spaces or hyphens) in its one
 * standard form: lower case, words joined by codeSeparator.
 */
export function cleanCode(typed: string): string {
  return typed
    .toLowerCase()
    .split(/[\s-]+/)
    .filter((word) => word !== '')
    .join(SHARED_RULES.codeSeparator);
}
