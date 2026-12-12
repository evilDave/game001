import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Ray } from '@babylonjs/core/Culling/ray';
import type { ExitDoorTheme } from './config/theme';
import type { WallFace } from './level/buildLevel';
import { color3 } from './color';

/** Drawn after everything else, with the depth cleared first, so it shows through walls. */
const THROUGH_WALLS_RENDERING_GROUP = 1;

/** A white texture whose opacity fades from the middle outwards, for the glow. */
function createGlowTexture(scene: Scene, glow: ExitDoorTheme['glow']): DynamicTexture {
  const size = glow.textureResolution;
  const texture = new DynamicTexture('exit-glow', size, scene, true);
  const ctx = texture.getContext();
  const image = ctx.getImageData(0, 0, size, size);
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - half, y + 0.5 - half) / half;
      const i = (y * size + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
      image.data[i + 3] = 255 * Math.pow(Math.max(0, 1 - r), glow.falloffPower);
    }
  }
  ctx.putImageData(image, 0, 0);
  texture.update();
  texture.hasAlpha = true;
  return texture;
}

/**
 * The way out: a narrow, door-height crack of light on a wall. While walls hide it, a soft glow
 * shows through them at its place. Both keep a minimum size on screen, however far away.
 */
export class ExitDoor {
  /** Where the crack stands, on the floor (world space). */
  readonly floorPosition: Vector3;
  private readonly root: TransformNode;
  private readonly crack: Mesh;
  private readonly glow: Mesh;
  private readonly glowMaterial: StandardMaterial;
  private readonly center: Vector3;
  /** How visible the glow is now, 0 to 1. */
  private glowAmount = 0;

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

    // A thin slab standing against the wall: width along the wall, depth out from it.
    this.crack = CreateBox(
      'exit-crack',
      { width: theme.widthMetres, height: theme.heightMetres, depth: theme.wallGapMetres },
      scene,
    );
    this.crack.parent = this.root;
    this.crack.isPickable = false;
    const crackMaterial = new StandardMaterial('exit-crack', scene);
    crackMaterial.disableLighting = true;
    crackMaterial.emissiveColor = color3(theme.color);
    this.crack.material = crackMaterial;

    const { glow } = theme;
    this.glow = CreatePlane(
      'exit-glow',
      { width: glow.widthMetres, height: glow.heightMetres },
      scene,
    );
    this.glow.position.copyFrom(this.center);
    this.glow.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.glow.renderingGroupId = THROUGH_WALLS_RENDERING_GROUP;
    this.glow.isPickable = false;
    this.glowMaterial = new StandardMaterial('exit-glow', scene);
    this.glowMaterial.disableLighting = true;
    this.glowMaterial.emissiveColor = color3(glow.color);
    this.glowMaterial.opacityTexture = createGlowTexture(scene, glow);
    this.glowMaterial.disableDepthWrite = true;
    this.glowMaterial.backFaceCulling = false;
    this.glow.material = this.glowMaterial;
    this.glow.isVisible = false;
  }

  /** Advance by dt seconds: fade the glow, and keep the crack and glow big enough to see. */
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
    const step = dt / this.theme.glow.fadeSeconds;
    this.glowAmount = Math.min(1, Math.max(0, this.glowAmount + (hidden ? step : -step)));
    this.glowMaterial.alpha = this.theme.glow.opacity * this.glowAmount;
    this.glow.isVisible = this.glowAmount > 0;

    // Size on screen of one metre at this distance (camera.fov is the vertical field of view).
    const pixelsPerMetre =
      this.scene.getEngine().getRenderHeight() / (2 * distance * Math.tan(camera.fov / 2));
    this.crack.scaling.x = Math.max(
      1,
      this.theme.minWidthPixels / (this.theme.widthMetres * pixelsPerMetre),
    );
    this.glow.scaling.setAll(
      Math.max(
        1,
        this.theme.glow.minHeightPixels / (this.theme.glow.heightMetres * pixelsPerMetre),
      ),
    );
  }

  dispose() {
    this.root.dispose(false, true);
    this.glow.dispose(false, true);
  }
}
