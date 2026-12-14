import type { Scene } from '@babylonjs/core/scene';
import { Tools } from '@babylonjs/core/Misc/tools';
import { CREATURE_CONFIG } from './config/creature';
import { PLAYER_CONFIG } from './config/player';
import { cellCenter, isFloor, type GridPosition, type Level } from './level/level';
import { CreatureBody } from './creatureBody';
import type { Random } from './random';

/** A point on the floor, metres in world space. */
export interface FloorPoint {
  x: number;
  z: number;
}

/** The four neighbours of a cell: [col, row] steps. */
const NEIGHBOURS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * roaming: wandering between random spots. chasing: the player is in sight. tracking: it has
 * lost sight of the player and follows the trail they walked, for a while.
 */
type Mode = 'roaming' | 'chasing' | 'tracking';

/**
 * The creature that stalks the maze. It roams between random spots, always along the shortest
 * route through open cells. While nothing but floor lies between it and the player, within its
 * sight range, it heads for the player at double speed. Once it loses sight of them it follows
 * the trail they walked, still at double speed, for trackSeconds; then it goes back to roaming.
 * It walks from cell centre to cell centre, so it never needs wall collisions.
 */
export class Creature {
  private readonly body: CreatureBody;
  private level: Level | undefined;
  private random: Random = Math.random;
  private floorCells: GridPosition[] = [];
  private position: FloorPoint = { x: 0, z: 0 };
  /** How far it has walked since it was made, metres (its steps and footsteps follow this). */
  private walkedMetres = 0;
  /** The way it faces, radians: 0 looks north (+z), positive turns east (+x). */
  private yaw = 0;
  /** Cell centres still to walk through, the next one first. */
  private path: FloorPoint[] = [];
  private mode: Mode = 'roaming';
  /** While chasing: the player's cell the route leads to. While tracking: the trail's end. */
  private target: GridPosition | undefined;
  /** Time left following the player's trail, seconds. */
  private trackSecondsLeft = 0;

  constructor(scene: Scene) {
    this.body = new CreatureBody(scene);
  }

  /** How far it has walked since it was made, metres. */
  get metresWalked(): number {
    return this.walkedMetres;
  }

  /** True while it is chasing the player or following their trail. */
  get isHunting(): boolean {
    return this.mode !== 'roaming';
  }

  /** Where it stands now. */
  get location(): FloorPoint {
    return { ...this.position };
  }

  /** True if nothing but floor lies on the straight line between it and `point`, at any range. */
  hasClearViewTo(point: FloorPoint): boolean {
    return this.level ? this.clearLine(this.level, point) : false;
  }

  /** Put it on a random cell of `level`, well away from the player, roaming. */
  start(level: Level, random: Random, player: FloorPoint) {
    this.level = level;
    this.random = random;
    this.path = [];
    this.mode = 'roaming';
    this.target = undefined;
    this.floorCells = [];
    for (let row = 0; row < level.rows; row++) {
      for (let col = 0; col < level.cols; col++) {
        if (isFloor(level, col, row)) this.floorCells.push({ col, row });
      }
    }

    const { minStartDistanceMetres, maxStartTries } = CREATURE_CONFIG;
    let best: FloorPoint | undefined;
    let bestDistance = -1;
    for (let i = 0; i < maxStartTries && bestDistance < minStartDistanceMetres; i++) {
      const spot = cellCenter(level, this.randomCell());
      const distance = Math.hypot(spot.x - player.x, spot.z - player.z);
      if (distance > bestDistance) {
        best = spot;
        bestDistance = distance;
      }
    }
    this.position = best ?? cellCenter(level, level.spawn);
    this.yaw = this.random() * Math.PI * 2;
    this.syncBody();
    this.body.root.setEnabled(true);
  }

  /**
   * Advance by dt seconds, with the player standing at `player`. Returns true on the moment it
   * spots the player (starts chasing them).
   */
  update(dt: number, player: FloorPoint): boolean {
    const level = this.level;
    if (!level) return false;
    const here = this.cellOf(level, this.position);
    const playerCell = this.cellOf(level, player);
    let spotted = false;

    if (this.canSee(level, player)) {
      spotted = this.mode !== 'chasing';
      if (spotted || !sameCell(this.target, playerCell)) {
        this.path = this.route(level, here, playerCell);
        this.target = playerCell;
      }
      this.mode = 'chasing';
    } else if (this.mode === 'chasing') {
      // Lost sight: keep heading for where it last saw them, then follow their trail.
      this.mode = 'tracking';
      this.trackSecondsLeft = CREATURE_CONFIG.trackSeconds;
    }

    if (this.mode === 'tracking') {
      this.trackSecondsLeft -= dt;
      if (this.trackSecondsLeft <= 0) {
        this.mode = 'roaming';
        this.target = undefined;
        this.path = [];
      } else if (this.target && !sameCell(this.target, playerCell)) {
        // The player moved on: their trail grows by the way from their last cell to this one.
        this.path.push(...this.route(level, this.target, playerCell));
        this.target = playerCell;
      }
    }

    if (this.mode === 'roaming' && this.path.length === 0) {
      this.path = this.route(level, here, this.randomCell());
    }

    this.walk(dt, this.mode === 'chasing' ? player : undefined);
    this.syncBody();
    return spotted;
  }

