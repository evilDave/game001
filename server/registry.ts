import { DurableObject } from 'cloudflare:workers';
import type { AdminBlocked, AdminDayCounts, AdminGame, AdminHistoryGame } from '../shared/admin';
import type { PlayerId, Refusal, RoundResult } from '../shared/protocol';
import { AdminLockout, hashToken, newToken, samePassword } from './adminSessions';
import { newCode } from './codes';
import { SERVER_CONFIG } from './config';
import type { Env } from './env';
import { History, type HistoryEventKind, type HistoryPlayer } from './history';

/** A limit on how often one address may do something (see SERVER_CONFIG.limits). */
type LimitKind = keyof typeof SERVER_CONFIG.limits;

/** The answer to a request to start or join: allowed, or refused with the reason. */
export type Admission = { ok: true; code: string } | { ok: false; refused: Refusal };

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function cleanupIntervalMs(): number {
  return SERVER_CONFIG.history.cleanupIntervalHours * MS_PER_HOUR;
}

/** The settings table's key for the admin's "new games" switch, and its two values. */
const NEW_GAMES_KEY = 'newGames';
const SWITCH_ON = 'on';
const SWITCH_OFF = 'off';

/**
 * The answer to signing in to the admin page: a new session's token, a wrong password, not checked
 * because of too many wrong tries, or no admin password on this server at all.
 */
export type AdminSignIn =
  | { kind: 'signed-in'; token: string }
  | { kind: 'wrong' }
  | { kind: 'locked-out' }
  | { kind: 'not-set-up' };

/**
 * The one object for the whole server. It holds the list of running games, the limits per
 * address, the admin's sessions, the block list, the "new games" switch and the history
 * (server/history.ts), in its own SQLite storage. Wrong admin passwords are counted in memory
 * (server/adminSessions.ts), so a restart forgets them.
 */
