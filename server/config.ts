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
    /** Wrong admin passwords. */
    adminPasswords: { max: 5, windowSeconds: 15 * 60, lockoutSeconds: 60 * 60 },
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
