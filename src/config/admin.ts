/**
 * The admin page (admin.html, src/admin/): the owner's view of the game server. Its requests and
 * answers are in shared/admin.ts; the limit on wrong passwords is in server/config.ts.
 */
export const ADMIN_CONFIG = {
  /** How often the list of running games is fetched again while the page is open, seconds. */
  refreshSeconds: 3,
  /**
   * Key in the browser's session storage (sessionStorage) for the password, so it lasts until the
   * tab is closed and no longer.
   */
  passwordStorageKey: 'game001.admin.password',
  /**
   * Stopping a game or removing a player takes a second click on the same button within this
   * time, so a stray click does nothing, seconds.
   */
  confirmSeconds: 4,
  texts: {
    title: 'game001 admin',
    passwordLabel: 'Admin password',
    signIn: 'Sign in',
    signOut: 'Sign out',
    checking: 'Checking…',
    wrongPassword: 'That password is not right.',
    passwordRejected: 'The password is no longer accepted. Sign in again.',
    tooManyTries: 'Too many wrong passwords from this connection. Try again later.',
    unreachable: 'The game server cannot be reached. Trying again…',
    /** Shown before the time of the last successful refresh. */
    updatedAt: 'Updated',
    runningGames: 'Running games',
    noGames: 'No games are running.',
    /** Before when a game started. */
    started: 'Started',
    /** Column headings of a game's players; the last column holds the Remove buttons. */
    playerColumns: ['Name', 'Address', 'Role', 'Joined', ''],
    roles: { host: 'Host', guest: 'Guest' },
    /** Heading of the players waiting for the host's answer. */
    waiting: 'Waiting for the host',
    waitingColumns: ['Name', 'Address', 'Asked'],
    stopGame: 'Stop game',
    removePlayer: 'Remove',
    /** A Stop or Remove button after its first click, waiting for the second. */
    confirm: 'Click again to confirm',
    /** After an action, before the game's code or the player's name. */
    stopped: 'Stopped',
    removed: 'Removed',
    /** When the game or player had already gone by the time the action arrived. */
    alreadyGone: 'Already gone.',
  },
};
