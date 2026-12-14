import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Constants } from '@babylonjs/core/Engines/constants';
import { KEY_CONFIG } from './config/key';
import type { Prop } from './props';

/**
 * Makes the object hiding the key glitch now and then, like a bad video tape: it jumps about,
 * splits into red, green and blue ghost copies, flashes odd colours and blinks out, for a moment.
 */
export class KeyGlitch {
  private mesh: Mesh | undefined;
  /** The key object's own copy of the shared object material, so flashes tint only it. */
  private material: StandardMaterial | undefined;
  /** The shared object material it had before, put back when glitching stops. */
  private sharedMaterial: Material | null = null;
  private ghosts: Mesh[] = [];
  private ghostMaterials: Material[] = [];
  private untilGlitch = 0;
  /** Seconds left of the glitch under way (0 when none is). */
  private glitchLeft = 0;
  private untilStep = 0;

  constructor(private readonly scene: Scene) {}

  /** Start glitching `prop` (the key's object), or nothing if it is undefined. */
  start(prop: Prop | undefined) {
    this.stop();
    if (!prop) return;
    const { glitch } = KEY_CONFIG;
    const mesh = prop.mesh;
    this.mesh = mesh;
    mesh.unfreezeWorldMatrix();
    const shared = mesh.material;
    this.sharedMaterial = shared;
    if (shared instanceof StandardMaterial) {
      this.material = shared.clone('key-object');
      mesh.material = this.material;
    }
    for (const ghost of glitch.ghosts) {
      const copy = mesh.clone('key-ghost');
      copy.unfreezeWorldMatrix();
      copy.useVertexColors = false;
      copy.isPickable = false;
      copy.isVisible = false;
      const material = new StandardMaterial('key-ghost', this.scene);
      material.disableLighting = true;
      material.emissiveColor = Color3.FromHexString(ghost.color);
      material.alpha = glitch.ghostAlpha;
      material.alphaMode = Constants.ALPHA_ADD;
      copy.material = material;
      this.ghosts.push(copy);
      this.ghostMaterials.push(material);
    }
    this.untilGlitch = this.gap();
    this.glitchLeft = 0;
  }

  /** Stop glitching, remove the ghosts and leave the object looking ordinary. */
  stop() {
    this.settle();
    if (this.mesh && !this.mesh.isDisposed()) this.mesh.material = this.sharedMaterial;
    for (const ghost of this.ghosts) ghost.dispose();
    for (const material of this.ghostMaterials) material.dispose();
    this.ghosts = [];
    this.ghostMaterials = [];
    this.material?.dispose();
    this.material = undefined;
    this.mesh = undefined;
    this.glitchLeft = 0;
  }

  /**
   * Advance by dt seconds, with the viewer facing yawRadians (ghosts split across the view).
   * Returns true when a glitch starts.
   */
  update(dt: number, yawRadians: number): boolean {
    if (!this.mesh) return false;
    const { glitch } = KEY_CONFIG;
    if (this.glitchLeft > 0) {
      this.glitchLeft -= dt;
      if (this.glitchLeft <= 0) {
        this.settle();
        return false;
      }
      this.untilStep -= dt;
      if (this.untilStep <= 0) {
        this.untilStep = glitch.stepSeconds;
        this.jump(yawRadians);
      }
      return false;
    }
    this.untilGlitch -= dt;
    if (this.untilGlitch > 0) return false;
    this.untilGlitch = this.gap();
    this.glitchLeft = glitch.durationSeconds;
    this.untilStep = glitch.stepSeconds;
    for (const ghost of this.ghosts) ghost.isVisible = true;
    for (const material of this.ghostMaterials) material.alpha = glitch.ghostAlpha;
    this.jump(yawRadians);
    return true;
  }

  /** Glitch at the next update, instead of waiting (for testing). */
  glitchNow() {
    if (this.glitchLeft <= 0) this.untilGlitch = 0;
  }

  /** One random state of the glitch. */
  private jump(yawRadians: number) {
    const mesh = this.mesh;
    if (!mesh) return;
    const { glitch } = KEY_CONFIG;
    // Across the view: the viewer's right.
    const right = new Vector3(Math.cos(yawRadians), 0, -Math.sin(yawRadians));
    const jitter = () => (Math.random() * 2 - 1) * glitch.jitterMetres;
    mesh.position = right.scale(jitter());
    mesh.isVisible = Math.random() >= glitch.hideChance;
    if (this.material) {
      const flash = Math.random() < glitch.flashChance;
      const color = glitch.flashColors[Math.floor(Math.random() * glitch.flashColors.length)];
      this.material.emissiveColor = flash ? Color3.FromHexString(color) : Color3.White();
    }
    glitch.ghosts.forEach((ghost, i) => {
      const copy = this.ghosts[i];
      if (!copy) return;
      copy.position = right.scale(ghost.rightMetres + jitter());
      copy.position.y = ghost.upMetres;
    });
  }

  /** Back to looking like an ordinary object. */
  private settle() {
    if (!this.mesh) return;
    this.mesh.position = Vector3.Zero();
    this.mesh.isVisible = true;
    if (this.material) this.material.emissiveColor = Color3.White();
    for (const ghost of this.ghosts) ghost.isVisible = false;
  }

  /** Quiet time before the next glitch, seconds. */
  private gap(): number {
    const { minGapSeconds, maxGapSeconds } = KEY_CONFIG.glitch;
    return minGapSeconds + Math.random() * (maxGapSeconds - minGapSeconds);
  }
}
