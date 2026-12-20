import type { PlayerId } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import { isLastLevel, levelConfig } from '../level/levels';
import { RoundState, type Ending, type RoundEvent, type RoundSnapshot } from './roundState';

/** A point on the floor, metres. */
interface FloorPoint {
  x: number;
  z: number;
}

/**
 * The host's rules for a multiplayer round's key, exit and endings (plan decision 5): who finds
 * the key, who gets a copy by touch, who may leave through the crack, how the round ends, and
 * passing a key on when the last holder inside leaves the game. It only decides: each call
 * returns the events that follow, already applied to its own state, for the host to send to
 * everyone. No rendering or networking here, so it could move to the server later.
 */
export class Referee {
  readonly state = new RoundState();
  /** Everyone in the game, inside the round or out of it. */
  private readonly players = new Set<PlayerId>();
  /**
   * Players whose connection dropped and whose place is held. They are still in the round, as
   * they stand (inside or out), but keys are not copied to or from them by touch.
   */
  private readonly away = new Set<PlayerId>();

  /** `pickIndex(n)` picks a whole number from 0 to n - 1 (at random, unless testing). */
  constructor(
    private readonly pickIndex: (count: number) => number = (count) =>
      Math.floor(Math.random() * count),
  ) {}

  /** A new round, with `players` all inside and nobody holding a key. */
  newRound(players: Iterable<PlayerId>): void {
    this.restore(players);
  }

  /**
   * Carry on a round already under way, with `players` in the game and its state as `snapshot`
   * describes (a host back after a reload). Without a snapshot, a new round.
   */
  restore(players: Iterable<PlayerId>, snapshot?: RoundSnapshot): void {
    this.state.reset(snapshot);
    this.players.clear();
    for (const id of players) this.players.add(id);
  }

  /** Player `id` is away (their place is held), or back. */
  setAway(id: PlayerId, away: boolean): void {
    if (away) this.away.add(id);
    else this.away.delete(id);
  }

  /** Player `id` came into the game: inside, without a key (or waiting, if the round is over). */
  joined(id: PlayerId): void {
    this.players.add(id);
  }

  /** Player `by` looked closer at the key's object; the crack can go on any of `wallCount` walls. */
  takeKey(by: PlayerId, wallCount: number): RoundEvent[] {
    if (this.state.over || this.state.keyFound || !this.isInside(by) || wallCount === 0) return [];
    return this.decided([{ type: 'key-found', by, wall: this.pickIndex(wallCount) }]);
  }

  /**
   * Where the players inside stand now (those not given are left out): every key holder close
   * enough to a player without one, with nothing between them (`clearLine`), gives them a copy.
   */
  touches(
    positions: ReadonlyMap<PlayerId, FloorPoint>,
    clearLine: (a: FloorPoint, b: FloorPoint) => boolean,
  ): RoundEvent[] {
    if (this.state.over || !this.state.keyFound) return [];
    const { touchDistanceMetres } = MULTIPLAYER_CONFIG.key;
    const events: RoundEvent[] = [];
    for (const [from, a] of positions) {
      if (!this.holdsKeyInside(from) || this.away.has(from)) continue;
      for (const [to, b] of positions) {
        if (!this.isInside(to) || this.state.holders.has(to) || this.away.has(to)) continue;
        if (Math.hypot(a.x - b.x, a.z - b.z) >= touchDistanceMetres || !clearLine(a, b)) continue;
        events.push(...this.decided([{ type: 'key-copied', from, to }]));
      }
    }
    return events;
  }

  /**
   * Player `who` walked into the crack, `seconds` into the round. Only a key holder gets out. If
   * nobody is left inside with a key, the level is won (see won).
   */
  escape(who: PlayerId, seconds: number): RoundEvent[] {
    if (this.state.over || !this.holdsKeyInside(who)) return [];
    const events = this.decided([{ type: 'escaped', who }]);
    if (!this.inside().some((id) => this.state.holders.has(id))) events.push(...this.won(seconds));
    return events;
  }

