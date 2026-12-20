import type { ClientMessage, ServerMessage } from '../../shared/protocol';

/**
 * What the player asks the server for when connecting: to start a game, or to join one.
 * `browserId` is the browser's own random identifier, for the admin's history.
 */
export type ConnectRequest =
  /** Start a game. */
  | { name: string; start: true; browserId: string }
  /**
   * Ask to join the game with this invite code, as typed; or, with `secret`, come back to the
   * place held for this player in it (after a reload or a dropped connection).
   */
  | { name: string; start: false; code: string; browserId: string; secret?: string };

/**
 * Why a connection ended.
 * - `unreachable`: the server could not be reached at all.
 * - `lost`: the connection dropped without the server saying why.
 * - `reload`: this copy of the game is out of date with the server.
 * - `ended`: the server ended it, and its last message said why (refused, removed, game over).
 * - `closed`: this side closed it.
 */
export type ConnectionEnd = 'unreachable' | 'lost' | 'reload' | 'ended' | 'closed';

/**
 * The game's connection to a multiplayer game. The rest of the game talks to this, not to how
 * messages travel, so the way they travel can change later (design.md decision 2). `P` is the
 * round's own messages.
 */
export interface Transport<P> {
  /** Whether messages can be sent now. */
  readonly isOpen: boolean;
  /** Send a message. Messages sent while not open are dropped. */
  send(message: ClientMessage<P>): void;
  /** Called with every message from the server. */
  onMessage(listener: (message: ServerMessage<P>) => void): void;
  /** Called once, when the connection ends for good. */
  onEnd(listener: (why: ConnectionEnd) => void): void;
  /** End the connection (leaving the game). */
  close(): void;
}
