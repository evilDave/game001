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

/** One coloured copy of the object that makes up the fringe. */
interface FringeCopy {
  mesh: Mesh;
  material: StandardMaterial;
  /** Which side it shifts to: -1 left, 1 right. */
  side: number;
}

/**
 * Makes the object hiding the key glitch now and then (design decision 27), subtly: for a moment
 * a thin red and cyan fringe flickers along its edges, only within a narrow band across part of
 * it, like a video tape's tracking line. It is stronger while the player looks straight at it.
 *
 * The fringe is coloured copies of the object, shifted a little sideways and set just behind it,
 * so the object hides all of them but the edge that sticks out; the band is cut with the scene's
 * clip planes, set only while the copies draw.
 */
export class KeyGlitch {
  private mesh: Mesh | undefined;
  private copies: FringeCopy[] = [];
  private untilGlitch = 0;
  /** Seconds left of the glitch under way (0 when none is). */
  private glitchLeft = 0;
  private untilStep = 0;
  /** The band the fringe shows in, metres above the floor; set each flicker. */
  private readonly bandTop = new Plane(0, 1, 0, 0);
  private readonly bandBottom = new Plane(0, -1, 0, 0);

  constructor(private readonly scene: Scene) {}

  /** Start glitching `prop` (the key's object), or nothing if it is undefined. */
  start(prop: Prop | undefined) {
    this.stop();
    if (!prop) return;
    const { fringe } = KEY_CONFIG.glitch;
    const mesh = prop.mesh;
    this.mesh = mesh;
    for (const copy of fringe.copies) {
      const ghost = mesh.clone('key-fringe');
      ghost.unfreezeWorldMatrix();
      ghost.useVertexColors = false;
      ghost.isPickable = false;
      ghost.isVisible = false;
      const material = new StandardMaterial('key-fringe', this.scene);
      material.disableLighting = true;
      material.emissiveColor = Color3.FromHexString(copy.color);
      material.alphaMode = Constants.ALPHA_ADD;
      ghost.material = material;
      // The band: clip planes only while this copy draws.
      ghost.onBeforeRenderObservable.add(() => {
        this.scene.clipPlane = this.bandTop;
        this.scene.clipPlane2 = this.bandBottom;
      });
      ghost.onAfterRenderObservable.add(() => {
        this.scene.clipPlane = null;
        this.scene.clipPlane2 = null;
      });
      this.copies.push({ mesh: ghost, material, side: copy.side });
    }
    this.untilGlitch = this.gap();
    this.glitchLeft = 0;
  }

  /** Stop glitching and remove the fringe (the object itself is left alone). */
  stop() {
    for (const copy of this.copies) {
      copy.mesh.dispose();
      copy.material.dispose();
    }
    this.copies = [];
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
    const { offChance, fringe, band } = KEY_CONFIG.glitch;
    if (Math.random() < offChance) {
      this.show(false);
      return;
    }

    const box = mesh.getBoundingInfo().boundingBox;
    const toObject = box.centerWorld.subtract(camera.globalPosition);
    const distance = toObject.length();
    const forward = camera.getDirection(Vector3.Forward());
    const right = camera.getDirection(Vector3.Right());
    const boost = this.lookBoost(forward, toObject);

    // The band: a random slice of the object's height.
    const bottom = box.minimumWorld.y;
    const height = box.maximumWorld.y - bottom;
    const bandHeight = Math.min(height, height * band.heightShare * boost);
    const bandBottom = bottom + Math.random() * (height - bandHeight);
    // A clip plane cuts away where a*x + b*y + c*z + d > 0.
    this.bandTop.d = -(bandBottom + bandHeight);
    this.bandBottom.d = bandBottom;

    // A real width, so it looks thinner further away, but never thicker on screen than the cap.
    const shift = Math.min(
      fringe.widthMetres * boost,
      distance * Math.tan(Tools.ToRadians(fringe.maxWidthDegrees * boost)),
    );
    const behind = forward.scale(fringe.behindMetres);
    for (const copy of this.copies) {
      copy.mesh.position = right.scale(copy.side * shift).addInPlace(behind);
      copy.material.alpha = Math.min(1, fringe.alpha * boost);
    }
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
    for (const copy of this.copies) copy.mesh.isVisible = visible;
  }

  /** Quiet time before the next glitch, seconds. */
  private gap(): number {
    const { minGapSeconds, maxGapSeconds } = KEY_CONFIG.glitch;
    return minGapSeconds + Math.random() * (maxGapSeconds - minGapSeconds);
  }
}
