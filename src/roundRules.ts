import type { CreaturePlace, FloorPoint } from './creatureMind';
import type { Random } from './random';

/**
 * Who moves the creature on this browser. alone: the round moves it while the player plays. host:
 * the host's browser moves it for everyone. guest: a guest draws the host's
 * (add-creature-to-multiplayer design.md decision 1).
 */
export type CreatureRole = 'alone' | 'host' | 'guest';

/**
 * What a round's rules can make happen. The round carries them out on screen and in sound; the
 * rules only decide when.
 */
export interface RoundActions {
  /** This player now holds a key: the key icon, and the pickup sound. */
  takeKey(): void;
  /** This player gave another a copy of their key: the same pickup sound as taking one. */
  keyGiven(): void;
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
  /** The creature spotted someone (as another browser says): its groan, heard from here. */
  creatureGroans(): void;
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
  /** Who moves the creature on this browser. */
  readonly creatureRole: CreatureRole;
  /**
   * Host: the players the creature may hunt now, each where they stand, or undefined while it
   * must stand still (nothing more can happen on this level).
   */
  huntable(): ReadonlyMap<number, FloorPoint> | undefined;
  /** Host: where the creature is now, whether it hunts, and whom it has just spotted, if anyone. */
  creatureMoved(place: CreaturePlace, hunting: boolean, spotted: number | undefined): void;
  /** Guest: where to draw the host's creature now, once the host has said. */
  creatureSeen(): { place: CreaturePlace; hunting: boolean } | undefined;
  /**
   * Host or guest: whether the creature can catch this player now: inside the level, and not
   * while the host is away (decision 6). Alone, the round decides.
   */
  readonly mayBeCaught: boolean;
  /** The creature caught this player: the round has already ended for them here. */
  caught(): void;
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

  readonly creatureRole = 'alone';

  huntable(): undefined {
    return undefined;
  }

  creatureMoved(): void {}

  creatureSeen(): undefined {
    return undefined;
  }

  readonly mayBeCaught = true;

  caught(): void {}
}
