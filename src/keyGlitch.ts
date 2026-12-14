import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Tools } from '@babylonjs/core/Misc/tools';
import { Constants } from '@babylonjs/core/Engines/constants';
import { KEY_CONFIG } from './config/key';
import type { Prop } from './props';

/**
 * Makes the object hiding the key glitch now and then (design decision 27), subtly: for a moment
 * a narrow band across part of it flickers a little brighter, like a video tape's tracking line.
 * It is stronger while the player looks straight at it.
 *
 * The brightening is a copy of the object drawn over it, adding a share of its own colours; the
 * band is cut with the scene's clip planes, set only while the copy draws.
 */
export class KeyGlitch {
  private mesh: Mesh | undefined;
  private copy: Mesh | undefined;
  private copyMaterial: StandardMaterial | undefined;
  private untilGlitch = 0;
  /** Seconds left of the glitch under way (0 when none is). */
  private glitchLeft = 0;
  private untilStep = 0;
  /** The band the brightening shows in, metres above the floor; set each flicker. */
  private readonly bandTop = new Plane(0, 1, 0, 0);
  private readonly bandBottom = new Plane(0, -1, 0, 0);

  constructor(private readonly scene: Scene) {}

  /** Start glitching `prop` (the key's object), or nothing if it is undefined. */
  start(prop: Prop | undefined) {
    this.stop();
    if (!prop) return;
    const mesh = prop.mesh;
    this.mesh = mesh;
    const copy = mesh.clone('key-glitch');
    copy.isPickable = false;
    copy.isVisible = false;
    // Its own (vertex) colours, added on top: a share of them brightens it by that share.
    const material = new StandardMaterial('key-glitch', this.scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.alphaMode = Constants.ALPHA_ADD;
    // Drawn exactly over the object: nudged towards the eye so it is not hidden by it.
    material.zOffset = -1;
    copy.material = material;
    copy.onBeforeRenderObservable.add(() => {
      this.scene.clipPlane = this.bandTop;
      this.scene.clipPlane2 = this.bandBottom;
    });
    copy.onAfterRenderObservable.add(() => {
      this.scene.clipPlane = null;
      this.scene.clipPlane2 = null;
    });
    this.copy = copy;
    this.copyMaterial = material;
    this.untilGlitch = this.gap();
    this.glitchLeft = 0;
  }

  /** Stop glitching and remove the copy (the object itself is left alone). */
  stop() {
    this.copy?.dispose();
    this.copyMaterial?.dispose();
    this.copy = undefined;
    this.copyMaterial = undefined;
    this.mesh = undefined;
    this.glitchLeft = 0;
  }

  /** Glitch at the next update, instead of waiting (for testing). */
  glitchNow() {
    if (this.glitchLeft <= 0) this.untilGlitch = 0;
  }

  /** Advance by dt seconds, seen through `camera`. Returns true when a glitch starts. */
  update(dt: number, camera: Camera): boolean {
    if (!this.mesh) return false;
    const { glitch } = KEY_CONFIG;
    if (this.glitchLeft > 0) {
      this.glitchLeft -= dt;
      if (this.glitchLeft <= 0) {
        this.show(false);
        return false;
      }
      this.untilStep -= dt;
      if (this.untilStep <= 0) {
        this.untilStep = glitch.stepSeconds;
        this.flicker(camera);
      }
      return false;
    }
    this.untilGlitch -= dt;
    if (this.untilGlitch > 0) return false;
    this.untilGlitch = this.gap();
    this.glitchLeft = glitch.durationSeconds;
    this.untilStep = glitch.stepSeconds;
    this.flicker(camera);
    return true;
  }

  /** One random state of the glitch. */
  private flicker(camera: Camera) {
    const mesh = this.mesh;
    if (!mesh) return;
    const { offChance, brightness, band } = KEY_CONFIG.glitch;
    if (Math.random() < offChance) {
      this.show(false);
      return;
    }

    const box = mesh.getBoundingInfo().boundingBox;
    const toObject = box.centerWorld.subtract(camera.globalPosition);
    const boost = this.lookBoost(camera.getDirection(Vector3.Forward()), toObject);

    // The band: a random slice of the object's height.
    const bottom = box.minimumWorld.y;
    const height = box.maximumWorld.y - bottom;
    const bandHeight = Math.min(height, height * band.heightShare * boost);
    const bandBottom = bottom + Math.random() * (height - bandHeight);
    // A clip plane cuts away where a*x + b*y + c*z + d > 0.
    this.bandTop.d = -(bandBottom + bandHeight);
    this.bandBottom.d = bandBottom;
    if (this.copyMaterial) this.copyMaterial.alpha = Math.min(1, brightness * boost);
    this.show(true);
  }

  /** How much stronger the glitch is for how straight the player looks at the object: 1 to boost. */
  private lookBoost(forward: Vector3, toObject: Vector3): number {
    const { boost, fullDegrees, noneDegrees } = KEY_CONFIG.glitch.lookingAt;
    const cos = Vector3.Dot(forward, toObject.normalizeToNew());
    const angle = Tools.ToDegrees(Math.acos(Math.max(-1, Math.min(1, cos))));
    const share = Math.max(0, Math.min(1, (noneDegrees - angle) / (noneDegrees - fullDegrees)));
    return 1 + (boost - 1) * share;
  }

  private show(visible: boolean) {
    if (this.copy) this.copy.isVisible = visible;
  }

  /** Quiet time before the next glitch, seconds. */
  private gap(): number {
    const { minGapSeconds, maxGapSeconds } = KEY_CONFIG.glitch;
    return minGapSeconds + Math.random() * (maxGapSeconds - minGapSeconds);
  }
}
