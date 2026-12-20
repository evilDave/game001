/**
 * The game server's settings. Rules the game and the server must agree on (the longest name, the
 * words in a code) are in shared/protocol.ts.
 */
export const SERVER_CONFIG = {
  /** Most players in one game, the host included. */
  maxPlayers: 8,
  /** Most games running at once on the whole server (keeps within the host's free daily limit). */
  maxRunningGames: 20,
  /** Largest message accepted from a browser, bytes. Larger ones are ignored. */
  maxMessageBytes: 16 * 1024,
  /** Limits per network address. Past a limit, tries are refused until `lockoutSeconds` pass. */
  limits: {
    /** Invite codes that match no game. */
    wrongCodes: { max: 10, windowSeconds: 10 * 60, lockoutSeconds: 10 * 60 },
    /** Games started. */
    gameStarts: { max: 10, windowSeconds: 60 * 60, lockoutSeconds: 30 * 60 },
  },
  /** Signing in to the admin page, and its sessions (design decision 35). */
  admin: {
    /** Wrong passwords from one address, within `wrongTriesWindowSeconds`, that lock it out. */
    wrongTriesAllowed: 5,
    /** How far back wrong passwords count, seconds. */
    wrongTriesWindowSeconds: 15 * 60,
    /**
     * How long a lockout lasts after the latest wrong password, seconds. Kept in memory: a restart
     * of the server lifts it.
     */
    lockoutSeconds: 15 * 60,
    /** How long a wrong password waits before it is answered, milliseconds. */
    wrongPasswordDelayMs: 1000,
    /** How long a sign-in lasts after it was last used, days. */
    sessionDays: 30,
    /** Random bytes in a session's token. */
    tokenBytes: 32,
    /** The cookie holding the session's token (the local server names its own: LOCAL_ADMIN_COOKIE). */
    cookieName: 'game001_admin',
  },
  history: {
    /** A finished game's history, with its names and addresses, is erased after this, days. */
    retentionDays: 7,
    /** How often the clean-up runs, hours. */
    cleanupIntervalHours: 24,
    /**
     * The time zone whose days the long-term counts are kept in (an IANA name). UTC matches the
     * day of the host's free daily limit.
     */
    countsTimeZone: 'UTC',
  },
};
