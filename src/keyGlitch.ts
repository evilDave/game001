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

/** A copy of the object drawn during a glitch, within the band. */
interface GlitchCopy {
  mesh: Mesh;
  material: StandardMaterial;
  /** For a fringe copy, which side it shifts to (-1 left, 1 right); 0 for the brightening. */
  side: number;
}

/**
 * Makes the object hiding the key glitch now and then (design decision 27), subtly: for a moment
 * a band across part of it flickers a little brighter, with a faint red and cyan fringe along its
 * edges, like a video tape's tracking line. It is stronger while the player looks straight at it.
 *
 * Both are copies of the object added on top of it: the brightening one in its own colours, drawn
 * exactly over it; the fringe ones coloured, shifted a little sideways and set just behind it, so
 * only the edge sticking out past it shows. The band is cut with the scene's clip planes, set only
 * while the copies draw.
 */
export class KeyGlitch {
  private mesh: Mesh | undefined;
  private copies: GlitchCopy[] = [];
  private untilGlitch = 0;
  /** Seconds left of the glitch under way (0 when none is). */
  private glitchLeft = 0;
  private untilStep = 0;
  /** The band the glitch shows in, metres above the floor; set each flicker. */
  private readonly bandTop = new Plane(0, 1, 0, 0);
  private readonly bandBottom = new Plane(0, -1, 0, 0);

  constructor(private readonly scene: Scene) {}

  /** Start glitching `prop` (the key's object), or nothing if it is undefined. */
  start(prop: Prop | undefined) {
    this.stop();
    if (!prop) return;
    this.mesh = prop.mesh;
    // Its own (vertex) colours, added on top: a share of them brightens it by that share. Drawn
    // exactly over the object, so nudged towards the eye so it is not hidden by it.
    const brighten = this.addCopy(prop.mesh, Color3.White(), true, 0);
    brighten.material.zOffset = -1;
    for (const fringe of KEY_CONFIG.glitch.fringe.copies) {
      this.addCopy(prop.mesh, Color3.FromHexString(fringe.color), false, fringe.side);
    }
    this.untilGlitch = this.gap();
    this.glitchLeft = 0;
  }

  /** Stop glitching and remove the copies (the object itself is left alone). */
  stop() {
    for (const copy of this.copies) {
      copy.mesh.dispose();
      copy.material.dispose();
    }
    this.copies = [];
    this.mesh = undefined;
    this.glitchLeft = 0;
  }

  /** Whether a glitch is under way. */
  get isGlitching(): boolean {
    return this.glitchLeft > 0;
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

  /** A copy of `object`, added on top of it in `color` (times its own colours if `ownColors`). */
  private addCopy(object: Mesh, color: Color3, ownColors: boolean, side: number): GlitchCopy {
    const mesh = object.clone('key-glitch');
    mesh.unfreezeWorldMatrix();
    mesh.isPickable = false;
    mesh.isVisible = false;
    mesh.useVertexColors = ownColors;
    const material = new StandardMaterial('key-glitch', this.scene);
    material.disableLighting = true;
    material.emissiveColor = color;
    material.alphaMode = Constants.ALPHA_ADD;
    mesh.material = material;
    mesh.onBeforeRenderObservable.add(() => {
      this.scene.clipPlane = this.bandTop;
      this.scene.clipPlane2 = this.bandBottom;
    });
    mesh.onAfterRenderObservable.add(() => {
      this.scene.clipPlane = null;
      this.scene.clipPlane2 = null;
    });
    const copy = { mesh, material, side };
    this.copies.push(copy);
    return copy;
  }

  /** One random state of the glitch. */
  private flicker(camera: Camera) {
    const mesh = this.mesh;
    if (!mesh) return;
    const { offChance, brightness, band, fringe } = KEY_CONFIG.glitch;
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

    // The fringe has a real width, so it looks thinner further away, but is capped up close.
    const shift = Math.min(
      fringe.widthMetres * boost,
      distance * Math.tan(Tools.ToRadians(fringe.maxWidthDegrees * boost)),
    );
    const behind = forward.scale(fringe.behindMetres);
    for (const copy of this.copies) {
      if (copy.side === 0) {
        copy.material.alpha = Math.min(1, brightness * boost);
      } else {
        copy.mesh.position = right.scale(copy.side * shift).addInPlace(behind);
        copy.material.alpha = Math.min(1, fringe.alpha * boost);
      }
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
