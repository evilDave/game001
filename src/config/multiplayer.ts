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
  /** Where a newly accepted player appears: beside the host, on open floor in sight of them. */
  joinBeside: {
    /** How far from the host, metres. */
    distanceMetres: 1.5,
    /**
     * Directions tried in turn, degrees from the way the host faces (positive to the right); the
     * first that is clear of walls is used.
     */
    anglesDegrees: [90, -90, 180, 135, -135, 45, -45, 0],
  },
  /**
   * How often each browser sends where its player stands, times per second. It is sent only when
   * it has changed, and again whenever someone joins.
   */
  poseUpdatesPerSecond: 10,
  /** How many of each other player's latest positions are kept, to draw them eased between. */
  posesKept: 4,
  /** Keys in the browser's storage (localStorage). */
  storage: {
    /** The name last used, offered again next time. */
    name: 'game001.multiplayer.name',
    /** The browser's own random identifier, so the admin can tell hosts apart (no other use). */
    browserId: 'game001.multiplayer.browserId',
  },
  /** The address parameter of an invite link, holding the invite code. */
  joinLinkParam: 'join',
  /** How an invite code is shown to the host: its words joined by this. */
  codeDisplaySeparator: ' ',
  /** The host's answer to a join request, as KeyboardEvent.code values. */
  keys: {
    yes: ['KeyY'],
    no: ['KeyN'],
  },
  /** How long short notices over the game stay on screen (someone left, where the code is), seconds. */
  noticeSeconds: 4,
  /** How long "Link copied" stays on the pause screen, seconds. */
  copiedSeconds: 2.5,
  text: {
    /** The start screen's multiplayer part. */
    heading: 'Play with friends',
    nameLabel: 'Your name',
    startGame: 'Start a multiplayer game',
    joinGame: 'Join a game',
    /** Shown while the server is creating the host's game. */
    starting: 'Starting a game…',
    /** When the name field is empty. */
    needName: 'Please give your name.',
    /** The join screen. */
    joinTitle: 'Join a game',
    codeLabel: 'Invite code',
    codePlaceholder: 'five words',
    askToJoin: 'Ask to join',
    back: 'Back',
    /** When the code field is empty. */
    needCode: 'Please enter the invite code.',
    /** The waiting screen, while the host decides. */
    waiting: 'Asking the host to let you in…',
    cancel: 'Cancel',
    /** The pause screen, for the host. {code} becomes the invite code. */
    inviteCode: 'Invite code: {code}',
    copyLink: 'Copy invite link',
    linkCopied: 'Link copied',
    /** If the browser will not copy: {link} becomes the link, to copy by hand. */
    copyFailed: 'Copy this link: {link}',
    /** Shown to the host as they enter a new game, for the mouse or for touch. */
    inviteHint: {
      mouse: 'Press Esc for the invite code',
      touch: 'Tap ❚❚ for the invite code',
    },
    /** The host's notice when someone asks to join. {name} becomes their name. */
    joinRequest: '{name} wants to join',
    /** The notice's buttons, with the mouse (naming the keys) and by touch. */
    yes: { mouse: 'Yes (Y)', touch: 'Yes' },
    no: { mouse: 'No (N)', touch: 'No' },
    /** Over the game when another player leaves. {name} becomes their name. */
    playerLeft: '{name} left the game.',
    /** The screen when a game ends for this player, and its button back to the start screen. */
    hostLeft: 'The host left, so the game is over.',
    stopped: 'The game was stopped.',
    removed: 'You were removed from the game.',
    lost: 'The connection to the game was lost.',
    ok: 'OK',
    /** Told to a player whose copy of the game is older or newer than the server's. */
    reload: 'The game has been updated. Please reload the page.',
    /** Shown when the server cannot be reached. */
    notAvailable: 'Multiplayer is not available right now.',
    /** Why the server would not let a player start or join a game. {max} is the longest name. */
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
