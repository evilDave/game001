import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Tools } from '@babylonjs/core/Misc/tools';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { CREATURE_CONFIG } from './config/creature';
import { color3 } from './color';

const rad = Tools.ToRadians;

/** Sides of the body: -1 is its left (-x), 1 its right. */
const SIDES = [-1, 1] as const;

/**
 * The creature's jointed body, built from thin shapes on a frame of joints. It faces +z; its
 * root stands on the floor under the middle of it. Legs swing from the hips with bent knees,
 * arms from the shoulders with bent elbows; the body leans far forward from the hips, and the
 * neck hangs down in front with the head at its end. Set a pose with pose().
 *
 * Every part has one flat colour and no lighting, so it looks the same everywhere.
 */
export class CreatureBody {
  /** Stands on the floor under the middle of the creature. Place and turn this. */
  readonly root: TransformNode;
  /** Holds everything; moved down so the feet stay on the floor as the legs spread. */
  private readonly frame: TransformNode;
  private readonly hips: { node: TransformNode; side: number }[] = [];
  private readonly shoulders: { node: TransformNode; side: number }[] = [];
  private readonly bodyMaterial: StandardMaterial;
  /** Height of the hips with the legs at rest, metres. */
  private readonly hipHeight: number;

  constructor(private readonly scene: Scene) {
    const cfg = CREATURE_CONFIG;
    const { legs, torso, ribs, arms, fingers, neck, head } = cfg.body;

    this.bodyMaterial = this.flatMaterial('creature', cfg.bodyColor);
    const faceMaterial = this.flatMaterial('creature-face', cfg.frown.color);

    this.root = new TransformNode('creature', scene);
    this.frame = new TransformNode('creature-frame', scene);
    this.frame.parent = this.root;

    // Legs: thigh leaning forward, shin back, so the foot is under the hip at rest.
    const halfKnee = rad(legs.kneeBendDegrees) / 2;
    this.hipHeight = (legs.thighLengthMetres + legs.shinLengthMetres) * Math.cos(halfKnee);
    for (const side of SIDES) {
      const hip = this.joint(this.frame, (side * legs.hipSpacingMetres) / 2, this.hipHeight, 0);
      this.limb(hip, legs.thighLengthMetres, legs.hipThicknessMetres, legs.kneeThicknessMetres);
      const knee = this.joint(hip, 0, -legs.thighLengthMetres, 0);
      knee.rotation.x = rad(legs.kneeBendDegrees);
      this.knob(knee, legs.kneeKnobMetres);
      this.limb(knee, legs.shinLengthMetres, legs.kneeThicknessMetres, legs.footThicknessMetres);
      this.hips.push({ node: hip, side });
    }

    // Body: leaning far forward from the hips, with ribs standing out around it.
    const lean = rad(torso.leanDegrees);
    const body = this.joint(this.frame, 0, this.hipHeight, 0);
    body.rotation.x = lean;
    const torsoMesh = CreateCylinder(
      'creature-torso',
      {
        height: torso.lengthMetres,
        diameterBottom: torso.hipThicknessMetres,
        diameterTop: torso.shoulderThicknessMetres,
        tessellation: cfg.cylinderSegments,
      },
      scene,
    );
    this.attach(torsoMesh, body, 0, torso.lengthMetres / 2, 0);
    for (let i = 0; i < ribs.count; i++) {
      const share = ribs.fromShare + ((ribs.toShare - ribs.fromShare) * i) / (ribs.count - 1);
      const thickness =
        torso.hipThicknessMetres +
        (torso.shoulderThicknessMetres - torso.hipThicknessMetres) * share;
      const rib = CreateTorus(
        'creature-rib',
        {
          diameter: thickness * (1 + ribs.standOutShare),
          thickness: ribs.thicknessMetres,
          tessellation: cfg.cylinderSegments * 2,
        },
        scene,
      );
      this.attach(rib, body, 0, torso.lengthMetres * share, 0);
    }

    const shoulderY = this.hipHeight + torso.lengthMetres * Math.cos(lean);
    const shoulderZ = torso.lengthMetres * Math.sin(lean);

    // Arms: hanging from the shoulders, elbows bent forward, long fingers fanned out.
    for (const side of SIDES) {
      const x = (side * arms.shoulderSpacingMetres) / 2;
      const shoulder = this.joint(this.frame, x, shoulderY, shoulderZ);
      this.limb(
        shoulder,
        arms.upperLengthMetres,
        arms.shoulderThicknessMetres,
        arms.elbowThicknessMetres,
      );
      const elbow = this.joint(shoulder, 0, -arms.upperLengthMetres, 0);
      elbow.rotation.x = -rad(arms.elbowBendDegrees);
      this.knob(elbow, arms.elbowKnobMetres);
      this.limb(elbow, arms.foreLengthMetres, arms.elbowThicknessMetres, arms.wristThicknessMetres);
      const wrist = this.joint(elbow, 0, -arms.foreLengthMetres, 0);
      for (let i = 0; i < fingers.count; i++) {
        const finger = this.joint(wrist, 0, 0, 0);
        finger.rotation.z = rad(fingers.spreadDegrees) * (i - (fingers.count - 1) / 2);
        finger.rotation.x = -rad(fingers.curlDegrees);
        this.limb(finger, fingers.lengthMetres, fingers.thicknessMetres, fingers.thicknessMetres);
      }
      this.shoulders.push({ node: shoulder, side });
    }

    // Neck hanging down in front, the head upright at its end, facing forward.
    const neckHang = rad(neck.hangDegrees);
    const neckNode = this.joint(this.frame, 0, shoulderY, shoulderZ);
    neckNode.rotation.x = -neckHang;
    this.limb(neckNode, neck.lengthMetres, neck.thicknessMetres, neck.thicknessMetres);
    const headNode = this.joint(neckNode, 0, -neck.lengthMetres, 0);
    headNode.rotation.x = neckHang;
    // A thin oval disc: a very short cylinder, stretched, turned to face forward. Before turning,
    // its local x is the width and local z the height.
    const headCentre = -head.heightMetres / 2;
    const headMesh = CreateCylinder(
      'creature-head',
      { height: head.thicknessMetres, diameter: 1, tessellation: head.edgeSegments },
      scene,
    );
    headMesh.scaling.set(head.widthMetres, 1, head.heightMetres);
    headMesh.rotation.x = Math.PI / 2;
    this.attach(headMesh, headNode, 0, headCentre, 0, this.gougedMaterial());
    const frown = this.createFrown(head.thicknessMetres / 2);
    this.attach(frown, headNode, 0, headCentre, 0, faceMaterial);

    // Centre it between the hips and the head, so it turns about its middle.
    const headZ = shoulderZ + neck.lengthMetres * Math.sin(neckHang);
    this.frame.position.z = -headZ / 2;

    this.root.setEnabled(false);
    this.pose(0);
  }

