import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { PropKind, PropPart, PropsTheme } from './config/theme';
import type { BakedLighting } from './level/lighting';
import { color3 } from './color';

/** An office object in the scene, built from the simple shapes its kind lists. */
export interface Prop {
  kind: PropKind;
  /** The whole object as one mesh, for aiming at it. */
  mesh: Mesh;
  /** Where it stands on the floor, metres. */
  x: number;
  z: number;
}

/** One simple shape, centred on the origin (move it to part.positionMetres yourself). */
export function createPart(scene: Scene, part: PropPart, cylinderSegments: number): Mesh {
  return part.shape === 'box'
    ? CreateBox(
        'part',
        { width: part.sizeMetres[0], height: part.sizeMetres[1], depth: part.sizeMetres[2] },
        scene,
      )
    : CreateCylinder(
        'part',
        {
          diameterTop: part.diameterTopMetres,
          diameterBottom: part.diameterBottomMetres,
          height: part.heightMetres,
          tessellation: cylinderSegments,
        },
        scene,
      );
}

/**
 * Builds office objects. Each object's shapes are merged into one mesh whose vertex colours are
 * the shape's colour times the level's lighting there, so every object shares one material and
 * no live lights are needed.
 */
export class PropFactory {
  private readonly material: StandardMaterial;

  constructor(
    private readonly scene: Scene,
    private readonly theme: PropsTheme,
  ) {
    this.material = new StandardMaterial('prop', scene);
    this.material.specularColor = Color3.Black();
    // With no live lights, white emissive shows the vertex colours as they are.
    this.material.emissiveColor = Color3.White();
  }

  /** Build one object of `kind`, standing on the floor at (x, z), turned by yaw radians. */
  create(kind: PropKind, x: number, z: number, yaw: number, lighting: BakedLighting): Prop {
    const root = new TransformNode('prop-root', this.scene);
    root.position.set(x, 0, z);
    root.rotation.y = yaw;
    const parts = kind.parts.map((part) => {
      const mesh = createPart(this.scene, part, this.theme.cylinderSegments);
      mesh.parent = root;
      mesh.position.set(...part.positionMetres);
      this.bakeColors(mesh, color3(part.color), lighting);
      return mesh;
    });

    const mesh = Mesh.MergeMeshes(parts, true, true);
    root.dispose();
    if (!mesh) throw new Error('Could not build an office object');
    mesh.name = 'prop';
    mesh.material = this.material;
    mesh.freezeWorldMatrix();
    return { kind, mesh, x, z };
  }

  /** Make `prop` look brighter by `factor` (1 leaves it as it is). */
  brighten(prop: Prop, factor: number) {
    const colors = prop.mesh.getVerticesData(VertexBuffer.ColorKind);
    if (!colors) return;
    // Every fourth value is alpha, which stays as it is.
    const brighter = colors.map((value, i) => (i % 4 === 3 ? value : value * factor));
    prop.mesh.setVerticesData(VertexBuffer.ColorKind, brighter);
  }

  /** Colour each vertex: the shape's colour times the light falling on it. */
  private bakeColors(mesh: Mesh, color: Color3, lighting: BakedLighting) {
    const world = mesh.computeWorldMatrix(true);
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind) ?? [];
    const normals = mesh.getVerticesData(VertexBuffer.NormalKind) ?? [];
    const colors: number[] = [];
    for (let i = 0; i < positions.length; i += 3) {
      const p = Vector3.TransformCoordinates(
        new Vector3(positions[i], positions[i + 1], positions[i + 2]),
        world,
      );
      const n = Vector3.TransformNormal(
        new Vector3(normals[i], normals[i + 1], normals[i + 2]),
        world,
      ).normalize();
      const [r, g, b] = lighting.at(p.x, p.y, p.z, n.x, n.y, n.z);
      colors.push(color.r * r, color.g * g, color.b * b, 1);
    }
    mesh.setVerticesData(VertexBuffer.ColorKind, colors);
  }
}
