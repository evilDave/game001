import type { Scene } from '@babylonjs/core/scene';
import { CREATURE_CONFIG } from './config/creature';
import type { Level } from './level/level';
import { hasLineOfSight } from './level/sight';
import { CreatureBody } from './creatureBody';
import { CreatureMind, type CreaturePlace, type FloorPoint } from './creatureMind';
import type { Random } from './random';

export type { FloorPoint } from './creatureMind';

/**
 * The creature that stalks the maze, as seen: its body, standing and stepping where its mind
 * (CreatureMind) has walked it. In multiplayer only the host's browser runs a mind; a guest's
 * creature is put where the host's messages say (add-creature-to-multiplayer design.md decision 1).
 */
export class Creature {
  private readonly body: CreatureBody;
  private level: Level | undefined;
  /** Its thinking, when this browser moves it. */
  private mind: CreatureMind | undefined;
  /** Where it is drawn. */
  private current: CreaturePlace = { x: 0, z: 0, yaw: 0, walked: 0 };
  /** Whether the host's creature hunts, on a guest's browser. */
  private huntingAsTold = false;

  constructor(scene: Scene) {
    this.body = new CreatureBody(scene);
  }

  /** How far it has walked since it started on this level, metres. */
  get metresWalked(): number {
    return this.current.walked;
  }

  /** True while it is chasing a player or following a trail. */
  get isHunting(): boolean {
    return this.mind ? this.mind.isHunting : this.huntingAsTold;
  }

  /** Where it stands now. */
  get location(): FloorPoint {
    return { x: this.current.x, z: this.current.z };
  }

  /** Where and how it stands now. */
  get place(): CreaturePlace {
    return { ...this.current };
  }

  /** Whether this browser moves it (alone, or the host). */
  get moves(): boolean {
    return this.mind !== undefined;
  }

  /** True if nothing but floor lies on the straight line between it and `point`, at any range. */
  hasClearViewTo(point: FloorPoint): boolean {
    if (this.mind) return this.mind.hasClearViewTo(point);
    return this.level ? hasLineOfSight(this.level, this.current, point) : false;
  }

  /**
   * Put it on a random cell of `level`, well away from every point in `players`, roaming, to move
   * it here with update().
   */
  start(level: Level, random: Random, players: readonly FloorPoint[]) {
    this.level = level;
    this.mind = new CreatureMind(level, random, players);
    this.current = this.mind.place;
    this.huntingAsTold = false;
    this.syncBody();
  }

  /**
   * On `level`, to be put where another browser says with show() (a guest's), until then where
   * `place` says.
   */
  follow(level: Level, place: CreaturePlace = { x: 0, z: 0, yaw: 0, walked: 0 }) {
    this.level = level;
    this.mind = undefined;
    this.current = { ...place };
    this.huntingAsTold = false;
    this.syncBody();
  }

  /**
   * Advance by dt seconds, with `players` standing where they are: those it may hunt. Returns the
   * player it has just spotted, if any. Does nothing unless this browser moves it.
   */
  update(dt: number, players: ReadonlyMap<number, FloorPoint>): number | undefined {
    if (!this.mind) return undefined;
    const spotted = this.mind.update(dt, players);
    this.current = this.mind.place;
    this.syncBody();
    return spotted;
  }

  /** Put it at `place`, roaming (a host back after a reload). */
  moveTo(place: CreaturePlace) {
    this.mind?.moveTo(place);
    this.current = { ...place };
    this.syncBody();
  }

  /** Draw it at `place`, hunting or not, as another browser says (a guest's). */
  show(place: CreaturePlace, hunting: boolean) {
    this.current = { ...place };
    this.huntingAsTold = hunting;
    this.syncBody();
  }

  /** Show or hide its body. */
  setVisible(visible: boolean) {
    this.body.root.setEnabled(visible);
  }

  /** Place the body, and pose it for how far into the current step it is. */
  private syncBody() {
    const { stepLengthMetres, snapShare } = CREATURE_CONFIG.walk;
    const steps = this.current.walked / stepLengthMetres;
    const step = Math.floor(steps);
    // Snap from the last pose to the mirrored one early in the step (easing out), then hold.
    const snap = 1 - (1 - Math.min(1, (steps - step) / snapShare)) ** 2;
    this.body.pose((step % 2 === 0 ? 1 : -1) * (2 * snap - 1));
    this.body.root.position.set(this.current.x, 0, this.current.z);
    this.body.root.rotation.y = this.current.yaw;
  }
}