  /**
   * Pose the limbs: swing runs from -1 (left leg forward, right arm forward) to 1 (the
   * opposite), 0 being at rest. The whole body drops so the lower foot stays on the floor.
   */
  pose(swing: number) {
    const { legs, arms } = CREATURE_CONFIG.body;
    const { legSwingDegrees, armSwingDegrees } = CREATURE_CONFIG.walk;
    const halfKnee = rad(legs.kneeBendDegrees) / 2;
    const knee = rad(legs.kneeBendDegrees);

    let lowestReach = 0;
    for (const { node, side } of this.hips) {
      // Forward of straight down, radians.
      const thigh = halfKnee + rad(legSwingDegrees) * side * swing;
      node.rotation.x = -thigh;
      const reach =
        legs.thighLengthMetres * Math.cos(thigh) + legs.shinLengthMetres * Math.cos(thigh - knee);
      lowestReach = Math.max(lowestReach, reach);
    }
    this.frame.position.y = lowestReach - this.hipHeight;

    for (const { node, side } of this.shoulders) {
      node.rotation.x = -(rad(arms.hangDegrees) - rad(armSwingDegrees) * side * swing);
    }
  }

  /** The body's colour, with deep gouges drawn over it at random. */
  private gougedMaterial(): StandardMaterial {
    const cfg = CREATURE_CONFIG;
    const g = cfg.body.head.gouges;
    const size = g.textureSizePx;
    const texture = new DynamicTexture('creature-head', size, this.scene, true);
    const ctx = texture.getContext();
    ctx.fillStyle = cfg.bodyColor;
    ctx.fillRect(0, 0, size, size);
    const between = (min: number, max: number) => min + Math.random() * (max - min);

    const count = Math.floor(between(g.minCount, g.maxCount + 1));
    // Claw marks run roughly the same way.
    const baseTilt = rad(between(-g.maxTiltDegrees, g.maxTiltDegrees));
    for (let i = 0; i < count; i++) {
      const length = between(g.minLengthShare, g.maxLengthShare) * size;
      const width = between(g.minWidthPx, g.maxWidthPx);
      const tilt = baseTilt + rad(between(-g.tiltVariationDegrees, g.tiltVariationDegrees));
      const cx = between(g.edgeMarginShare, 1 - g.edgeMarginShare) * size;
      const cy = between(g.edgeMarginShare, 1 - g.edgeMarginShare) * size;
      const along = { x: Math.cos(tilt), y: Math.sin(tilt) };
      const across = { x: -along.y, y: along.x };
      // Two jagged edges that meet at the ends: thickest in the middle.
      const left: { x: number; y: number }[] = [];
      const right: { x: number; y: number }[] = [];
      for (let p = 0; p < g.points; p++) {
        const t = p / (g.points - 1);
        const half = (Math.sin(t * Math.PI) * width) / 2;
        const d = (t - 0.5) * length;
        const stray = () => between(-g.jaggedPx, g.jaggedPx);
        const x = cx + along.x * d;
        const y = cy + along.y * d;
        left.push({ x: x + across.x * (half + stray()), y: y + across.y * (half + stray()) });
        right.push({ x: x - across.x * (half + stray()), y: y - across.y * (half + stray()) });
      }
      ctx.beginPath();
      [...left, ...right.reverse()].forEach((pt, n) =>
        n ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y),
      );
      ctx.closePath();
      ctx.lineJoin = 'miter';
      ctx.lineWidth = g.rimPx * 2;
      ctx.strokeStyle = g.rimColor;
      ctx.stroke();
      ctx.fillStyle = g.color;
      ctx.fill();
    }
    texture.update();

