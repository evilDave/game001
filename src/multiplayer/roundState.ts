import type { PlayerId } from '../../shared/protocol';

/** How a multiplayer round ended. */
export type Ending =
  /** Everyone in the game got out, `seconds` into the round. */
  | { outcome: 'won'; seconds: number }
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
  /** The round is over. */
  | { type: 'round-over'; ending: Ending };

/** A round's state as one message, for a player joining it. */
export interface RoundSnapshot {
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

  /** Start afresh (a new round), or from `snapshot` (joining a round under way). */
  reset(snapshot?: RoundSnapshot): void {
    this.exitWall = snapshot?.exitWall;
    this.holders.clear();
    this.escaped.clear();
    for (const id of snapshot?.holders ?? []) this.holders.add(id);
    for (const id of snapshot?.escaped ?? []) this.escaped.add(id);
    this.ending = snapshot?.ending;
  }

  snapshot(): RoundSnapshot {
    return {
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
      case 'round-over':
        this.ending = event.ending;
        break;
    }
  }

  /** Player `id` left the game. */
  forget(id: PlayerId): void {
    this.holders.delete(id);
    this.escaped.delete(id);
  }

  get keyFound(): boolean {
    return this.exitWall !== undefined;
  }

  get over(): boolean {
    return this.ending !== undefined;
  }
}