  /**
   * Walk along the path. Once it is used up while chasing, the player is in the same cell, so
   * head straight for them.
   */
  private walk(dt: number, player: FloorPoint | undefined) {
    const cfg = CREATURE_CONFIG;
    const speed =
      PLAYER_CONFIG.walkSpeed *
      cfg.speedShareOfPlayer *
      (this.isHunting ? cfg.huntSpeedMultiplier : 1);
    const stride = speed * dt;
    let distanceLeft = stride;
    let heading: number | undefined;
    while (distanceLeft > 0) {
      const target = this.path[0] ?? player;
      if (!target) break;
      const dx = target.x - this.position.x;
      const dz = target.z - this.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 0) heading = Math.atan2(dx, dz);
      if (distance > distanceLeft) {
        this.position.x += (dx / distance) * distanceLeft;
        this.position.z += (dz / distance) * distanceLeft;
        distanceLeft = 0;
        break;
      }
      this.position = { x: target.x, z: target.z };
      distanceLeft -= distance;
      if (this.path.length === 0) break;
      this.path.shift();
    }
    this.walkedMetres += stride - distanceLeft;
    if (heading !== undefined) this.turnTowards(heading, dt);
  }

  private turnTowards(heading: number, dt: number) {
    let difference = heading - this.yaw;
    difference = Math.atan2(Math.sin(difference), Math.cos(difference));
    const maxTurn = Tools.ToRadians(CREATURE_CONFIG.turnSpeedDegrees) * dt;
    this.yaw += Math.max(-maxTurn, Math.min(maxTurn, difference));
  }

  /** True if the player is within sight range with only floor between them. */
  private canSee(level: Level, player: FloorPoint): boolean {
    const distance = Math.hypot(player.x - this.position.x, player.z - this.position.z);
    return distance <= CREATURE_CONFIG.sightRangeMetres && this.clearLine(level, player);
  }

  /** True if nothing but floor lies on the straight line from here to `point`. */
  private clearLine(level: Level, point: FloorPoint): boolean {
    const { sightStepMetres } = CREATURE_CONFIG;
    const dx = point.x - this.position.x;
    const dz = point.z - this.position.z;
    const distance = Math.hypot(dx, dz);
    const steps = Math.ceil(distance / sightStepMetres);
    for (let i = 1; i < steps; i++) {
      const share = i / steps;
      const { col, row } = this.cellOf(level, {
        x: this.position.x + dx * share,
        z: this.position.z + dz * share,
      });
      if (!isFloor(level, col, row)) return false;
    }
    return true;
  }

  /**
   * The shortest route from one cell to another through open cells, as the centres of the cells
   * after the first. Empty if there is no route. Starting partway between two cells is fine: the
   * way from anywhere in a cell to the centre of a neighbour stays inside those two cells.
   */
  private route(level: Level, from: GridPosition, to: GridPosition): FloorPoint[] {
    const { cols, rows } = level;
    const index = (col: number, row: number) => row * cols + col;
    const cameFrom = new Int32Array(cols * rows).fill(-1);
    const start = index(from.col, from.row);
    const goal = index(to.col, to.row);
    cameFrom[start] = start;
    const queue = [start];
    for (let head = 0; head < queue.length && cameFrom[goal] === -1; head++) {
      const current = queue[head];
      const col = current % cols;
      const row = Math.floor(current / cols);
      for (const [dc, dr] of NEIGHBOURS) {
        const c = col + dc;
        const r = row + dr;
        if (!isFloor(level, c, r)) continue;
        const next = index(c, r);
        if (cameFrom[next] !== -1) continue;
        cameFrom[next] = current;
        queue.push(next);
      }
    }
    if (cameFrom[goal] === -1) return [];

    const path: FloorPoint[] = [];
    for (let at = goal; at !== start; at = cameFrom[at]) {
      path.push(cellCenter(level, { col: at % cols, row: Math.floor(at / cols) }));
    }
    return path.reverse();
  }

  private cellOf(level: Level, point: FloorPoint): GridPosition {
    return {
      col: Math.floor(point.x / level.cellSize),
      row: level.rows - 1 - Math.floor(point.z / level.cellSize),
    };
  }

  private randomCell(): GridPosition {
    return this.floorCells[Math.floor(this.random() * this.floorCells.length)];
  }

  /** Show or hide its body (for testing without it). */
  setVisible(visible: boolean) {
    this.body.root.setEnabled(visible);
  }

  /** Place the body, and pose it for how far into the current step it is. */
  private syncBody() {
    const { stepLengthMetres, snapShare } = CREATURE_CONFIG.walk;
    const steps = this.walkedMetres / stepLengthMetres;
    const step = Math.floor(steps);
    // Snap from the last pose to the mirrored one early in the step (easing out), then hold.
    const snap = 1 - (1 - Math.min(1, (steps - step) / snapShare)) ** 2;
    this.body.pose((step % 2 === 0 ? 1 : -1) * (2 * snap - 1));
    this.body.root.position.set(this.position.x, 0, this.position.z);
    this.body.root.rotation.y = this.yaw;
  }
}

function sameCell(a: GridPosition | undefined, b: GridPosition): boolean {
  return a?.col === b.col && a.row === b.row;
}
