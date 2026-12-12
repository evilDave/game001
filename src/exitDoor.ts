import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Ray } from '@babylonjs/core/Culling/ray';
import type { ExitDoorTheme } from './config/theme';
import type { WallFace } from './level/buildLevel';
import { color3 } from './color';

/** Drawn after everything else, with the depth cleared first, so it shows through walls. */
const THROUGH_WALLS_RENDERING_GROUP = 1;

/**
 * The way out: a narrow, door-height crack of light on a wall. While walls hide it, a dimmer copy
 * of the crack shows through them at its place. Both keep a minimum width on screen, however far
 * away.
 */
export class ExitDoor {
  /** Where the crack stands, on the floor (world space). */
  readonly floorPosition: Vector3;
  private readonly root: TransformNode;
  private readonly crack: Mesh;
  /** The dimmer copy seen through walls. */
  private readonly ghost: Mesh;
  private readonly ghostMaterial: StandardMaterial;
  private readonly center: Vector3;
  /** How visible the copy seen through walls is now, 0 to 1. */
  private ghostAmount = 0;

  constructor(
    private readonly scene: Scene,
    private readonly theme: ExitDoorTheme,
    face: WallFace,
    private readonly walls: Mesh[],
  ) {
    this.floorPosition = face.floorCenter.add(face.normal.scale(theme.wallGapMetres / 2));
    this.center = this.floorPosition.add(new Vector3(0, theme.heightMetres / 2, 0));

    this.root = new TransformNode('exit-door', scene);
    this.root.position.copyFrom(this.center);
    // Local z points out of the wall, so local x runs along it.
    this.root.rotation.y = Math.atan2(face.normal.x, face.normal.z);

    const color = color3(theme.color);
    const crackMaterial = new StandardMaterial('exit-crack', scene);
    crackMaterial.disableLighting = true;
    crackMaterial.emissiveColor = color;
    this.crack = this.createSlab('exit-crack', crackMaterial);

    this.ghostMaterial = new StandardMaterial('exit-crack-through-walls', scene);
    this.ghostMaterial.disableLighting = true;
    this.ghostMaterial.emissiveColor = color;
    this.ghostMaterial.disableDepthWrite = true;
    this.ghost = this.createSlab('exit-crack-through-walls', this.ghostMaterial);
    this.ghost.renderingGroupId = THROUGH_WALLS_RENDERING_GROUP;
    this.ghost.isVisible = false;
  }

  /** A thin slab standing against the wall: width along the wall, depth out from it. */
  private createSlab(name: string, material: StandardMaterial): Mesh {
    const slab = CreateBox(
      name,
      {
        width: this.theme.widthMetres,
        height: this.theme.heightMetres,
        depth: this.theme.wallGapMetres,
      },
      this.scene,
    );
    slab.parent = this.root;
    slab.isPickable = false;
    slab.material = material;
    return slab;
  }

  /** Advance by dt seconds: show the copy while walls hide the crack, and keep both visible. */
  update(dt: number, camera: Camera) {
    const eye = camera.globalPosition;
    const toCrack = this.center.subtract(eye);
    const distance = toCrack.length();

    const hit = this.scene.pickWithRay(
      new Ray(eye, toCrack.normalize(), distance),
      (mesh) => this.walls.includes(mesh as Mesh),
      true,
    );
    const hidden = hit?.hit ?? false;
    const { throughWalls } = this.theme;
    const step = dt / throughWalls.fadeSeconds;
    this.ghostAmount = Math.min(1, Math.max(0, this.ghostAmount + (hidden ? step : -step)));
    this.ghostMaterial.alpha = throughWalls.opacity * this.ghostAmount;
    this.ghost.isVisible = this.ghostAmount > 0;

    // Size on screen of one metre at this distance (camera.fov is the vertical field of view).
    const pixelsPerMetre =
      this.scene.getEngine().getRenderHeight() / (2 * distance * Math.tan(camera.fov / 2));
    const widen = Math.max(
      1,
      this.theme.minWidthPixels / (this.theme.widthMetres * pixelsPerMetre),
    );
    this.crack.scaling.x = widen;
    this.ghost.scaling.x = widen;
  }

  dispose() {
    this.root.dispose(false, true);
  }
}
