import { CREATURE_CONFIG } from './config/creature';
import { PLAYER_CONFIG } from './config/player';
import { cellCenter, isFloor, type GridPosition, type Level } from './level/level';
import type { Random } from './random';

/** A point on the floor, metres in world space. */
export interface FloorPoint {
  x: number;
  z: number;
}

/**
 * Where the creature stands and how it stands there: enough to draw it, or to put it back after a
 * reload (add-creature-to-multiplayer design.md decisions 5 and 11).
 */
export interface CreaturePlace {
  x: number;
  z: number;
  /** The way it faces, radians: 0 looks north (+z), positive turns east (+x). */
  yaw: number;
  /** How far it has walked since it started on this level, metres (its steps follow this). */
  walked: number;
}

/** The four neighbours of a cell: [col, row] steps. */
const NEIGHBOURS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * roaming: wandering between random spots. chasing: a player is in sight. tracking: it has lost
 * sight of every player and follows the trail of the last one it chased, for a while.
 */
type Mode = 'roaming' | 'chasing' | 'tracking';

/**
 * The creature's thinking and walking, with no rendering (add-creature-to-multiplayer design.md
 * decision 3). It roams between random spots, always along the shortest route through open
 * cells. While it can see one or more players (only floor between them, within its sight range)
 * it heads for the nearest at double speed. Once it can see none, it follows the trail the last
 * one it chased walked, still at double speed, for trackSeconds; then it goes back to roaming. It
 * walks from cell centre to cell centre, so it never needs wall collisions.
 *
 * Players are told apart by an id of the caller's choosing: alone there is one, in multiplayer
 * every player it may hunt.
 */
export class CreatureMind {
  private readonly floorCells: GridPosition[] = [];
  private position: FloorPoint;
  private walkedMetres = 0;
  private yaw: number;
  /** Cell centres still to walk through, the next one first. */
  private path: FloorPoint[] = [];
  private mode: Mode = 'roaming';
  /** The player it chases, or whose trail it follows. */
  private quarry: number | undefined;
  /** While chasing: the quarry's cell the route leads to. While tracking: the trail's end. */
  private target: GridPosition | undefined;
  /** Time left following the trail, seconds. */
  private trackSecondsLeft = 0;