  /**
   * Player `id` left the game (not through the crack), `seconds` into the round: they count as
   * neither out nor left behind. See afterGoing for what follows.
   */
  left(id: PlayerId, seconds: number): RoundEvent[] {
    if (!this.players.has(id)) return [];
    const wasHolderInside = this.holdsKeyInside(id);
    this.players.delete(id);
    this.away.delete(id);
    this.state.forget(id);
    if (this.state.over || this.players.size === 0) return [];
    return this.afterGoing(id, wasHolderInside, 'left', seconds);
  }

  /**
   * The creature caught player `who`, `seconds` into the round (as their own browser saw it):
   * they are out of this level. See afterGoing for what follows.
   */
  caught(who: PlayerId, seconds: number): RoundEvent[] {
    // A report from a level with no creature (one sent just before a new round began) counts for
    // nothing.
    if (!this.state.creature || !levelConfig(this.state.level).creature) return [];
    if (this.state.over || !this.isInside(who)) return [];
    const wasHolderInside = this.holdsKeyInside(who);
    const events = this.decided([{ type: 'caught', who }]);
    return [...events, ...this.afterGoing(who, wasHolderInside, 'caught', seconds)];
  }

  /**
   * Player `id` has gone from inside the level (`why`), `seconds` into the round. If nobody is
   * left inside, or someone got out and nobody inside holds a key, the level is over (see allOut
   * and won). If they held the last key inside and nobody has got out yet, a key passes on.
   */
  private afterGoing(
    id: PlayerId,
    wasHolderInside: boolean,
    why: 'left' | 'caught',
    seconds: number,
  ): RoundEvent[] {
    const inside = this.inside();
    if (inside.length === 0) return this.allOut(seconds);
    if (inside.some((other) => this.state.holders.has(other))) return [];
    if (this.anyEscaped()) return this.won(seconds);
    if (!wasHolderInside) return [];
    const to = inside[this.pickIndex(inside.length)];
    return this.decided([
      { type: 'key-passed', from: id, to, ...(why === 'caught' ? { why } : {}) },
    ]);
  }

  /** Whether anyone in the game got out of this level. */
  private anyEscaped(): boolean {
    return [...this.players].some((id) => this.state.escaped.has(id));
  }

  /**
   * Nobody in the game is left inside this level, `seconds` into the round. If someone got out,
   * the level is won (see won); if not, the creature caught them all and the round is lost.
   */
  private allOut(seconds: number): RoundEvent[] {
    return this.anyEscaped() ? this.won(seconds) : this.ended({ outcome: 'caught', seconds });
  }

  /**
   * Someone got out of this level and nobody is left inside with a key, `seconds` into the round:
   * the level is won, whoever was caught or left behind (add-creature-to-multiplayer design.md
   * decision 13). On the last level the round is won, with each level's time and how the last
   * level went; on an earlier one the game moves on.
   */
  private won(seconds: number): RoundEvent[] {
    if (!isLastLevel(this.state.level)) return this.decided([{ type: 'level-over', seconds }]);
    const { escaped, caught, inside } = this.state.outcomes(this.players);
    return this.ended({
      outcome: 'won',
      seconds,
      levelTimes: this.state.timesEndingAt(seconds),
      escaped,
      caught,
      abandoned: inside,
    });
  }

  private ended(ending: Ending): RoundEvent[] {
    return this.decided([{ type: 'round-over', ending }]);
  }

  /** Apply `events` to the state, and return them. */
  private decided(events: RoundEvent[]): RoundEvent[] {
    for (const event of events) this.state.apply(event);
    return events;
  }

  private isInside(id: PlayerId): boolean {
    return this.players.has(id) && !this.state.isOut(id);
  }

  private holdsKeyInside(id: PlayerId): boolean {
    return this.isInside(id) && this.state.holders.has(id);
  }

  /**
   * Who the creature may hunt: everyone inside the level and not away (add-creature-to-multiplayer
   * design.md decision 4). None once nothing more can happen on this level.
   */
  huntable(): PlayerId[] {
    if (this.state.over) return [];
    return this.inside().filter((id) => !this.away.has(id));
  }

  /** Everyone still inside the level: not out through the crack, and not caught. */
  private inside(): PlayerId[] {
    return [...this.players].filter((id) => !this.state.isOut(id));
  }
}
