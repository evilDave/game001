import type { Refusal } from '../../shared/protocol';

/**
 * Multiplayer: playing a round with friends through the game server. Rules the game and the server
 * must agree on (the longest name, the words in a code) are in shared/protocol.ts; the server's
 * own limits are in server/config.ts.
 */
export const MULTIPLAYER_CONFIG = {
  connection: {
    /** How long to wait for the server to answer before saying multiplayer is not available, seconds. */
    connectTimeoutSeconds: 8,
  },
  /** How often each browser sends where its player stands, times per second. */
  poseUpdatesPerSecond: 10,
  /** Keys in the browser's storage (localStorage). */
  storage: {
    /** The name last used, offered again next time. */
    name: 'game001.multiplayer.name',
    /** The browser's own random identifier, so the admin can tell hosts apart (no other use). */
    browserId: 'game001.multiplayer.browserId',
  },
  /** The address parameter of an invite link, holding the invite code. */
  joinLinkParam: 'join',
  text: {
    /** Told to a player whose copy of the game is older or newer than the server's. */
    reload: 'The game has been updated. Please reload the page.',
    /** Shown when the server cannot be reached. */
    notAvailable: 'Multiplayer is not available right now.',
    /** Why the server would not let a player start or join a game. */
    refused: {
      'not-found': 'No game was found with that code.',
      full: 'That game is full.',
      'name-taken': 'Someone in that game already has that name. Please choose another.',
      'bad-name': 'Please give a name of up to {max} characters.',
      'host-said-no': 'The host did not let you in.',
      'new-games-off': 'New games are not being started right now.',
      busy: 'Too many games are running right now. Please try again later.',
      'too-many-tries': 'Too many tries from this connection. Please wait a while and try again.',
      blocked: 'You cannot play from this connection.',
    } satisfies Record<Refusal, string>,
  },
};
