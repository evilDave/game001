/**
 * The messages between the game and the game server, used by both. Plain types and pure
 * functions only: no browser or Cloudflare APIs.
 *
 * The server understands the session messages here (start, join, answer, leave, positions) and
 * forwards the round's own messages without reading them: they travel as `payload`, typed by the
 * game (see src/multiplayer/). Raise PROTOCOL_VERSION whenever any message, here or in the
 * game's round messages, changes in a way an older copy of the game would not understand.
 */

/** The version of the messages. A browser with a different version is told to reload. */
export const PROTOCOL_VERSION = 2;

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
} as const;

/** Rules the game and the server must agree on. */
export const SHARED_RULES = {
  /** Longest a player's name may be, characters after trimming spaces. */
  nameMaxLength: 16,
  /** Words in an invite code. */
  codeWords: 5,
  /** Between the words of an invite code in links and on screen. */
  codeSeparator: '-',
} as const;

/** A player's number within one game, given by the server. The host is always HOST_ID. */
export type PlayerId = number;
export const HOST_ID: PlayerId = 1;

/** A player as every player in the game sees them. */
export interface PlayerInfo {
  id: PlayerId;
  name: string;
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
  | 'blocked';

/** Why a game ended for everyone in it. */
export type GameOverReason = 'host-left' | 'stopped';

/** Why a player left a game. */
export type LeftReason = 'left' | 'removed';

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
  | { type: 'round-result'; result: RoundResult };

/** From the server to the game. `P` is the round's own messages. */
export type ServerMessage<P = unknown> =
  /** The browser's version of the messages is not the server's: reload the page. */
  | { type: 'reload' }
  /** Refused at the door; the connection closes. */
  | { type: 'refused'; reason: Refusal }
  /** To the host: the game was created. The code's words are joined by codeSeparator. */
  | { type: 'started'; code: string; you: PlayerId }
  /** To a joining player: the host has been asked; wait for an answer. */
  | { type: 'waiting' }
  /** To a joining player: the host said yes. `players` are everyone in the game, you included. */
  | { type: 'accepted'; code: string; you: PlayerId; players: PlayerInfo[] }
  /** To the host: someone asks to join. */
  | { type: 'join-request'; player: PlayerInfo }
  /** To the host: a waiting player gave up (or was refused by the server) before an answer. */
  | { type: 'join-withdrawn'; id: PlayerId }
  /** To everyone else in the game: a player was accepted. */
  | { type: 'player-joined'; player: PlayerInfo }
  /** To everyone else in the game: a player left. */
  | { type: 'player-left'; id: PlayerId; reason: LeftReason }
  /** To a player the admin removed; the connection closes. */
  | { type: 'removed' }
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

/** How a round ended, as the host reports it for the admin's history. */
export type RoundResult =
  | { outcome: 'won'; seconds: number }
  | { outcome: 'abandoned'; seconds: number; escaped: number; of: number; abandoned: string[] };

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