  /**
   * Put it on a random cell of `level`, well away from every point in `players` (where they
   * start), roaming. `random` gives its every choice.
   */
  constructor(
    private readonly level: Level,
    private readonly random: Random,
    players: readonly FloorPoint[],
  ) {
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
      const distance = Math.min(
        Infinity,
        ...players.map((player) => Math.hypot(spot.x - player.x, spot.z - player.z)),
      );
      if (distance > bestDistance) {
        best = spot;
        bestDistance = distance;
      }
    }
    this.position = best ?? cellCenter(level, level.spawn);
    this.yaw = this.random() * Math.PI * 2;
  }

  /** How far it has walked since it started, metres. */
  get metresWalked(): number {
    return this.walkedMetres;
  }

  /** True while it is chasing a player or following a trail. */
  get isHunting(): boolean {
    return this.mode !== 'roaming';
  }

  /** The player it chases or tracks, if any. */
  get hunted(): number | undefined {
    return this.mode === 'roaming' ? undefined : this.quarry;
  }

  /** Where it stands now. */
  get location(): FloorPoint {
    return { ...this.position };
  }

  /** Where and how it stands now. */
  get place(): CreaturePlace {
    return { x: this.position.x, z: this.position.z, yaw: this.yaw, walked: this.walkedMetres };
  }

  /** Put it at `place`, roaming, forgetting any chase (a host back after a reload). */
  moveTo(place: CreaturePlace): void {
    this.position = { x: place.x, z: place.z };
    this.yaw = place.yaw;
    this.walkedMetres = place.walked;
    this.mode = 'roaming';
    this.quarry = undefined;
    this.target = undefined;
    this.path = [];
  }

  /** True if nothing but floor lies on the straight line between it and `point`, at any range. */
  hasClearViewTo(point: FloorPoint): boolean {
    return this.clearLine(point);
  }

  /**
   * Advance by dt seconds, with `players` standing where they are: those it may hunt. Returns the
   * player it has just spotted (started chasing, or turned to as the nearest), if any.
   */
  update(dt: number, players: ReadonlyMap<number, FloorPoint>): number | undefined {
    const here = this.cellOf(this.position);
    let spotted: number | undefined;

    const nearest = this.nearestInSight(players);
    if (nearest !== undefined) {
      const playerCell = this.cellOf(players.get(nearest)!);
      const isNew = this.mode !== 'chasing' || this.quarry !== nearest;
      if (isNew) spotted = nearest;
      if (isNew || !sameCell(this.target, playerCell)) {
        this.path = this.route(here, playerCell);
        this.target = playerCell;
      }
      this.quarry = nearest;
      this.mode = 'chasing';
    } else if (this.mode === 'chasing') {
      // Lost sight: keep heading for where it last saw them, then follow their trail.
      this.mode = 'tracking';
      this.trackSecondsLeft = CREATURE_CONFIG.trackSeconds;
    }

    if (this.mode === 'tracking') {
      this.trackSecondsLeft -= dt;
      const quarry = this.quarry === undefined ? undefined : players.get(this.quarry);
      if (this.trackSecondsLeft <= 0) {
        this.mode = 'roaming';
        this.quarry = undefined;
        this.target = undefined;
        this.path = [];
      } else if (quarry && this.target) {
        // The player moved on: their trail grows by the way from their last cell to this one.
        const playerCell = this.cellOf(quarry);
        if (!sameCell(this.target, playerCell)) {
          this.path.push(...this.route(this.target, playerCell));
          this.target = playerCell;
        }
      }
    }

    if (this.mode === 'roaming' && this.path.length === 0) {
      this.path = this.route(here, this.randomCell());
    }

    const chased = this.mode === 'chasing' ? players.get(this.quarry!) : undefined;
    this.walk(dt, chased);
    return spotted;
  }

  /** The nearest player in sight, in a straight line, if any. */
  private nearestInSight(players: ReadonlyMap<number, FloorPoint>): number | undefined {
    let nearest: number | undefined;
    let nearestDistance = Infinity;
    for (const [id, player] of players) {
      const distance = Math.hypot(player.x - this.position.x, player.z - this.position.z);
      if (distance > CREATURE_CONFIG.sightRangeMetres || distance >= nearestDistance) continue;
      if (!this.clearLine(player)) continue;
      nearest = id;
      nearestDistance = distance;
    }
    return nearest;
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
    const maxTurn = ((CREATURE_CONFIG.turnSpeedDegrees * Math.PI) / 180) * dt;
    this.yaw += Math.max(-maxTurn, Math.min(maxTurn, difference));
  }

  /** True if nothing but floor lies on the straight line from here to `point`. */
  private clearLine(point: FloorPoint): boolean {
    const { sightStepMetres } = CREATURE_CONFIG;
    const dx = point.x - this.position.x;
    const dz = point.z - this.position.z;
    const distance = Math.hypot(dx, dz);
    const steps = Math.ceil(distance / sightStepMetres);
    for (let i = 1; i < steps; i++) {
      const share = i / steps;
      const { col, row } = this.cellOf({
        x: this.position.x + dx * share,
        z: this.position.z + dz * share,
      });
      if (!isFloor(this.level, col, row)) return false;
    }
    return true;
  }

  /**
   * The shortest route from one cell to another through open cells, as the centres of the cells
   * after the first. Empty if there is no route. Starting partway between two cells is fine: the
   * way from anywhere in a cell to the centre of a neighbour stays inside those two cells.
   */
  private route(from: GridPosition, to: GridPosition): FloorPoint[] {
    const level = this.level;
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

  private cellOf(point: FloorPoint): GridPosition {
    return {
      col: Math.floor(point.x / this.level.cellSize),
      row: this.level.rows - 1 - Math.floor(point.z / this.level.cellSize),
    };
  }

  private randomCell(): GridPosition {
    return this.floorCells[Math.floor(this.random() * this.floorCells.length)];
  }
}

function sameCell(a: GridPosition | undefined, b: GridPosition): boolean {
  return a?.col === b.col && a.row === b.row;
}
