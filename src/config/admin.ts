/**
 * The admin page (admin.html, src/admin/): the owner's view of the game server. Its requests and
 * answers are in shared/admin.ts; the limit on wrong passwords and the sessions' length are in
 * server/config.ts.
 */
export const ADMIN_CONFIG = {
  /** How often the list of running games is fetched again while the page is open, seconds. */
  refreshSeconds: 3,
  /**
   * Key in the browser's local storage where the admin page kept the password itself, before
   * sign-in made a session (issue #19). Anything still there is removed when the game or the admin
   * page loads.
   */
  oldPasswordStorageKey: 'game001.admin.password',
  /**
   * Key in the browser's local storage for the GitHub Pages copy's sign-in: the hash of the Pages
   * password it signed in with (src/admin/session.ts), kept until Sign out.
   */
  pagesStorageKey: 'game001.admin.pages',
  /** PBKDF2 rounds for the Pages copy's password hash (src/admin/pagesPassword.ts). */
  pagesHashIterations: 600_000,
  /** Random bytes in the Pages copy's password salt. */
  pagesSaltBytes: 16,
  /** The game's address from the admin page, relative to it (the site is served from a base of ./). */
  gameAddress: './',
  /** The admin page's address from the game, relative to it. */
  adminAddress: 'admin',
  /**
   * How often the history is fetched again while the page is open, seconds. Less often than the
   * running games: it holds days of games, and changes only as games start and end.
   */
  historyRefreshSeconds: 30,
  /**
   * Stopping a game, removing a player, blocking or unblocking an address, and switching new games
   * on or off take a second click on the same button within this
   * time, so a stray click does nothing, seconds.
   */
  confirmSeconds: 4,
  texts: {
    title: 'game001 admin',
    passwordLabel: 'Admin password',
    signIn: 'Sign in',
    signOut: 'Sign out',
    /** The link from the admin page to the game, in the same tab. */
    backToGame: 'Back to the game',
    checking: 'Checking…',
    wrongPassword: 'That password is not right.',
    /** When a session ends while the page is open (signed out elsewhere, or 30 days unused). */
    signedOutElsewhere: 'You are no longer signed in. Sign in again.',
    tooManyTries: 'Too many wrong passwords from this connection. Try again later.',
    /** The server has no admin password, so nobody can sign in. */
    notSetUp: 'The admin page is not set up on this server.',
    /** Signed in on the GitHub Pages copy, which has no game server to show. */
    signedInOnPages:
      'Signed in. This copy of the game has no game server, so there is nothing to show here; the game now has the Dev and Admin buttons.',
    unreachable: 'The game server cannot be reached. Trying again…',
    /** Shown before the time of the last successful refresh. */
    updatedAt: 'Updated',
    runningGames: 'Running games',
    noGames: 'No games are running.',
    /** Before when a game started. */
    started: 'Started',
    /** Column headings of a game's players; the last columns hold the Remove and Block buttons. */
    playerColumns: ['Name', 'Address', 'Role', 'Joined', '', ''],
    roles: { host: 'Host', guest: 'Guest' },
    /**
     * After the role of a player who is away (their place held after a reload or a lost
     * connection). {seconds} becomes how long the place is still held, whole seconds.
     */
    away: 'away, {seconds} s left',
    /** Heading of the players waiting for the host's answer. */
    waiting: 'Waiting for the host',
    /** The last column holds the Block buttons. */
    waitingColumns: ['Name', 'Address', 'Asked', ''],
    stopGame: 'Stop game',
    removePlayer: 'Remove',
    newGamesOn: 'New games: on. Anyone may start a game.',
    newGamesOff: 'New games: off. Running games carry on; starting a game is refused.',
    switchNewGamesOff: 'Switch new games off',
    switchNewGamesOn: 'Switch new games on',
    /** After switching, shown in place of the action's target. */
    switchedNewGamesOff: 'New games switched off.',
    switchedNewGamesOn: 'New games switched on.',
    blockAddress: 'Block address',
    unblockAddress: 'Unblock',
    blockedAddresses: 'Blocked addresses',
    noBlocked: 'No addresses are blocked.',
    /** The last column holds the Unblock buttons. */
    blockedColumns: ['Address', 'Blocked', ''],
    /** An action button after its first click, waiting for the second. */
    confirm: 'Click again to confirm',
    /** After an action, before the game's code or the player's name. */
    stopped: 'Stopped',
    removed: 'Removed',
    blocked: 'Blocked',
    unblocked: 'Unblocked',
    /** When the game or player had already gone by the time the action arrived. */
    alreadyGone: 'Already gone.',
    days: {
      heading: 'Games per day',
      /** Under the heading. */
      note: 'Kept for good, with no names or addresses.',
      empty: 'Nothing counted yet.',
      columns: ['Day', 'Games started', 'Rounds played', 'Players joined'],
    },
    history: {
      heading: 'History by person',
      empty: 'No games in the history.',
      hint: 'Click a heading to sort by it, and a person to see who they played with and the games they hosted.',
      /** Column headings, in order; each sorts the people. */
      columns: {
        name: 'Name',
        address: 'Address',
        hosted: 'Games hosted',
        visited: 'Games visited',
        rounds: 'Rounds played',
        lastPlayed: 'Last played',
      },
      /** Other names the same person has used, after their latest. */
      alsoCalled: 'also {names}',
      /** In an opened person's row, before the people they played with. */
      hostsVisited: 'Hosts they visited:',
      guestsHosted: 'Guests at their games:',
      /** One person they played with, in those lists. */
      playedWith: '{name} ({games})',
      /** When they played with no one. */
      playedWithNoOne: 'Played with no one yet.',
      /** A game in an opened host's list. */
      game: '{code}, started {started}',
      running: 'Still running',
      lasted: 'Lasted {time}',
      peak: 'most players at once: {players}',
      /** A game's host, before their name and address. */
      host: 'Host',
      /** What happened to a player, before their name. */
      events: { accepted: 'Joined', refused: 'Refused', left: 'Left', removed: 'Removed' },
      /**
       * Why a player was refused (a Refusal), or removed (by the host); any other reason is shown
       * as it is.
       */
      refusals: {
        'host-said-no': 'the host said no',
        full: 'the game was full',
        'name-taken': 'name taken',
        blocked: 'blocked',
        'place-gone': 'came back after their place had gone',
        banned: 'banned by the host',
        /** Why a player was removed: by the host (kicked), or banned by the host. */
        host: 'by the host',
        'host-ban': 'banned by the host',
      } as Record<string, string>,
      noRounds: 'No rounds.',
      round: 'Round {number}:',
      playing: 'being played',
      notFinished: 'not finished',
      won: 'won, everyone out in {time}',
      /** Won with some caught by the creature on the last level. */
      wonCaught: 'won in {time}, {names} caught',
      /** Won, with {names} left behind on the last level (add-creature-to-multiplayer decision 13). */
      abandoned: 'won in {time}, {names} left behind, {escaped} of {players} out',
      /** After abandoned, when the creature caught some on that level. */
      abandonedCaught: ', {names} caught',
      /** Lost: the creature caught everyone still inside a level, and nobody got out. */
      caught: 'lost, all caught by the creature after {time}',
    },
  },
};