    const material = new StandardMaterial('creature-head', this.scene);
    material.disableLighting = true;
    material.emissiveTexture = texture;
    return material;
  }

  private flatMaterial(name: string, color: string): StandardMaterial {
    const material = new StandardMaterial(name, this.scene);
    material.disableLighting = true;
    material.emissiveColor = color3(color);
    return material;
  }

  private joint(parent: TransformNode, x: number, y: number, z: number): TransformNode {
    const node = new TransformNode('creature-joint', this.scene);
    node.parent = parent;
    node.position.set(x, y, z);
    return node;
  }

  /** A thin part hanging straight down from `joint`, tapering from top to bottom. */
  private limb(
    joint: TransformNode,
    length: number,
    topThickness: number,
    bottomThickness: number,
  ) {
    const mesh = CreateCylinder(
      'creature-limb',
      {
        height: length,
        diameterTop: topThickness,
        diameterBottom: bottomThickness,
        tessellation: CREATURE_CONFIG.cylinderSegments,
      },
      this.scene,
    );
    this.attach(mesh, joint, 0, -length / 2, 0);
  }

  /** A knobbly joint: a small ball. */
  private knob(joint: TransformNode, diameter: number) {
    const mesh = CreateSphere(
      'creature-knob',
      { diameter, segments: CREATURE_CONFIG.cylinderSegments / 2 },
      this.scene,
    );
    this.attach(mesh, joint, 0, 0, 0);
  }

  private attach(
    mesh: Mesh,
    parent: TransformNode,
    x: number,
    y: number,
    z: number,
    material: StandardMaterial = this.bodyMaterial,
  ) {
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.material = material;
    mesh.isPickable = false;
  }

  /** The frown: a thin tube along a curve, high in the middle, drooping at the ends. */
  private createFrown(forward: number): Mesh {
    const frown = CREATURE_CONFIG.frown;
    const path: Vector3[] = [];
    for (let i = 0; i <= frown.segments; i++) {
      const across = (i / frown.segments) * 2 - 1;
      path.push(
        new Vector3(
          (across * frown.widthMetres) / 2,
          -frown.belowCentreMetres - frown.droopMetres * Math.abs(across) ** frown.curvePower,
          forward,
        ),
      );
    }
    return CreateTube(
      'creature-frown',
      {
        path,
        radius: frown.thicknessMetres / 2,
        tessellation: CREATURE_CONFIG.cylinderSegments,
        cap: Mesh.CAP_ALL,
      },
      this.scene,
    );
  }
}
