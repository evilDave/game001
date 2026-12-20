import type { PlayerId } from '../../shared/protocol';
import type { LevelTime } from '../levelTimes';

/** How a multiplayer round ended (add-creature-to-multiplayer design.md decision 13). */
export type Ending =
  /**
   * Won: the last level is over, `seconds` into the round, and someone got out of it; each
   * level's time. On the last level, `escaped` got out, the creature caught `caught`, and
   * `abandoned` were left inside without a key (each left out in a round saved before it was
   * kept).
   */
  | {
      outcome: 'won';
      seconds: number;
      levelTimes: LevelTime[];
      escaped?: PlayerId[];
      caught?: PlayerId[];
      abandoned?: PlayerId[];
    }
  /** Lost: the creature caught everyone still inside a level, and nobody got out of it. */
  | { outcome: 'caught'; seconds: number };

/**
 * Something the host decided in a round, sent to every player. Each browser applies them in the
 * order they come, so every browser keeps the same RoundState.
 */
export type RoundEvent =
  /** Player `by` found the key; the crack opened on wall face `wall`. */
  | { type: 'key-found'; by: PlayerId; wall: number }
  /** Key holder `from` touched player `to`, who now holds a copy. */
  | { type: 'key-copied'; from: PlayerId; to: PlayerId }
  /**
   * The last key holder inside, `from`, left the game, or (`why` 'caught') the creature caught
   * them; player `to` was given a key instead.
   */
  | { type: 'key-passed'; from: PlayerId; to: PlayerId; why?: 'left' | 'caught' }
  /** Player `who` went through the crack. */
  | { type: 'escaped'; who: PlayerId }
  /** The creature caught player `who`: they are out of this level (design decision 8). */
  | { type: 'caught'; who: PlayerId }
  /**
   * A level that is not the last is won, `seconds` into the round: someone got out, and nobody is
   * left inside with a key. The game moves on to the next level together, those caught or left
   * behind included (design decision 43; add-creature-to-multiplayer design.md decision 13).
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
  /** Whether this level is won, and the game is moving on to the next. */
  levelOver?: boolean;
  /** The wall face the crack is on, once the key has been found. */
  exitWall?: number;
  holders: PlayerId[];
  escaped: PlayerId[];
  /** Who the creature caught on this level (none if left out). */
  caught?: PlayerId[];
  /** Whether the round has the creature, on the levels that have it (false if left out). */
  creature?: boolean;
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
  /** Who the creature caught on this level: out of it, but not escaped. */
  readonly caught = new Set<PlayerId>();
  /** Whether the round has the creature, on the levels that have it (the host's choice). */
  creature = false;
  ending: Ending | undefined;
  /** The level being played (its number in LEVELS). */
  level = 0;
  /** How long each level already finished took, in order. */
  levelTimes: LevelTime[] = [];
  /** Whether this level is won, and the game is moving on to the next. */
  levelOver = false;

  /** Start afresh (a new round), or from `snapshot` (joining a round under way, or a level). */
  reset(snapshot?: RoundSnapshot): void {
    this.level = snapshot?.level ?? 0;
    this.levelTimes = [...(snapshot?.levelTimes ?? [])];
    this.levelOver = snapshot?.levelOver ?? false;
    this.exitWall = snapshot?.exitWall;
    this.creature = snapshot?.creature ?? false;
    this.holders.clear();
    this.escaped.clear();
    this.caught.clear();
    for (const id of snapshot?.holders ?? []) this.holders.add(id);
    for (const id of snapshot?.escaped ?? []) this.escaped.add(id);
    for (const id of snapshot?.caught ?? []) this.caught.add(id);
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
      caught: [...this.caught],
      creature: this.creature,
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
      case 'caught':
        this.caught.add(event.who);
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

  /**
   * The state the next level starts from: nobody with a key, everyone inside (the caught
   * included), the round still with or without the creature.
   */
  nextLevel(): RoundSnapshot {
    return {
      level: this.level + 1,
      levelTimes: [...this.levelTimes],
      holders: [],
      escaped: [],
      caught: [],
      creature: this.creature,
    };
  }

  /** Player `id` left the game. */
  forget(id: PlayerId): void {
    this.holders.delete(id);
    this.escaped.delete(id);
    this.caught.delete(id);
  }

  /**
   * How this level went for `players` (everyone in the game): who got out, who the creature
   * caught, and who is still inside (left behind, once the level is over).
   */
  outcomes(players: Iterable<PlayerId>): {
    escaped: PlayerId[];
    caught: PlayerId[];
    inside: PlayerId[];
  } {
    const all = [...players];
    return {
      escaped: all.filter((id) => this.escaped.has(id)),
      caught: all.filter((id) => this.caught.has(id)),
      inside: all.filter((id) => !this.isOut(id)),
    };
  }

  /** Whether player `id` is out of this level: through the crack, or caught. */
  isOut(id: PlayerId): boolean {
    return this.escaped.has(id) || this.caught.has(id);
  }

  get keyFound(): boolean {
    return this.exitWall !== undefined;
  }

  /** Whether nothing more can happen on this level: the round is over, or the game moves on. */
  get over(): boolean {
    return this.ending !== undefined || this.levelOver;
  }
}
