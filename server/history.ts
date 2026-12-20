import type {
  AdminDayCounts,
  AdminHistoryEvent,
  AdminHistoryGame,
  AdminHistoryRound,
} from '../shared/admin';
import { SHARED_RULES, type RoundResult } from '../shared/protocol';
import { SERVER_CONFIG } from './config';

/** Something that happened to a player in a game, kept in the history. */
export type HistoryEventKind = AdminHistoryEvent['kind'];

/** A player as the history keeps them. `browserId` is empty or missing if their page sent none. */
export interface HistoryPlayer {
  name: string;
  address: string;
  browserId?: string;
}

/** Longest browser identifier kept; a longer one is not a real one, and is dropped. */
const BROWSER_ID_MAX_LENGTH = 64;

/**
 * The history of games (design.md decision 10): games, what happened to players in them, and each
 * round's result. Kept in the registry's SQLite storage. A game is found by its code while it is
 * running (codes are unique among running games); once it has ended, its code may be used again.
 */
export class History {
  constructor(private readonly sql: SqlStorage) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS history_games (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        host_name TEXT NOT NULL,
        host_address TEXT NOT NULL,
        host_browser TEXT NOT NULL,
        peak_players INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS history_games_running ON history_games (code, ended_at);
      CREATE TABLE IF NOT EXISTS history_events (
        game_id INTEGER NOT NULL,
        kind TEXT NOT NULL,
        name TEXT NOT NULL,
        address TEXT NOT NULL,
        reason TEXT,
        at INTEGER NOT NULL,
        browser TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS history_events_by_game ON history_events (game_id);
      CREATE TABLE IF NOT EXISTS daily_counts (
        day TEXT PRIMARY KEY,
        games_started INTEGER NOT NULL DEFAULT 0,
        rounds_played INTEGER NOT NULL DEFAULT 0,
        players_joined INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS history_rounds (
        game_id INTEGER NOT NULL,
        number INTEGER NOT NULL,
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        outcome TEXT,
        seconds REAL,
        escaped INTEGER,
        players INTEGER,
        abandoned TEXT,
        caught TEXT,
        PRIMARY KEY (game_id, number)
      );
    `);
    // Storage made before the creature was in multiplayer has no column for who it caught.
    const roundColumns = sql
      .exec<{ name: string }>('PRAGMA table_info(history_rounds)')
      .toArray()
      .map((column) => column.name);
    if (!roundColumns.includes('caught')) {
      sql.exec('ALTER TABLE history_rounds ADD COLUMN caught TEXT');
    }
    // Storage made before events kept the browser's identifier has no column for it.
    const eventColumns = sql
      .exec<{ name: string }>('PRAGMA table_info(history_events)')
      .toArray()
      .map((column) => column.name);
    if (!eventColumns.includes('browser')) {
      sql.exec(`ALTER TABLE history_events ADD COLUMN browser TEXT NOT NULL DEFAULT ''`);
    }
  }

  /** A game has started, with its host. */
  gameStarted(code: string, host: Required<HistoryPlayer>): void {
    this.sql.exec(
      `INSERT INTO history_games
         (code, started_at, host_name, host_address, host_browser, peak_players)
       VALUES (?, ?, ?, ?, ?, 1)`,
      code,
      Date.now(),
      host.name,
      host.address,
      cleanBrowserId(host.browserId),
    );
    this.count('games_started');
  }

  /** Something happened to a player in running game `code`. */
  event(code: string, kind: HistoryEventKind, player: HistoryPlayer, reason?: string): void {
    const id = this.runningId(code);
    if (id === undefined) return;
    if (kind === 'accepted') this.count('players_joined');
    this.sql.exec(
      `INSERT INTO history_events (game_id, kind, name, address, reason, at, browser)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      kind,
      player.name,
      player.address,
      reason ?? null,
      Date.now(),
      cleanBrowserId(player.browserId ?? ''),
    );
  }

  /** Running game `code` now has `players` players: keep the most it has had. */
  playerCount(code: string, players: number): void {
    this.sql.exec(
      `UPDATE history_games SET peak_players = MAX(peak_players, ?)
       WHERE code = ? AND ended_at IS NULL`,
      players,
      code,
    );
  }

  /** The host of running game `code` started a round. One still open was cut short. */
  roundStarted(code: string): void {
    const id = this.runningId(code);
    if (id === undefined) return;
    const now = Date.now();
    this.closeOpenRounds(id, now);
    const number = this.sql
      .exec<{ n: number }>('SELECT COUNT(*) AS n FROM history_rounds WHERE game_id = ?', id)
      .one().n;
    this.sql.exec(
      'INSERT INTO history_rounds (game_id, number, started_at) VALUES (?, ?, ?)',
      id,
      number + 1,
      now,
    );
    this.count('rounds_played');
  }

  /** The host of running game `code` reported how its round ended. */
  roundEnded(code: string, result: RoundResult): void {
    const id = this.runningId(code);
    if (id === undefined) return;
    const open = this.sql
      .exec<{
        number: number;
      }>(
        'SELECT number FROM history_rounds WHERE game_id = ? AND outcome IS NULL ORDER BY number DESC LIMIT 1',
        id,
      )
      .toArray()[0];
    // Reported twice, or with no start heard: nothing open to close.
    if (!open) return;
    const abandoned = result.outcome === 'abandoned';
    const caught = result.outcome === 'caught' ? null : JSON.stringify(result.caught);
    this.sql.exec(
      `UPDATE history_rounds
       SET ended_at = ?, outcome = ?, seconds = ?, escaped = ?, players = ?, abandoned = ?,
           caught = ?
       WHERE game_id = ? AND number = ?`,
      Date.now(),
      result.outcome,
      result.seconds,
      abandoned ? result.escaped : null,
      abandoned ? result.of : null,
      abandoned ? JSON.stringify(result.abandoned) : null,
      caught,
      id,
      open.number,
    );
  }

  /** Game `code` has ended: note when, and a round still open was not finished. */
  gameEnded(code: string): void {
    const id = this.runningId(code);
    if (id === undefined) return;
    const now = Date.now();
    this.closeOpenRounds(id, now);
    this.sql.exec('UPDATE history_games SET ended_at = ? WHERE id = ?', now, id);
  }

  /** Every game in the history, newest first, with its events and rounds. */
  games(): AdminHistoryGame[] {
    const events = new Map<number, AdminHistoryEvent[]>();
    for (const row of this.sql
      .exec<{
        game_id: number;
        kind: HistoryEventKind;
        name: string;
        address: string;
        reason: string | null;
        at: number;
        browser: string;
      }>('SELECT game_id, kind, name, address, reason, at, browser FROM history_events ORDER BY at')
      .toArray()) {
      const event: AdminHistoryEvent = {
        kind: row.kind,
        name: row.name,
        address: row.address,
        at: row.at,
        ...(row.reason === null ? {} : { reason: row.reason }),
        ...(row.browser === '' ? {} : { browserId: row.browser }),
      };
      listIn(events, row.game_id).push(event);
    }
    const rounds = new Map<number, AdminHistoryRound[]>();
    for (const row of this.sql
      .exec<{
        game_id: number;
        number: number;
        started_at: number;
        ended_at: number | null;
        outcome: AdminHistoryRound['outcome'] | null;
        seconds: number | null;
        escaped: number | null;
        players: number | null;
        abandoned: string | null;
        caught: string | null;
      }>('SELECT * FROM history_rounds ORDER BY number')
      .toArray()) {
      listIn(rounds, row.game_id).push(roundFromRow(row));
    }
    return this.sql
      .exec<{
        id: number;
        code: string;
        started_at: number;
        ended_at: number | null;
        host_name: string;
        host_address: string;
        host_browser: string;
        peak_players: number;
      }>('SELECT * FROM history_games ORDER BY started_at DESC')
      .toArray()
      .map((row) => ({
        code: row.code,
        startedAt: row.started_at,
        ...(row.ended_at === null ? {} : { endedAt: row.ended_at }),
        host: { name: row.host_name, address: row.host_address, browserId: row.host_browser },
        peakPlayers: row.peak_players,
        events: events.get(row.id) ?? [],
        rounds: rounds.get(row.id) ?? [],
      }));
  }

  /** The long-term counts, newest day first. */
  days(): AdminDayCounts[] {
    return this.sql
      .exec<{
        day: string;
        games_started: number;
        rounds_played: number;
        players_joined: number;
      }>('SELECT * FROM daily_counts ORDER BY day DESC')
      .toArray()
      .map((row) => ({
        day: row.day,
        gamesStarted: row.games_started,
        roundsPlayed: row.rounds_played,
        playersJoined: row.players_joined,
      }));
  }

  /**
   * Erase games that ended before `cutoff` (milliseconds since 1970), with their events and
   * rounds. The long-term counts were added to as things happened, so they keep them.
   */
  eraseEndedBefore(cutoff: number): void {
    const old = 'SELECT id FROM history_games WHERE ended_at IS NOT NULL AND ended_at < ?';
    this.sql.exec(`DELETE FROM history_events WHERE game_id IN (${old})`, cutoff);
    this.sql.exec(`DELETE FROM history_rounds WHERE game_id IN (${old})`, cutoff);
    this.sql.exec('DELETE FROM history_games WHERE ended_at IS NOT NULL AND ended_at < ?', cutoff);
  }

  /** Add one to today's count in `column`. */
  private count(column: 'games_started' | 'rounds_played' | 'players_joined'): void {
    this.sql.exec(
      `INSERT INTO daily_counts (day, ${column}) VALUES (?, 1)
       ON CONFLICT (day) DO UPDATE SET ${column} = ${column} + 1`,
      today(),
    );
  }

  private runningId(code: string): number | undefined {
    return this.sql
      .exec<{
        id: number;
      }>(
        'SELECT id FROM history_games WHERE code = ? AND ended_at IS NULL ORDER BY id DESC LIMIT 1',
        code,
      )
      .toArray()[0]?.id;
  }

  /** Rounds of game `id` with no result yet were cut short: not finished. */
  private closeOpenRounds(id: number, now: number): void {
    this.sql.exec(
      `UPDATE history_rounds SET ended_at = ?, outcome = 'not-finished'
       WHERE game_id = ? AND outcome IS NULL`,
      now,
      id,
    );
  }
}

/** A browser identifier fit to keep: a longer one than any real one is dropped. */
function cleanBrowserId(browserId: string): string {
  return browserId.length <= BROWSER_ID_MAX_LENGTH ? browserId : '';
}

/** Today's date as YYYY-MM-DD, in the counting time zone (SERVER_CONFIG.history). */
function today(): string {
  // The en-CA form of a date is YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SERVER_CONFIG.history.countsTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function listIn<T>(map: Map<number, T[]>, key: number): T[] {
  let list = map.get(key);
  if (!list) map.set(key, (list = []));
  return list;
}

function roundFromRow(row: {
  number: number;
  started_at: number;
  ended_at: number | null;
  outcome: AdminHistoryRound['outcome'] | null;
  seconds: number | null;
  escaped: number | null;
  players: number | null;
  abandoned: string | null;
  /** Missing in a row read before the column was added. */
  caught?: string | null;
}): AdminHistoryRound {
  const base = { number: row.number, startedAt: row.started_at };
  if (row.outcome === null || row.ended_at === null) return { ...base, outcome: 'playing' };
  const ended = { ...base, endedAt: row.ended_at };
  const seconds = row.seconds ?? 0;
  if (row.outcome === 'not-finished') return { ...ended, outcome: 'not-finished' };
  if (row.outcome === 'caught') return { ...ended, outcome: 'caught', seconds };
  const caught = JSON.parse(row.caught ?? '[]') as string[];
  if (row.outcome === 'won') return { ...ended, outcome: 'won', seconds, caught };
  return {
    ...ended,
    outcome: 'abandoned',
    seconds,
    escaped: row.escaped ?? 0,
    players: row.players ?? 0,
    abandoned: JSON.parse(row.abandoned ?? '[]') as string[],
    caught,
  };
}

/**
 * A round result from a host, checked before it is kept: the host's browser is trusted for its
 * own game's result, but not to send anything at all into the history.
 */
export function cleanRoundResult(value: unknown): RoundResult | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const r = value as Record<string, unknown>;
  const seconds = r.seconds;
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return undefined;
  if (r.outcome === 'caught') return { outcome: 'caught', seconds };
  const most = SERVER_CONFIG.maxPlayers;
  // A page from before the creature was in multiplayer sends no caught players.
  const caught = r.caught === undefined ? [] : cleanNames(r.caught, most);
  if (!caught) return undefined;
  if (r.outcome === 'won') return { outcome: 'won', seconds, caught };
  if (r.outcome !== 'abandoned') return undefined;
  const { escaped, of } = r;
  if (!isCount(escaped, most) || !isCount(of, most) || escaped > of) return undefined;
  const abandoned = cleanNames(r.abandoned, most);
  if (!abandoned) return undefined;
  return { outcome: 'abandoned', seconds, escaped, of, abandoned, caught };
}

/** A list of at most `most` player names, or undefined if it is anything else. */
function cleanNames(value: unknown, most: number): string[] | undefined {
  if (!Array.isArray(value) || value.length > most) return undefined;
  const names = value.filter(
    (name): name is string =>
      typeof name === 'string' && [...name].length <= SHARED_RULES.nameMaxLength,
  );
  return names.length === value.length ? names : undefined;
}

function isCount(value: unknown, most: number): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most;
}
