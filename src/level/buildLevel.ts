import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import {
  cellCenter,
  isFloor,
  isShelving,
  type Facing,
  type GridPosition,
  type Level,
} from './level';
import { BakedLighting } from './lighting';
import { chairRowKind, chairRowPlacement, chairRowSize } from './chairs';
import { doorKind, doorPlacement } from './doors';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import {
  createBlockworkTexture,
  createCarpetTexture,
  createCeilingTexture,
  createConcreteTexture,
  createLinoTexture,
  createPaintTexture,
  createShelvingTexture,
  createWallWearTexture,
  createWallpaperTexture,
  type CornerKind,
  type WallWear,
  type WearRect,
} from '../textures';
import { floorCovering, wallCovering, type LevelTheme } from '../config/theme';
import { RENDERING_CONFIG } from '../config/rendering';
import { color3 } from '../color';
import type { Random } from '../random';
import type { PropFactory } from '../props';

/** Collects subdivided rectangles, with pre-worked-out lighting as vertex colours, into a mesh. */
class SurfaceBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private uvs2: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  /** Without lighting, vertex colours are white: for surfaces that glow, like light panels. */
  constructor(private readonly lighting?: BakedLighting) {}

  /**
   * Add a rectangle from `origin`, spanning `across` and `up`, split into `nu` by `nv` pieces.
   * uv and uv2 give texture coordinates at a point, from how far across and up it is (0 to 1).
   */
  add(
    origin: Vector3,
    across: Vector3,
    up: Vector3,
    nu: number,
    nv: number,
    normal: Vector3,
    uv: (fu: number, fv: number, p: Vector3) => [number, number],
    uv2?: (fu: number, fv: number) => [number, number],
  ) {
    const base = this.positions.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const fu = i / nu;
        const fv = j / nv;
        const p = origin.add(across.scale(fu)).addInPlace(up.scale(fv));
        this.positions.push(p.x, p.y, p.z);
        this.normals.push(normal.x, normal.y, normal.z);
        this.uvs.push(...uv(fu, fv, p));
        if (uv2) this.uvs2.push(...uv2(fu, fv));
        const light = this.lighting?.at(p.x, p.y, p.z, normal.x, normal.y, normal.z) ?? [1, 1, 1];
        this.colors.push(...light, 1);
      }
    }
    // Babylon treats a triangle as front-facing when (b - a) x (c - a) points away from the
    // normal; pick the winding that makes the faces look along `normal`.
    const flip = Vector3.Dot(Vector3.Cross(across, up), normal) >= 0;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i;
        const b = a + 1;
        const c = a + nu + 2;
        const d = a + nu + 1;
        if (flip) this.indices.push(a, c, b, a, d, c);
        else this.indices.push(a, b, c, a, c, d);
      }
    }
  }

  get isEmpty(): boolean {
    return this.indices.length === 0;
  }

  build(name: string, scene: Scene): Mesh {
    const mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = this.normals;
    data.uvs = this.uvs;
    if (this.uvs2.length > 0) data.uvs2 = this.uvs2;
    data.colors = this.colors;
    data.indices = this.indices;
    data.applyToMesh(mesh);
    mesh.freezeWorldMatrix();
    return mesh;
  }
}

/** A textured surface lit only by its vertex colours (the lighting worked out in advance). */
function surfaceMaterial(name: string, texture: BaseTexture, scene: Scene) {
  const material = new StandardMaterial(name, scene);
  material.diffuseTexture = texture;
  material.specularColor = Color3.Black();
  // With no live lights, white emissive shows texture x vertex colour.
  material.emissiveColor = Color3.White();
  return material;
}

/**
 * Materials and textures shared by every level built from the same theme and dimensions. Made
 * once, so a new map each round does not regenerate them.
 */
export class LevelMaterials {
  readonly floor: StandardMaterial;
  readonly ceiling: StandardMaterial;
  readonly walls: StandardMaterial;
  readonly panels: StandardMaterial;
  /** Dead light panels: dull, giving no light. */
  readonly deadPanels: StandardMaterial;
  readonly wear: WallWear;
  private shelvingMaterial: StandardMaterial | undefined;

