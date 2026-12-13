import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Tools } from '@babylonjs/core/Misc/tools';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { CREATURE_CONFIG } from './config/creature';
import { PLAYER_CONFIG } from './config/player';
import { cellCenter, isFloor, type GridPosition, type Level } from './level/level';
import { createPart } from './props';
import { color3 } from './color';
import type { Random } from './random';

/** A point on the floor, metres in world space. */
export interface FloorPoint {
  x: number;
  z: number;
}

/** Give every vertex of `mesh` one colour (the creature has no lighting of its own). */
function paint(mesh: Mesh, color: string) {
  const { r, g, b } = color3(color);
  const colors: number[] = [];
  for (let i = 0; i < mesh.getTotalVertices(); i++) colors.push(r, g, b, 1);
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
}

/** The four neighbours of a cell: [col, row] steps. */
const NEIGHBOURS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * The creature that stalks the maze. It roams between random spots, always along the shortest
 * route through open cells. While nothing but floor lies between it and the player, within its
 * sight range, it heads for the player instead; once it loses sight of them it goes back to
 * roaming. It walks from cell centre to cell centre, so it never needs wall collisions.
 */
export class Creature {
  private readonly root: TransformNode;
  private readonly material: StandardMaterial;
  /** The legs and arms, which swing as it walks. */
  private readonly limbs: { mesh: Mesh; kind: 'leg' | 'arm'; side: number; length: number }[] = [];
  private level: Level | undefined;
  private random: Random = Math.random;
  private floorCells: GridPosition[] = [];
  private position: FloorPoint = { x: 0, z: 0 };
  /** How far it has walked since it was made, metres (its footsteps follow this). */
  private walkedMetres = 0;
  /** The way it faces, radians: 0 looks north (+z), positive turns east (+x). */
  private yaw = 0;
  /** Cell centres still to walk through, the next one first. */
  private path: FloorPoint[] = [];
  private chasing = false;
  /** The player's cell that the current chase route leads to. */
  private chaseTarget: GridPosition | undefined;

  constructor(scene: Scene) {
    // No live lights: white emissive shows the part colours as they are, the same everywhere.
    this.material = new StandardMaterial('creature', scene);
    this.material.specularColor = Color3.Black();
    this.material.emissiveColor = Color3.White();

    this.root = new TransformNode('creature', scene);
    const cfg = CREATURE_CONFIG;
    const still = cfg.parts.map((part) => {
      const mesh = createPart(scene, part, cfg.cylinderSegments);
      mesh.position.set(...part.positionMetres);
      paint(mesh, part.color);
      return mesh;
    });
    still.push(this.createSmile(scene));
    const body = Mesh.MergeMeshes(still, true, true);
    if (!body) throw new Error('Could not build the creature');
    this.setUp(body);

    for (const { kind, side, part } of cfg.limbs) {
      const mesh = createPart(scene, part, cfg.cylinderSegments);
      mesh.position.set(...part.positionMetres);
      paint(mesh, part.color);
      // It swings from its top: the hip or the shoulder.
      const length = part.shape === 'box' ? part.sizeMetres[1] : part.heightMetres;
      mesh.setPivotPoint(new Vector3(0, length / 2, 0));
      this.setUp(mesh);
      this.limbs.push({ mesh, kind, side, length });
    }
    this.root.setEnabled(false);
  }

  private setUp(mesh: Mesh) {
    mesh.name = 'creature';
    mesh.material = this.material;
    mesh.isPickable = false;
    mesh.parent = this.root;
  }

  /** The smile: a thin tube along a curve across the front of the head. */
  private createSmile(scene: Scene): Mesh {
    const smile = CREATURE_CONFIG.smile;
    const path: Vector3[] = [];
    for (let i = 0; i <= smile.segments; i++) {
      const across = (i / smile.segments) * 2 - 1;
      path.push(
        new Vector3(
          (across * smile.widthMetres) / 2,
          smile.bottomHeightMetres + smile.riseMetres * Math.abs(across) ** smile.curvePower,
          smile.forwardMetres,
        ),
      );
    }
    const mesh = CreateTube(
      'creature-smile',
      {
        path,
        radius: smile.thicknessMetres / 2,
        tessellation: CREATURE_CONFIG.cylinderSegments,
        cap: Mesh.CAP_ALL,
      },
      scene,
    );
    paint(mesh, smile.color);
    return mesh;
  }

  /** How far it has walked since it was made, metres. */
  get metresWalked(): number {
    return this.walkedMetres;
  }

  /** True if nothing but floor lies on the straight line between it and `point`, at any range. */
  hasClearViewTo(point: FloorPoint): boolean {
    return this.level ? this.clearLine(this.level, point) : false;
  }

  /** Where it stands now. */
  get location(): FloorPoint {
    return { ...this.position };
  }

  /** Put it on a random cell of `level`, well away from the player, roaming. */
  start(level: Level, random: Random, player: FloorPoint) {
    this.level = level;
    this.random = random;
    this.path = [];
    this.chasing = false;
    this.chaseTarget = undefined;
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
    this.syncMesh();
    this.root.setEnabled(true);
  }

  /** Advance by dt seconds, with the player standing at `player`. */
  update(dt: number, player: FloorPoint) {
    const level = this.level;
    if (!level) return;

    if (this.canSee(level, player)) {
      const target = this.cellOf(level, player);
      const same = this.chaseTarget?.col === target.col && this.chaseTarget.row === target.row;
      if (!this.chasing || !same) {
        this.path = this.route(level, this.cellOf(level, this.position), target);
        this.chaseTarget = target;
      }
      this.chasing = true;
    } else if (this.chasing) {
      this.chasing = false;
      this.chaseTarget = undefined;
      this.path = [];
    }

    if (!this.chasing && this.path.length === 0) {
      this.path = this.route(level, this.cellOf(level, this.position), this.randomCell());
    }

    this.walk(dt, this.chasing ? player : undefined);
    this.syncMesh();
  }

  /**
   * Walk along the path. Once it is used up while chasing, the player is in the same cell, so
   * head straight for them.
   */
  private walk(dt: number, player: FloorPoint | undefined) {
    const stride = PLAYER_CONFIG.walkSpeed * CREATURE_CONFIG.speedShareOfPlayer * dt;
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

  /** Place it, and pose its limbs for how far into the current step it is. */
  private syncMesh() {
    const { stepLengthMetres, legSwingDegrees, armSwingDegrees, snapShare } = CREATURE_CONFIG.walk;
    const steps = this.walkedMetres / stepLengthMetres;
    const step = Math.floor(steps);
    // Snap from the last pose to the mirrored one early in the step (easing out), then hold.
    const snap = 1 - (1 - Math.min(1, (steps - step) / snapShare)) ** 2;
    const swing = (step % 2 === 0 ? 1 : -1) * (2 * snap - 1);

    let drop = 0;
    for (const limb of this.limbs) {
      const degrees = limb.kind === 'leg' ? legSwingDegrees : -armSwingDegrees;
      const angle = Tools.ToRadians(degrees) * limb.side * swing;
      limb.mesh.rotation.x = angle;
      // A leg swung out reaches less far down: lower it all so the feet stay on the floor.
      if (limb.kind === 'leg') drop = Math.max(drop, limb.length * (1 - Math.cos(angle)));
    }
    this.root.position.set(this.position.x, -drop, this.position.z);
    this.root.rotation.y = this.yaw;
  }
}
