import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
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
  /** How it is turned, radians. */
  yaw: number;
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
 * the shape's colour times the level's lighting there, so no live lights are needed. Ordinary
 * objects are lightly worn (a few shared wear textures and dusty colours); a clean one, the fake
 * hiding the key, has neither.
 */
export class PropFactory {
  /** For clean objects: shows the vertex colours as they are. */
  private readonly material: StandardMaterial;
  /** For worn objects: the same, times a wear texture. */
  private readonly wornMaterials: StandardMaterial[];

  constructor(
    private readonly scene: Scene,
    private readonly theme: PropsTheme,
  ) {
    this.material = new StandardMaterial('prop', scene);
    this.material.specularColor = Color3.Black();
    // With no live lights, white emissive shows the vertex colours as they are.
    this.material.emissiveColor = Color3.White();
    this.wornMaterials = Array.from({ length: theme.wear.variants }, (_, i) => {
      const material = this.material.clone(`prop-worn-${i}`);
      // The texture is added to the emissive colour, so that is black and the texture is all of it.
      material.emissiveColor = Color3.Black();
      material.emissiveTexture = this.makeWearTexture(i);
      return material;
    });
  }

  /**
   * Build one object of `kind`, standing on the floor at (x, z), turned by yaw radians: lightly
   * worn, or spotless if `clean`.
   */
  create(
    kind: PropKind,
    x: number,
    z: number,
    yaw: number,
    lighting: BakedLighting,
    clean = false,
  ): Prop {
    const root = new TransformNode('prop-root', this.scene);
    root.position.set(x, 0, z);
    root.rotation.y = yaw;
    const parts = kind.parts.map((part) => {
      const mesh = createPart(this.scene, part, this.theme.cylinderSegments);
      mesh.parent = root;
      mesh.position.set(...part.positionMetres);
      const color = color3(part.color);
      this.bakeColors(mesh, clean ? color : this.dusty(color), lighting);
      return mesh;
    });

    const mesh = Mesh.MergeMeshes(parts, true, true);
    root.dispose();
    if (!mesh) throw new Error('Could not build an office object');
    mesh.name = 'prop';
    mesh.material = clean
      ? this.material
      : this.wornMaterials[Math.floor(Math.random() * this.wornMaterials.length)];
    mesh.freezeWorldMatrix();
    return { kind, mesh, x, z, yaw };
  }

  /** A colour a little greyed and dulled, as if dusty. */
  private dusty(color: Color3): Color3 {
    const { greyShare, brightness } = this.theme.wear.dust;
    const grey = (color.r + color.g + color.b) / 3;
    const dull = (c: number) => (c + (grey - c) * greyShare) * brightness;
    return new Color3(dull(color.r), dull(color.g), dull(color.b));
  }

  /** A wear texture: white (no change) with faint scratches and rubbed scuffs. */
  private makeWearTexture(index: number): DynamicTexture {
    const { textureSizePx: size, scratches, scuffs } = this.theme.wear;
    const texture = new DynamicTexture(`prop-wear-${index}`, size, this.scene, true);
    const ctx = texture.getContext();
    const between = (min: number, max: number) => min + Math.random() * (max - min);
    const count = (min: number, max: number) => Math.floor(between(min, max + 1));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    const scuffColor = color3(scuffs.color);
    for (let i = count(scuffs.minCount, scuffs.maxCount); i > 0; i--) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const radius = between(scuffs.minRadiusPx, scuffs.maxRadiusPx);
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      const rgb = `${scuffColor.r * 255}, ${scuffColor.g * 255}, ${scuffColor.b * 255}`;
      gradient.addColorStop(0, `rgba(${rgb}, ${scuffs.alpha})`);
      gradient.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    ctx.strokeStyle = scratches.color;
    ctx.globalAlpha = scratches.alpha;
    ctx.lineWidth = scratches.widthPx;
    for (let i = count(scratches.minCount, scratches.maxCount); i > 0; i--) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const length = between(scratches.minLengthPx, scratches.maxLengthPx);
      const angle = Math.random() * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    texture.update();
    return texture;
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