  constructor(
    private readonly scene: Scene,
    private readonly theme: LevelTheme,
    cellSize: number,
    private readonly ceilingHeight: number,
  ) {
    const { textures } = theme;
    this.floor = {
      carpet: () => surfaceMaterial('carpet', createCarpetTexture(scene, textures.carpet), scene),
      lino: () => surfaceMaterial('lino', createLinoTexture(scene, textures.lino), scene),
      concrete: () =>
        surfaceMaterial('concrete', createConcreteTexture(scene, textures.concrete), scene),
    }[textures.floorKind]();
    this.ceiling = surfaceMaterial('ceiling', createCeilingTexture(scene, textures.ceiling), scene);
    this.walls = {
      wallpaper: () =>
        surfaceMaterial('wallpaper', createWallpaperTexture(scene, textures.wallpaper), scene),
      paint: () =>
        surfaceMaterial('paint', createPaintTexture(scene, textures.paint, ceilingHeight), scene),
      blockwork: () =>
        surfaceMaterial('blockwork', createBlockworkTexture(scene, textures.blockwork), scene),
    }[textures.wallKind]();
    this.wear = createWallWearTexture(scene, textures.wallWear, cellSize, ceilingHeight);
    // The ambient texture multiplies the lit colour, so the wear darkens and tints the wallpaper.
    this.walls.ambientTexture = this.wear.texture;
    this.panels = new StandardMaterial('light-panel', scene);
    this.panels.disableLighting = true;
    this.panels.emissiveColor = color3(theme.lighting.panel.color);
    this.deadPanels = new StandardMaterial('dead-light-panel', scene);
    this.deadPanels.disableLighting = true;
    this.deadPanels.emissiveColor = color3(theme.lighting.panel.deadColor);
  }

  /** The faces of shelving cells: made the first time a map of the level has any. */
  get shelving(): StandardMaterial {
    this.shelvingMaterial ??= surfaceMaterial(
      'shelving',
      createShelvingTexture(this.scene, this.theme.textures.shelving, this.ceilingHeight),
      this.scene,
    );
    return this.shelvingMaterial;
  }
}

type Step = [dCol: number, dRow: number];

/**
 * What a wall face meets at one end. `along` steps from the face's cell towards that end; `out`
 * steps from the cell through the wall. If the next cell along is solid, the wall turns in
 * towards us there; if both it and the cell beyond it through the wall are open, the wall turns
 * away, round an outer corner; otherwise the wall carries straight on.
 */
function cornerAt(level: Level, col: number, row: number, along: Step, out: Step): CornerKind {
  const nextCol = col + along[0];
  const nextRow = row + along[1];
  if (!isFloor(level, nextCol, nextRow)) return 'inside';
  return isFloor(level, nextCol + out[0], nextRow + out[1]) ? 'outer' : 'none';
}

/** A wall face, as other parts of the game need it. */
export interface WallFace {
  /** The middle of the face's bottom edge, on the floor. */
  floorCenter: Vector3;
  /** Points out of the wall, into the open cell. */
  normal: Vector3;
}

/** Everything made once for a level's theme and kept: its materials and its objects' factory. */
export interface LevelLook {
  materials: LevelMaterials;
  props: PropFactory;
}

export interface BuiltLevel {
  /**
   * Meshes the player collides with: the walls and the shelving (one each per chunk) and the
   * rows of chairs.
   */
  colliders: Mesh[];
  /** Every plain wall face, without chairs in front of it or a door on it, in no particular order. */
  wallFaces: WallFace[];
  /** The doors to nowhere, each with what looking closer at it says. */
  doors: Map<Mesh, string>;
  /** The level's lighting, for lighting objects placed in it. */
  lighting: BakedLighting;
  /** Makes the level's objects, in its theme. */
  props: PropFactory;
  /** Remove the level's meshes from the scene (the shared materials stay). */
  dispose(): void;
}

