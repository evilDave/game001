import type { PlayerId } from '../../shared/protocol';
import type { LevelTime } from '../levelTimes';

/** How a multiplayer round ended. */
export type Ending =
  /** Everyone in the game got out of the last level, `seconds` into the round; each level's time. */
  | { outcome: 'won'; seconds: number; levelTimes: LevelTime[] }
  /**
   * The last key holder inside went through the crack, leaving `abandoned` inside without a key;
   * `escaped` got out.
   */
  | { outcome: 'abandoned'; seconds: number; escaped: PlayerId[]; abandoned: PlayerId[] };

/**
 * Something the host decided in a round, sent to every player. Each browser applies them in the
 * order they come, so every browser keeps the same RoundState.
 */
export type RoundEvent =
  /** Player `by` found the key; the crack opened on wall face `wall`. */
  | { type: 'key-found'; by: PlayerId; wall: number }
  /** Key holder `from` touched player `to`, who now holds a copy. */
  | { type: 'key-copied'; from: PlayerId; to: PlayerId }
  /** The last key holder inside, `from`, left the game; player `to` was given a key instead. */
  | { type: 'key-passed'; from: PlayerId; to: PlayerId }
  /** Player `who` went through the crack. */
  | { type: 'escaped'; who: PlayerId }
  /**
   * Everyone is out of a level that is not the last, `seconds` into the round: the game moves on
   * to the next level together (design decision 43).
   */
  | { type: 'level-over'; seconds: number }
  /** The round is over. */
  | { type: 'round-over'; ending: Ending };

/** A round's state as one message, for a player joining it. */
export interface RoundSnapshot {
  /** The level being played (its number in LEVELS). */
  level: number;
  /** How long each level already finished took, in order. */
  levelTimes: LevelTime[];
  /** Whether everyone is out of this level, and the game is moving on to the next. */
  levelOver?: boolean;
  /** The wall face the crack is on, once the key has been found. */
  exitWall?: number;
  holders: PlayerId[];
  escaped: PlayerId[];
  ending?: Ending;
}

/**
 * What every player knows of a multiplayer round's shared facts: where the crack is, who holds a
 * key, who has got out, and how it ended. Changed only by the host's events. No rendering here.
 */
export class RoundState {
  /** The wall face the crack is on, once the key has been found. */
  exitWall: number | undefined;
  /** Everyone who holds a key, inside or out. */
  readonly holders = new Set<PlayerId>();
  readonly escaped = new Set<PlayerId>();
  ending: Ending | undefined;
  /** The level being played (its number in LEVELS). */
  level = 0;
  /** How long each level already finished took, in order. */
  levelTimes: LevelTime[] = [];
  /** Whether everyone is out of this level, and the game is moving on to the next. */
  levelOver = false;

  /** Start afresh (a new round), or from `snapshot` (joining a round under way, or a level). */
  reset(snapshot?: RoundSnapshot): void {
    this.level = snapshot?.level ?? 0;
    this.levelTimes = [...(snapshot?.levelTimes ?? [])];
    this.levelOver = snapshot?.levelOver ?? false;
    this.exitWall = snapshot?.exitWall;
    this.holders.clear();
    this.escaped.clear();
    for (const id of snapshot?.holders ?? []) this.holders.add(id);
    for (const id of snapshot?.escaped ?? []) this.escaped.add(id);
    this.ending = snapshot?.ending;
  }

  snapshot(): RoundSnapshot {
    return {
      level: this.level,
      levelTimes: [...this.levelTimes],
      ...(this.levelOver ? { levelOver: true } : {}),
      exitWall: this.exitWall,
      holders: [...this.holders],
      escaped: [...this.escaped],
      ending: this.ending,
    };
  }

  apply(event: RoundEvent): void {
    switch (event.type) {
      case 'key-found':
        this.exitWall = event.wall;
        this.holders.add(event.by);
        break;
      case 'key-copied':
      case 'key-passed':
        this.holders.add(event.to);
        break;
      case 'escaped':
        this.escaped.add(event.who);
        break;
      case 'level-over':
        this.levelOver = true;
        this.levelTimes.push({ level: this.level, seconds: event.seconds - this.finishedSeconds });
        break;
      case 'round-over':
        this.ending = event.ending;
        break;
    }
  }

  /** How long the levels already finished took altogether, seconds. */
  get finishedSeconds(): number {
    return this.levelTimes.reduce((sum, time) => sum + time.seconds, 0);
  }

  /** Every level's time if the round ended now, `seconds` in: those finished, and this one. */
  timesEndingAt(seconds: number): LevelTime[] {
    return [...this.levelTimes, { level: this.level, seconds: seconds - this.finishedSeconds }];
  }

  /** The state the next level starts from: nobody with a key, everyone inside. */
  nextLevel(): RoundSnapshot {
    return { level: this.level + 1, levelTimes: [...this.levelTimes], holders: [], escaped: [] };
  }

  /** Player `id` left the game. */
  forget(id: PlayerId): void {
    this.holders.delete(id);
    this.escaped.delete(id);
  }

  get keyFound(): boolean {
    return this.exitWall !== undefined;
  }

  /** Whether nothing more can happen on this level: the round is over, or the game moves on. */
  get over(): boolean {
    return this.ending !== undefined || this.levelOver;
  }
}
