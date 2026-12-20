import type { Random } from './random';

/**
 * What a round's rules can make happen. The round carries them out on screen and in sound; the
 * rules only decide when.
 */
export interface RoundActions {
  /** This player now holds a key: the key icon, and the pickup sound. */
  takeKey(): void;
  /**
   * This player holds a key, or not, as another player's browser says (a multiplayer round
   * brought into line with the host's): the key icon only, with no sound.
   */
  setKeyQuietly(holds: boolean): void;
  /** The key's object vanishes (its glitch and sounds stop with it). */
  removeKeyObject(): void;
  /**
   * The crack of light appears on wall face `wall` (an index into the built level's wallFaces),
   * with its sound; without `appearing` it is already open (a round joined under way), silently.
   */
  openExit(wall: number, appearing?: boolean): void;
  /** How many wall faces the crack could appear on. */
  readonly wallCount: number;
  /** How long the round has been played, seconds. */
  readonly seconds: number;
  /** Whether this player holds a key. */
  readonly holdsKey: boolean;
  /** Whether this player stands in the crack of light now. */
  readonly isAtExit: boolean;
  /** Pull this player into the light: they leave the round. */
  escape(): void;
}

/**
 * The rules for the key and the exit, behind which a round does not need to know whether it is
 * played alone or with others (plan decision 5). The round reports what the player does; the
 * rules decide what follows, through RoundActions.
 */
export interface RoundRules {
  /** This player looked closer at the key's object, while it is still there. */
  lookedAtKey(): void;
  /** This player walked into the crack of light (called once each time they reach it). */
  reachedExit(): void;
}

/**
 * Playing alone: looking closer at the key's object takes the key at once and opens the crack on
 * a wall picked with the round's random numbers; walking into the crack escapes.
 */
export class SinglePlayerRules implements RoundRules {
  constructor(
    private readonly round: RoundActions,
    private readonly random: Random,
  ) {}

  lookedAtKey(): void {
    this.round.takeKey();
    this.round.removeKeyObject();
    this.round.openExit(Math.floor(this.random() * this.round.wallCount));
  }

  reachedExit(): void {
    if (this.round.holdsKey) this.round.escape();
  }
}