/** Turn a parsed level into meshes in the scene, with its lighting worked out in advance. */
export function buildLevel(
  scene: Scene,
  level: Level,
  look: LevelLook,
  random: Random,
): BuiltLevel {
  const { materials } = look;
  const { cellSize: s, ceilingHeight: h } = level;
  const { lighting: lightingTheme, textures } = level.theme;
  const { chunkSizeCells, bakedLighting } = RENDERING_CONFIG;
  const n = bakedLighting.subdivisionsPerCell;
  const lighting = new BakedLighting(level);

  const up = new Vector3(0, 1, 0);
  const down = new Vector3(0, -1, 0);
  const fm = floorCovering(textures).metresPerRepeat;
  const cm = textures.ceiling.metresPerRepeat;
  const painted = textures.wallKind === 'paint';
  const wm = wallCovering(textures).metresPerRepeat;
  // Paint covers the wall's height once; wallpaper and blockwork repeat up it as along it.
  const wallV = (fv: number) => (painted ? fv : (fv * h) / wm);
  // Shelving, like paint, covers the height once.
  const sm = textures.shelving.metresPerRepeat;

  const chunks = new Map<
    string,
    {
      floor: SurfaceBuilder;
      ceiling: SurfaceBuilder;
      walls: SurfaceBuilder;
      shelving: SurfaceBuilder;
    }
  >();
  const chunkFor = (col: number, row: number) => {
    const key = `${Math.floor(col / chunkSizeCells)},${Math.floor(row / chunkSizeCells)}`;
    let chunk = chunks.get(key);
    if (!chunk) {
      chunk = {
        floor: new SurfaceBuilder(lighting),
        ceiling: new SurfaceBuilder(lighting),
        walls: new SurfaceBuilder(lighting),
        shelving: new SurfaceBuilder(lighting),
      };
      chunks.set(key, chunk);
    }
    return chunk;
  };
  const wallFaces: WallFace[] = [];
  // Wall faces with a row of chairs in front: the crack never opens there, out of reach.
  // Nor on a door to nowhere.
  const chairWalls = new Set(level.chairRows.map((c) => `${c.col},${c.row},${c.side}`));
  const doorWalls = new Set(level.doors.map((d) => `${d.col},${d.row},${d.side}`));
  const sideOf = (out: Step): Facing =>
    out[1] < 0 ? 'north' : out[1] > 0 ? 'south' : out[0] > 0 ? 'east' : 'west';

  for (let row = 0; row < level.rows; row++) {
    for (let col = 0; col < level.cols; col++) {
      if (!isFloor(level, col, row)) continue;
      const chunk = chunkFor(col, row);

      // Cell bounds in world space (north = +z).
      const x0 = col * s;
      const x1 = x0 + s;
      const z0 = (level.rows - row - 1) * s;
      const z1 = z0 + s;
      const xAxis = new Vector3(s, 0, 0);
      const zAxis = new Vector3(0, 0, s);

      chunk.floor.add(new Vector3(x0, 0, z0), xAxis, zAxis, n, n, up, (_u, _v, p) => [
        p.x / fm,
        p.z / fm,
      ]);
      chunk.ceiling.add(new Vector3(x0, h, z0), xAxis, zAxis, n, n, down, (_u, _v, p) => [
        p.x / cm,
        p.z / cm,
      ]);

      // A wall face on each side that borders a non-floor cell, facing into this cell.
      // Each edge runs from a to b; `out` steps through the wall, `along` from a towards b.
      const sides: { a: number[]; b: number[]; n: Vector3; out: Step; along: Step }[] = [
        { a: [x0, z1], b: [x1, z1], n: new Vector3(0, 0, -1), out: [0, -1], along: [1, 0] },
        { a: [x1, z0], b: [x0, z0], n: new Vector3(0, 0, 1), out: [0, 1], along: [-1, 0] },
        { a: [x1, z1], b: [x1, z0], n: new Vector3(-1, 0, 0), out: [1, 0], along: [0, 1] },
        { a: [x0, z0], b: [x0, z1], n: new Vector3(1, 0, 0), out: [-1, 0], along: [0, -1] },
      ];
      for (const { a, b, n: normal, out, along } of sides) {
        if (isFloor(level, col + out[0], row + out[1])) continue;
        const start = new Vector3(a[0], 0, a[1]);
        const end = new Vector3(b[0], 0, b[1]);
        // Distance along the wall in world units, so wallpaper lines up between cells.
        const along0 = normal.x !== 0 ? a[1] : a[0];
        const along1 = normal.x !== 0 ? b[1] : b[0];
        if (isShelving(level, col + out[0], row + out[1])) {
          // The front of a stack of shelving: no wear, and never the crack's wall.
          chunk.shelving.add(
            start,
            end.subtract(start),
            new Vector3(0, h, 0),
            n,
            bakedLighting.wallRows,
            normal,
            (fu, fv) => [(along0 + (along1 - along0) * fu) / sm, fv],
          );
          continue;
        }
        const ua = along0 / wm;
        const ub = along1 / wm;
        const back: Step = [-along[0], -along[1]];
        const rect: WearRect = materials.wear.rect(
          cornerAt(level, col, row, back, out),
          cornerAt(level, col, row, along, out),
          Math.floor(random() * textures.wallWear.variantsPerCornerPair),
        );
        chunk.walls.add(
          start,
          end.subtract(start),
          new Vector3(0, h, 0),
          n,
          bakedLighting.wallRows,
          normal,
          (fu, fv) => [ua + (ub - ua) * fu, wallV(fv)],
          (fu, fv) => [rect.u0 + (rect.u1 - rect.u0) * fu, rect.v0 + (rect.v1 - rect.v0) * fv],
        );
        const face = `${col},${row},${sideOf(out)}`;
        if (!chairWalls.has(face) && !doorWalls.has(face)) {
          wallFaces.push({ floorCenter: Vector3.Center(start, end), normal });
        }
      }
    }
  }

  const meshes: Mesh[] = [];
  const colliders: Mesh[] = [];
  for (const [key, chunk] of chunks) {
    const floor = chunk.floor.build(`floor-${key}`, scene);
    floor.material = materials.floor;
    floor.isPickable = false;
    const ceiling = chunk.ceiling.build(`ceiling-${key}`, scene);
    ceiling.material = materials.ceiling;
    ceiling.isPickable = false;
    meshes.push(floor, ceiling);
    if (!chunk.walls.isEmpty) {
      const walls = chunk.walls.build(`walls-${key}`, scene);
      walls.material = materials.walls;
      walls.checkCollisions = true;
      meshes.push(walls);
      colliders.push(walls);
    }
    if (!chunk.shelving.isEmpty) {
      const shelving = chunk.shelving.build(`shelving-${key}`, scene);
      shelving.material = materials.shelving;
      shelving.checkCollisions = true;
      meshes.push(shelving);
      colliders.push(shelving);
    }
  }

  // Light panels: glowing rectangles in the ceiling, where the lights are, and dull ones where
  // they are dead.
  const { panel } = lightingTheme;
  const addPanels = (name: string, positions: GridPosition[], material: StandardMaterial) => {
    const panels = new SurfaceBuilder();
    for (const position of positions) {
      const { x, z } = cellCenter(level, position);
      panels.add(
        new Vector3(
          x - panel.widthMetres / 2,
          h - panel.ceilingGapMetres,
          z - panel.lengthMetres / 2,
        ),
        new Vector3(panel.widthMetres, 0, 0),
        new Vector3(0, 0, panel.lengthMetres),
        1,
        1,
        down,
        (fu, fv) => [fu, fv],
      );
    }
    if (panels.isEmpty) return;
    const panelMesh = panels.build(name, scene);
    panelMesh.material = material;
    panelMesh.isPickable = false;
    meshes.push(panelMesh);
  };
  addPanels('light-panels', level.lights, materials.panels);
  addPanels('dead-light-panels', level.deadLights, materials.deadPanels);

  // Rows of chairs, lit like the objects, each with an invisible box to collide with that also
  // stops the "look closer" ray.
  const chairs = level.theme.chairs;
  const rowKind = chairRowKind(chairs, s);
  const [along, tall, deep] = chairRowSize(chairs, s);
  for (const chairRow of level.chairRows) {
    const { x, z, yaw } = chairRowPlacement(level, chairRow, chairs);
    meshes.push(look.props.create(rowKind, x, z, yaw, lighting).mesh);
    const box = CreateBox('chair-row', { width: along, height: tall, depth: deep }, scene);
    box.position.set(x, tall / 2, z);
    box.rotation.y = yaw;
    box.isVisible = false;
    box.checkCollisions = true;
    box.freezeWorldMatrix();
    meshes.push(box);
    colliders.push(box);
  }

  // Doors to nowhere, flat against their walls (which already collide), lit like the objects.
  const doors = new Map<Mesh, string>();
  if (level.doors.length > 0) {
    const kind = doorKind(level.theme.doors);
    for (const door of level.doors) {
      const { x, z, yaw } = doorPlacement(level, door);
      const mesh = look.props.create(kind, x, z, yaw, lighting).mesh;
      meshes.push(mesh);
      doors.set(mesh, kind.message);
    }
  }

  return {
    colliders,
    wallFaces,
    doors,
    lighting,
    props: look.props,
    dispose: () => {
      for (const mesh of meshes) mesh.dispose();
    },
  };
}
