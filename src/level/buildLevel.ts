import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { cellCenter, isFloor, type Level } from './level';
import {
  createCarpetTexture,
  createCeilingTexture,
  createWallWearTexture,
  createWallpaperTexture,
  type CornerKind,
  type WearFace,
} from '../textures';
import { color3 } from '../color';

/** Collects quads into a single mesh. */
class QuadMeshBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private uvs2: number[] = [];
  private indices: number[] = [];

  /**
   * corners go around the quad's edge; uv gives the texture coordinate of each corner, and uv2
   * an optional second set (give it for every quad of a mesh or for none).
   */
  add(corners: Vector3[], normal: Vector3, uv: [number, number][], uv2?: [number, number][]) {
    const base = this.positions.length / 3;
    corners.forEach((c, i) => {
      this.positions.push(c.x, c.y, c.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.uvs.push(uv[i][0], uv[i][1]);
      if (uv2) this.uvs2.push(uv2[i][0], uv2[i][1]);
    });
    // Babylon treats a triangle as front-facing when (b - a) x (c - a) points away from the
    // normal; pick the winding that makes the face look along `normal`.
    const cross = Vector3.Cross(corners[1].subtract(corners[0]), corners[2].subtract(corners[0]));
    if (Vector3.Dot(cross, normal) < 0) {
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    } else {
      this.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }

  build(name: string, scene: Scene): Mesh {
    const mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = this.normals;
    data.uvs = this.uvs;
    if (this.uvs2.length > 0) data.uvs2 = this.uvs2;
    data.indices = this.indices;
    data.applyToMesh(mesh);
    mesh.freezeWorldMatrix();
    return mesh;
  }
}

function surfaceMaterial(name: string, texture: BaseTexture, scene: Scene, lights: number) {
  const material = new StandardMaterial(name, scene);
  material.diffuseTexture = texture;
  material.specularColor = Color3.Black();
  material.maxSimultaneousLights = lights;
  return material;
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

export interface BuiltLevel {
  /** Meshes the player collides with. */
  colliders: Mesh[];
  /** Every wall face, in no particular order. */
  wallFaces: WallFace[];
}

/** Turn a parsed level into meshes and lights in the scene. */
export function buildLevel(scene: Scene, level: Level): BuiltLevel {
  const { cellSize: s, ceilingHeight: h } = level;
  const floor = new QuadMeshBuilder();
  const ceiling = new QuadMeshBuilder();
  const walls = new QuadMeshBuilder();
  const wallFaces: { corners: Vector3[]; normal: Vector3; uv: [number, number][] }[] = [];
  const wearFaces: WearFace[] = [];

  const up = new Vector3(0, 1, 0);
  const down = new Vector3(0, -1, 0);
  const { lighting, textures } = level.theme;
  const fm = textures.carpet.metresPerRepeat;
  const cm = textures.ceiling.metresPerRepeat;
  const wm = textures.wallpaper.metresPerRepeat;

  for (let row = 0; row < level.rows; row++) {
    for (let col = 0; col < level.cols; col++) {
      if (!isFloor(level, col, row)) continue;

      // Cell bounds in world space (north = +z).
      const x0 = col * s;
      const x1 = x0 + s;
      const z0 = (level.rows - row - 1) * s;
      const z1 = z0 + s;

      floor.add(
        [
          new Vector3(x0, 0, z0),
          new Vector3(x1, 0, z0),
          new Vector3(x1, 0, z1),
          new Vector3(x0, 0, z1),
        ],
        up,
        [
          [x0 / fm, z0 / fm],
          [x1 / fm, z0 / fm],
          [x1 / fm, z1 / fm],
          [x0 / fm, z1 / fm],
        ],
      );
      ceiling.add(
        [
          new Vector3(x0, h, z0),
          new Vector3(x1, h, z0),
          new Vector3(x1, h, z1),
          new Vector3(x0, h, z1),
        ],
        down,
        [
          [x0 / cm, z0 / cm],
          [x1 / cm, z0 / cm],
          [x1 / cm, z1 / cm],
          [x0 / cm, z1 / cm],
        ],
      );

      // A wall face on each side that borders a non-floor cell, facing into this cell.
      // Each edge runs from (ax, az) to (bx, az|bz); u runs along the edge, v up the wall.
      // `out` steps through the wall, `along` steps from a towards b (in grid columns and rows).
      const sides: { a: number[]; b: number[]; n: Vector3; out: Step; along: Step }[] = [
        { a: [x0, z1], b: [x1, z1], n: new Vector3(0, 0, -1), out: [0, -1], along: [1, 0] },
        { a: [x1, z0], b: [x0, z0], n: new Vector3(0, 0, 1), out: [0, 1], along: [-1, 0] },
        { a: [x1, z1], b: [x1, z0], n: new Vector3(-1, 0, 0), out: [1, 0], along: [0, 1] },
        { a: [x0, z0], b: [x0, z1], n: new Vector3(1, 0, 0), out: [-1, 0], along: [0, -1] },
      ];
      for (const { a, b, n, out, along } of sides) {
        if (isFloor(level, col + out[0], row + out[1])) continue;
        // Distance along the wall in world units, so wallpaper lines up between cells.
        const ua = (n.x !== 0 ? a[1] : a[0]) / wm;
        const ub = (n.x !== 0 ? b[1] : b[0]) / wm;
        wallFaces.push({
          corners: [
            new Vector3(a[0], 0, a[1]),
            new Vector3(b[0], 0, b[1]),
            new Vector3(b[0], h, b[1]),
            new Vector3(a[0], h, a[1]),
          ],
          normal: n,
          uv: [
            [ua, 0],
            [ub, 0],
            [ub, h / wm],
            [ua, h / wm],
          ],
        });
        const alongAxis = n.x !== 0 ? 1 : 0;
        const back: Step = [-along[0], -along[1]];
        wearFaces.push({
          lengthMetres: s,
          heightMetres: h,
          axis: alongAxis,
          alongStart: a[alongAxis],
          alongSign: Math.sign(b[alongAxis] - a[alongAxis]),
          line: a[1 - alongAxis],
          corners: [cornerAt(level, col, row, back, out), cornerAt(level, col, row, along, out)],
        });
      }
    }
  }

  const wear = createWallWearTexture(scene, textures.wallWear, wearFaces);
  wallFaces.forEach(({ corners, normal, uv }, i) => {
    const { u0, v0, u1, v1 } = wear.rects[i];
    walls.add(corners, normal, uv, [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ]);
  });

  // Lights: an emissive panel in the ceiling plus a point light just below it.
  const panels = new QuadMeshBuilder();
  for (const position of level.lights) {
    const { x, z } = cellCenter(level, position);
    const y = h - lighting.panel.ceilingGapMetres;
    const hx = lighting.panel.widthMetres / 2;
    const hz = lighting.panel.lengthMetres / 2;
    panels.add(
      [
        new Vector3(x - hx, y, z - hz),
        new Vector3(x + hx, y, z - hz),
        new Vector3(x + hx, y, z + hz),
        new Vector3(x - hx, y, z + hz),
      ],
      down,
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    );
    const light = new PointLight(
      `light-${position.col}-${position.row}`,
      new Vector3(x, h - lighting.point.dropBelowCeilingMetres, z),
      scene,
    );
    light.diffuse = color3(lighting.point.color);
    light.specular = Color3.Black();
    light.intensity = lighting.point.intensity;
    light.range = lighting.point.rangeMetres;
  }

  // Soft fill light so nothing is pitch black between the panels.
  const fill = new HemisphericLight('fill', up, scene);
  fill.diffuse = color3(lighting.fill.skyColor);
  fill.groundColor = color3(lighting.fill.groundColor);
  fill.specular = Color3.Black();
  fill.intensity = lighting.fill.intensity;

  const lightCount = level.lights.length + 1;
  const floorMesh = floor.build('floor', scene);
  floorMesh.material = surfaceMaterial(
    'carpet',
    createCarpetTexture(scene, textures.carpet),
    scene,
    lightCount,
  );
  const ceilingMesh = ceiling.build('ceiling', scene);
  ceilingMesh.material = surfaceMaterial(
    'ceiling',
    createCeilingTexture(scene, textures.ceiling),
    scene,
    lightCount,
  );
  const wallMesh = walls.build('walls', scene);
  const wallMaterial = surfaceMaterial(
    'wallpaper',
    createWallpaperTexture(scene, textures.wallpaper),
    scene,
    lightCount,
  );
  // The ambient texture multiplies the lit colour, so the wear darkens and tints the wallpaper.
  wallMaterial.ambientTexture = wear.texture;
  wallMesh.material = wallMaterial;
  wallMesh.checkCollisions = true;

  const panelMesh = panels.build('light-panels', scene);
  const panelMaterial = new StandardMaterial('light-panel', scene);
  panelMaterial.disableLighting = true;
  panelMaterial.emissiveColor = color3(lighting.panel.color);
  panelMesh.material = panelMaterial;

  return {
    colliders: [wallMesh],
    wallFaces: wallFaces.map(({ corners, normal }) => ({
      floorCenter: Vector3.Center(corners[0], corners[1]),
      normal,
    })),
  };
}
