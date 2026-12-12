import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { PropKind, PropsTheme } from './config/theme';
import { color3 } from './color';

/** An office object in the scene, built from the simple shapes its kind lists. */
export interface Prop {
  kind: PropKind;
  root: TransformNode;
  /** The meshes it is made of, for aiming at it. */
  meshes: Mesh[];
}

/** Builds office objects, sharing one material per colour. */
export class PropFactory {
  private readonly materials = new Map<string, StandardMaterial>();

  constructor(
    private readonly scene: Scene,
    private readonly theme: PropsTheme,
  ) {}

  /** Build one object of `kind`, standing on the floor at (x, z), turned by yaw radians. */
  create(kind: PropKind, x: number, z: number, yaw: number): Prop {
    const root = new TransformNode('prop', this.scene);
    root.position.set(x, 0, z);
    root.rotation.y = yaw;
    const meshes = kind.parts.map((part) => {
      const mesh =
        part.shape === 'box'
          ? CreateBox(
              'prop-part',
              {
                width: part.sizeMetres[0],
                height: part.sizeMetres[1],
                depth: part.sizeMetres[2],
              },
              this.scene,
            )
          : CreateCylinder(
              'prop-part',
              {
                diameterTop: part.diameterTopMetres,
                diameterBottom: part.diameterBottomMetres,
                height: part.heightMetres,
                tessellation: this.theme.cylinderSegments,
              },
              this.scene,
            );
      mesh.parent = root;
      mesh.position.set(...part.positionMetres);
      mesh.material = this.material(part.color);
      return mesh;
    });
    return { kind, root, meshes };
  }

  private material(color: string): StandardMaterial {
    let material = this.materials.get(color);
    if (!material) {
      material = new StandardMaterial(`prop-${color}`, this.scene);
      material.diffuseColor = color3(color);
      material.specularColor = Color3.Black();
      // Lit by every ceiling light, like the walls and floor.
      material.maxSimultaneousLights = this.scene.lights.length;
      this.materials.set(color, material);
    }
    return material;
  }
}