export class Registry extends DurableObject<Env> {
  private readonly sql: SqlStorage;
  private readonly history: History;
  private readonly adminLockout = new AdminLockout(() => Date.now());

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS running_games (
        code TEXT PRIMARY KEY,
        started_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS attempts (
        address TEXT NOT NULL,
        kind TEXT NOT NULL,
        at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS attempts_by_address ON attempts (address, kind, at);
      CREATE TABLE IF NOT EXISTS blocked (
        address TEXT PRIMARY KEY,
        blocked_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS lockouts (
        address TEXT NOT NULL,
        kind TEXT NOT NULL,
        until INTEGER NOT NULL,
        PRIMARY KEY (address, kind)
      );
      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash TEXT PRIMARY KEY,
        expires_at INTEGER NOT NULL
      );
    `);
    this.history = new History(this.sql);
    // The first time, set off the daily clean-up; after that, each run sets the next. One set
    // further off than the interval now allows (the interval was shortened) is brought forward.
    void ctx.blockConcurrencyWhile(async () => {
      const next = await ctx.storage.getAlarm();
      if (next === null || next > Date.now() + cleanupIntervalMs()) await this.scheduleCleanup();
    });
  }

  /**
   * The daily clean-up: close off games that ended without saying so, erase games that ended
   * longer ago than the history is kept, forget wrong tries and lockouts that have run out (they
   * hold addresses), and admin sessions that have ended. The block list and the long-term counts
   * are kept.
   */
  async alarm(): Promise<void> {
    await this.forgetDeadGames();
    const now = Date.now();
    this.history.eraseEndedBefore(now - SERVER_CONFIG.history.retentionDays * MS_PER_DAY);
    const longestWindow = Math.max(
      ...Object.values(SERVER_CONFIG.limits).map((limit) => limit.windowSeconds),
    );
    this.sql.exec('DELETE FROM attempts WHERE at < ?', now - longestWindow * 1000);
    this.sql.exec('DELETE FROM lockouts WHERE until < ?', now);
    this.sql.exec('DELETE FROM admin_sessions WHERE expires_at <= ?', now);
    await this.scheduleCleanup();
  }

  private async scheduleCleanup(): Promise<void> {
    await this.ctx.storage.setAlarm(Date.now() + cleanupIntervalMs());
  }

  /**
   * A player at `address` wants to start a game: give it a new code, or say why not. `host` is
   * their name and their browser's identifier, for the history.
   */
  async startGame(address: string, host: { name: string; browserId: string }): Promise<Admission> {
    if (this.isBlocked(address)) return { ok: false, refused: 'blocked' };
    if (!this.newGamesOn()) return { ok: false, refused: 'new-games-off' };
    if (this.lockedOut(address, 'gameStarts')) return { ok: false, refused: 'too-many-tries' };
    if (this.runningCount() >= SERVER_CONFIG.maxRunningGames) {
      await this.forgetDeadGames();
      if (this.runningCount() >= SERVER_CONFIG.maxRunningGames) {
        return { ok: false, refused: 'busy' };
      }
    }
    this.recordAttempt(address, 'gameStarts');
    let code: string;
    do code = newCode();
    while (this.isRunning(code));
    this.sql.exec('INSERT INTO running_games (code, started_at) VALUES (?, ?)', code, Date.now());
    this.history.gameStarted(code, { ...host, address });
    return { ok: true, code };
  }

  /** A player at `address` typed `code` to join a game: is it a running game? */
  findGame(address: string, code: string): Admission {
    if (this.isBlocked(address)) return { ok: false, refused: 'blocked' };
    if (this.lockedOut(address, 'wrongCodes')) return { ok: false, refused: 'too-many-tries' };
    if (this.isRunning(code)) return { ok: true, code };
    this.recordAttempt(address, 'wrongCodes');
    return { ok: false, refused: 'not-found' };
  }

  /**
   * A player at `address` tried to come back to a place that is not held: counted as a wrong
   * code, so places' secrets cannot be guessed.
   */
  wrongCode(address: string): void {
    this.recordAttempt(address, 'wrongCodes');
  }

  /** A game has ended: its code is free again. */
  gameEnded(code: string): void {
    this.sql.exec('DELETE FROM running_games WHERE code = ?', code);
    this.history.gameEnded(code);
  }

  /** For the history: something happened to a player in running game `code`. */
  playerEvent(code: string, kind: HistoryEventKind, player: HistoryPlayer, reason?: string): void {
    this.history.event(code, kind, player, reason);
  }

  /** For the history: running game `code` now has `players` players. */
  playerCount(code: string, players: number): void {
    this.history.playerCount(code, players);
  }

  /** For the history: the host of game `code` started a round. */
  roundStarted(code: string): void {
    this.history.roundStarted(code);
  }

  /** For the history: the host of game `code` reported how its round ended. */
  roundEnded(code: string, result: RoundResult): void {
    this.history.roundEnded(code, result);
  }

  /** The history of games, for the admin page. */
  historyGames(): AdminHistoryGame[] {
    return this.history.games();
  }

  /** The long-term counts per day, for the admin page. */
  historyDays(): AdminDayCounts[] {
    return this.history.days();
  }

  /**
   * Sign in to the admin page from `address`: a new session, kept by its token's hash, if the
   * password is right. Wrong ones count towards the address's lockout; once it is locked out, no
   * password is checked until the lockout ends. With no admin password on the server, nobody can
   * sign in, and the try does not count.
   */
  async adminSignIn(address: string, password: string | undefined): Promise<AdminSignIn> {
    const right = this.env.ADMIN_PASSWORD;
    if (!right) return { kind: 'not-set-up' };
    if (this.adminLockout.locked(address)) return { kind: 'locked-out' };
    if (password === undefined || !(await samePassword(password, right))) {
      this.adminLockout.wrong(address);
      return { kind: 'wrong' };
    }
    const token = newToken();
    this.keepSession(await hashToken(token));
    return { kind: 'signed-in', token };
  }

  /** Whether `token` is a live admin session. Using it keeps it for another session's time. */
  async adminSession(token: string | undefined): Promise<boolean> {
    if (!token) return false;
    const hash = await hashToken(token);
    const row = this.sql
      .exec<{
        expires_at: number;
      }>('SELECT expires_at FROM admin_sessions WHERE token_hash = ?', hash)
      .toArray()[0];
    if (!row) return false;
    if (row.expires_at <= Date.now()) {
      this.sql.exec('DELETE FROM admin_sessions WHERE token_hash = ?', hash);
      return false;
    }
    this.keepSession(hash);
    return true;
  }

  /** End an admin session, so its token no longer works anywhere. */
  async adminSignOut(token: string | undefined): Promise<void> {
    if (token)
      this.sql.exec('DELETE FROM admin_sessions WHERE token_hash = ?', await hashToken(token));
  }

  private keepSession(hash: string): void {
    const expires = Date.now() + SERVER_CONFIG.admin.sessionDays * MS_PER_DAY;
    this.sql.exec(
      'INSERT OR REPLACE INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)',
      hash,
      expires,
    );
  }

  /** The running games, with who is in each, for the admin page. */
  async runningGames(): Promise<AdminGame[]> {
    const rows = this.sql
      .exec<{
        code: string;
        started_at: number;
      }>('SELECT code, started_at FROM running_games ORDER BY started_at')
      .toArray();
    const games = await Promise.all(
      rows.map(async (row): Promise<AdminGame | undefined> => {
        const view = await this.env.GAMES.getByName(row.code).adminView();
        if (!view) {
          // Ended without saying so (see forgetDeadGames).
          this.gameEnded(row.code);
          return undefined;
        }
        return { code: row.code, startedAt: row.started_at, ...view };
      }),
    );
    return games.filter((game) => game !== undefined);
  }

  /** The admin stops game `code`. Returns false if no such game is running. */
  async stopGame(code: string): Promise<boolean> {
    if (!this.isRunning(code)) return false;
    return this.env.GAMES.getByName(code).adminStop();
  }

  /** The admin removes player `id` from game `code`. Returns false if there is no such player. */
  async removePlayer(code: string, id: PlayerId): Promise<boolean> {
    if (!this.isRunning(code)) return false;
    return this.env.GAMES.getByName(code).adminRemove(id);
  }

  /**
   * The admin blocks `address`: it can no longer start or join a game, and every player
   * connected from it is removed. Kept until the admin unblocks it.
   */
  async block(address: string): Promise<void> {
    this.sql.exec(
      'INSERT OR IGNORE INTO blocked (address, blocked_at) VALUES (?, ?)',
      address,
      Date.now(),
    );
    const codes = this.sql
      .exec<{ code: string }>('SELECT code FROM running_games')
      .toArray()
      .map((row) => row.code);
    await Promise.all(codes.map((code) => this.env.GAMES.getByName(code).adminBlocked(address)));
  }

  /** The admin unblocks `address`. Returns false if it was not blocked. */
  unblock(address: string): boolean {
    return this.sql.exec('DELETE FROM blocked WHERE address = ?', address).rowsWritten > 0;
  }

  /** The block list, oldest first, for the admin page. */
  blockedAddresses(): AdminBlocked[] {
    return this.sql
      .exec<{
        address: string;
        blocked_at: number;
      }>('SELECT address, blocked_at FROM blocked ORDER BY blocked_at')
      .toArray()
      .map((row) => ({ address: row.address, blockedAt: row.blocked_at }));
  }

  /** Whether new games may be started (the admin's switch; on unless switched off). */
  newGamesOn(): boolean {
    const row = this.sql
      .exec<{ value: string }>('SELECT value FROM settings WHERE key = ?', NEW_GAMES_KEY)
      .toArray()[0];
    return row?.value !== SWITCH_OFF;
  }

  /** The admin switches the starting of new games on or off. Running games carry on either way. */
  setNewGames(on: boolean): void {
    this.sql.exec(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
      NEW_GAMES_KEY,
      on ? SWITCH_ON : SWITCH_OFF,
    );
  }

  private isBlocked(address: string): boolean {
    return this.sql.exec('SELECT 1 FROM blocked WHERE address = ?', address).toArray().length > 0;
  }

  private isRunning(code: string): boolean {
    return this.sql.exec('SELECT 1 FROM running_games WHERE code = ?', code).toArray().length > 0;
  }

  private runningCount(): number {
    return this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM running_games').one().n;
  }

  /**
   * Drop games whose object no longer has a host (connected, or with their place held), in case
   * one ended without saying so (when the server is updated, for example).
   */
  private async forgetDeadGames(): Promise<void> {
    const codes = this.sql
      .exec<{ code: string }>('SELECT code FROM running_games')
      .toArray()
      .map((row) => row.code);
    await Promise.all(
      codes.map(async (code) => {
        if (!(await this.env.GAMES.getByName(code).isRunning())) this.gameEnded(code);
      }),
    );
  }

  private lockedOut(address: string, kind: LimitKind): boolean {
    const row = this.sql
      .exec<{
        until: number;
      }>('SELECT until FROM lockouts WHERE address = ? AND kind = ?', address, kind)
      .toArray()[0];
    if (!row) return false;
    if (row.until > Date.now()) return true;
    this.sql.exec('DELETE FROM lockouts WHERE address = ? AND kind = ?', address, kind);
    return false;
  }

  /** Count one try; once there are too many within the limit's time, lock the address out. */
  private recordAttempt(address: string, kind: LimitKind): void {
    const { max, windowSeconds, lockoutSeconds } = SERVER_CONFIG.limits[kind];
    const now = Date.now();
    const since = now - windowSeconds * 1000;
    this.sql.exec(
      'DELETE FROM attempts WHERE address = ? AND kind = ? AND at <= ?',
      address,
      kind,
      since,
    );
    this.sql.exec('INSERT INTO attempts (address, kind, at) VALUES (?, ?, ?)', address, kind, now);
    const count = this.sql
      .exec<{
        n: number;
      }>('SELECT COUNT(*) AS n FROM attempts WHERE address = ? AND kind = ?', address, kind)
      .one().n;
    if (count >= max) {
      this.sql.exec(
        'INSERT OR REPLACE INTO lockouts (address, kind, until) VALUES (?, ?, ?)',
        address,
        kind,
        now + lockoutSeconds * 1000,
      );
      this.forgetAttempts(address, kind);
    }
  }

  private forgetAttempts(address: string, kind: LimitKind): void {
    this.sql.exec('DELETE FROM attempts WHERE address = ? AND kind = ?', address, kind);
  }
}
