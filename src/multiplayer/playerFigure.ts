import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Tools } from '@babylonjs/core/Misc/tools';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import type { Pose } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { BakedLighting } from '../level/lighting';
import { color3, rgba } from '../color';

const FIGURE = MULTIPLAYER_CONFIG.figure;
const SIGN = MULTIPLAYER_CONFIG.nameSign;

/**
 * Another player as everyone else sees them: a simple figure built from a few shapes (legs, a
 * torso, arms and a head with a dark visor showing which way it faces), in a colour of its own,
 * with the player's name on a sign above it that always turns to face the viewer (reading
 * backwards from behind them). The figure takes the level's light where it stands, so it is
 * darker in the dark stretches. While the player holds a key, it shows in the figure's right
 * hand. An invisible hitbox, the torso's size from the floor to the shoulders, stops this player
 * walking through it.
 */
export class PlayerFigure {
  private readonly root: TransformNode;
  private readonly material: StandardMaterial;
  private readonly sign: Mesh;
  /** The key in the right hand, shown while the player holds one. */
  private readonly key: Mesh;
  private readonly keyMaterial: StandardMaterial;
  private readonly keyColor = color3(FIGURE.key.color);
  /** Height of the bottom of the name sign above the floor, metres. */
  private readonly signBottom: number;
  /** The hitbox this player's movement collides with. */
  readonly hitbox: Mesh;
  /** Where the figure stands now. */
  private pose: Pose = { x: 0, z: 0, yaw: 0 };
  /** How far the figure is sunk into the floor, metres (see setAway). */
  private sunk = 0;
  /** Seconds until the away figure's next flicker, and how long the current one has left. */
  private untilFlicker = 0;
  private flickerLeft = 0;

  constructor(
    private readonly scene: Scene,
    name: string,
    colorHex: string,
  ) {
    this.root = new TransformNode('player-figure', scene);
    this.material = new StandardMaterial('player-figure', scene);
    this.material.disableLighting = true;

    const { legs, torso, arms, head, face } = FIGURE;
    const color = color3(colorHex);
    const parts: Mesh[] = [];
    const add = (mesh: Mesh, partColor: Color3, x: number, y: number, z: number) => {
      mesh.position.set(x, y, z);
      shade(mesh, partColor);
      parts.push(mesh);
    };
    const limb = (length: number, thickness: number) =>
      CreateCylinder(
        'figure-limb',
        { height: length, diameter: thickness, tessellation: FIGURE.segments },
        scene,
      );

    for (const side of [-1, 1]) {
      add(
        limb(legs.lengthMetres, legs.thicknessMetres),
        color,
        (side * legs.spacingMetres) / 2,
        legs.lengthMetres / 2,
        0,
      );
    }
    const shoulder = legs.lengthMetres + torso.lengthMetres;
    add(
      CreateBox(
        'figure-torso',
        { width: torso.widthMetres, height: torso.lengthMetres, depth: torso.depthMetres },
        scene,
      ),
      color,
      0,
      legs.lengthMetres + torso.lengthMetres / 2,
      0,
    );
    for (const side of [-1, 1]) {
      add(
        limb(arms.lengthMetres, arms.thicknessMetres),
        color,
        side * (torso.widthMetres / 2 + arms.thicknessMetres / 2),
        shoulder - arms.lengthMetres / 2,
        0,
      );
    }
    const headCentre = shoulder + FIGURE.neckMetres + head.diameterMetres / 2;
    add(
      CreateSphere(
        'figure-head',
        { diameter: head.diameterMetres, segments: FIGURE.segments },
        scene,
      ),
      color,
      0,
      headCentre,
      0,
    );
    // The visor sits in the front of the head, standing out a little from it.
    add(
      CreateBox(
        'figure-face',
        { width: face.widthMetres, height: face.heightMetres, depth: face.depthMetres },
        scene,
      ),
      color3(face.color),
      0,
      headCentre + face.raiseMetres,
      head.diameterMetres / 2 - face.depthMetres / 4,
    );

    this.material.alpha = 1;
    const body = Mesh.MergeMeshes(parts, true);
    if (body) {
      body.name = 'player-figure-body';
      body.material = this.material;
      body.parent = this.root;
      body.isPickable = false;
    }

    this.hitbox = CreateBox(
      'player-hitbox',
      { width: torso.widthMetres, height: shoulder, depth: torso.depthMetres },
      scene,
    );
    this.hitbox.position.y = shoulder / 2;
    this.hitbox.parent = this.root;
    this.hitbox.isVisible = false;
    this.hitbox.isPickable = false;
    this.hitbox.checkCollisions = true;

    // The right hand is at the bottom of the arm on the figure's right (+x, as it faces +z).
    this.keyMaterial = new StandardMaterial('player-figure-key', scene);
    this.keyMaterial.disableLighting = true;
    this.key = this.makeKey();
    this.key.position.set(
      torso.widthMetres / 2 + arms.thicknessMetres / 2,
      shoulder - arms.lengthMetres,
      FIGURE.key.forwardMetres,
    );
    this.key.parent = this.root;
    this.key.setEnabled(false);

    this.signBottom = headCentre + head.diameterMetres / 2 + SIGN.gapAboveHeadMetres;
    this.sign = this.makeSign(name);
    this.sign.parent = this.root;
  }

  /**
   * Show the player as away (their place held) or not, `dt` seconds after the last frame: away,
   * the figure sinks into the floor and flickers; back, it rises out and stops flickering.
   */
  setAway(away: boolean, dt: number): void {
    const { sinkMetres, sinkSeconds, opacity, flicker } = FIGURE.away;
    const step = sinkSeconds > 0 ? (sinkMetres / sinkSeconds) * dt : sinkMetres;
    this.sunk = away ? Math.min(sinkMetres, this.sunk + step) : Math.max(0, this.sunk - step);
    if (!away) {
      this.material.alpha = 1;
      this.keyMaterial.alpha = 1;
      this.flickerLeft = 0;
      return;
    }
    this.flickerLeft -= dt;
    this.untilFlicker -= dt;
    if (this.untilFlicker <= 0) {
      this.flickerLeft = flicker.dipSeconds;
      // Gaps at random, averaging meanGapSeconds.
      this.untilFlicker = -Math.log(1 - Math.random()) * flicker.meanGapSeconds;
    }
    this.material.alpha = this.flickerLeft > 0 ? flicker.dipOpacity : opacity;
    this.keyMaterial.alpha = this.material.alpha;
  }

  /** Show the key in the figure's right hand, or not. */
  setKey(holds: boolean): void {
    if (this.key.isEnabled() !== holds) this.key.setEnabled(holds);
  }

  /** Stand at `pose`, lit by `lighting` as seen from (viewX, viewZ), with the sign scaled for that distance. */
  place(pose: Pose, lighting: BakedLighting | undefined, viewX: number, viewZ: number): void {
    this.pose = pose;
    this.root.position.set(pose.x, -this.sunk, pose.z);
    this.root.rotation.y = pose.yaw;

    // The light on the side of the figure facing the viewer, as the walls there are lit.
    const dx = viewX - pose.x;
    const dz = viewZ - pose.z;
    const distance = Math.hypot(dx, dz);
    if (lighting) {
      const nx = distance > 0 ? dx / distance : 0;
      const nz = distance > 0 ? dz / distance : 1;
      const [r, g, b] = lighting.at(pose.x, FIGURE.lightHeightMetres, pose.z, nx, 0, nz);
      this.material.emissiveColor.set(r, g, b);
      const least = FIGURE.key.minLight;
      const { r: kr, g: kg, b: kb } = this.keyColor;
      this.keyMaterial.emissiveColor.set(
        kr * Math.max(r, least),
        kg * Math.max(g, least),
        kb * Math.max(b, least),
      );
    }

    // Far off, the sign grows so the name stays readable.
    const minHeight = distance * Math.tan(Tools.ToRadians(SIGN.minHeightDegrees));
    const scale = Math.max(1, minHeight / SIGN.heightMetres);
    // Seen from behind the player, the name reads backwards.
    const behind = dx * Math.sin(pose.yaw) + dz * Math.cos(pose.yaw) < 0;
    this.sign.scaling.set(behind ? -scale : scale, scale, scale);
    this.sign.position.y = this.signBottom + (SIGN.heightMetres * scale) / 2;
  }

  /**
   * How far the point (x, z) is from the hitbox, seen from above, metres: 0 if it is inside.
   */
  distanceFrom(x: number, z: number): number {
    const { torso } = FIGURE;
    const dx = x - this.pose.x;
    const dz = z - this.pose.z;
    // Into the figure's own frame: its +x is (cos yaw, -sin yaw), its +z (sin yaw, cos yaw).
    const sin = Math.sin(this.pose.yaw);
    const cos = Math.cos(this.pose.yaw);
    const across = Math.abs(dx * cos - dz * sin) - torso.widthMetres / 2;
    const along = Math.abs(dx * sin + dz * cos) - torso.depthMetres / 2;
    return Math.hypot(Math.max(across, 0), Math.max(along, 0));
  }

  /** Whether this player's movement is stopped by the hitbox. */
  setSolid(solid: boolean): void {
    this.hitbox.checkCollisions = solid;
  }

  dispose(): void {
    this.root.dispose(false, true);
  }

  /**
   * The key: a ring whose top is at the hand, and a shaft hanging below it with two teeth sticking
   * out to the side, all upright and flat across the figure, so it shows from in front and behind.
   */
  private makeKey(): Mesh {
    const k = FIGURE.key;
    const ringRadius = k.ringDiameterMetres / 2;
    const ring = CreateTorus(
      'figure-key-ring',
      {
        diameter: k.ringDiameterMetres,
        thickness: k.ringThicknessMetres,
        tessellation: FIGURE.segments * 2,
      },
      this.scene,
    );
    // Upright, facing forward (a torus lies flat to begin with).
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -ringRadius;
    const shaftTop = -k.ringDiameterMetres;
    const shaft = CreateBox(
      'figure-key-shaft',
      { width: k.shaftThicknessMetres, height: k.shaftLengthMetres, depth: k.shaftThicknessMetres },
      this.scene,
    );
    shaft.position.y = shaftTop - k.shaftLengthMetres / 2;
    const parts: Mesh[] = [ring, shaft];
    for (const along of [0, k.toothGapMetres]) {
      const tooth = CreateBox(
        'figure-key-tooth',
        {
          width: k.toothLengthMetres,
          height: k.shaftThicknessMetres,
          depth: k.shaftThicknessMetres,
        },
        this.scene,
      );
      tooth.position.set(
        k.toothLengthMetres / 2,
        shaftTop - k.shaftLengthMetres + k.shaftThicknessMetres / 2 + along,
        0,
      );
      parts.push(tooth);
    }
    const key = Mesh.MergeMeshes(parts, true) ?? ring;
    key.name = 'player-figure-key';
    key.material = this.keyMaterial;
    key.isPickable = false;
    this.keyMaterial.emissiveColor = this.keyColor.clone();
    return key;
  }

  /** The name sign: the name as plain text on a see-through dark strip, always facing the viewer. */
  private makeSign(name: string): Mesh {
    const font = `${SIGN.fontWeight} ${SIGN.fontSizePx}px ${SIGN.fontFamily}`;
    const measure = document.createElement('canvas').getContext('2d');
    if (measure) measure.font = font;
    const textWidth = Math.ceil(measure?.measureText(name).width ?? SIGN.fontSizePx * name.length);
    const width = textWidth + SIGN.paddingPx * 2;
    const height = SIGN.fontSizePx + SIGN.paddingPx * 2;

    const texture = new DynamicTexture('name-sign', { width, height }, this.scene, true);
    texture.hasAlpha = true;
    // A DynamicTexture draws on a 2D canvas in the browser.
    const ctx = texture.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = rgba(SIGN.backgroundColor, SIGN.backgroundOpacity);
    ctx.fillRect(0, 0, width, height);
    ctx.font = font;
    ctx.fillStyle = SIGN.textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, width / 2, height / 2);
    texture.update();

    const material = new StandardMaterial('name-sign', this.scene);
    material.disableLighting = true;
    material.emissiveTexture = texture;
    material.opacityTexture = texture;

    const sign = CreatePlane(
      'name-sign',
      { width: (SIGN.heightMetres * width) / height, height: SIGN.heightMetres },
      this.scene,
    );
    // Mirrored from behind, so both faces must be drawn.
    material.backFaceCulling = false;
    sign.material = material;
    sign.billboardMode = Mesh.BILLBOARDMODE_Y;
    sign.isPickable = false;
    return sign;
  }
}

/**
 * Colour each vertex of `mesh`: `color`, darker the more the surface faces down, so the figure has
 * some shape under the single light level it takes from where it stands.
 */
function shade(mesh: Mesh, color: Color3): void {
  const normals = mesh.getVerticesData(VertexBuffer.NormalKind) ?? [];
  const colors: number[] = [];
  for (let i = 0; i < normals.length; i += 3) {
    const up = normals[i + 1] * 0.5 + 0.5;
    const light = FIGURE.downShade + (1 - FIGURE.downShade) * up;
    colors.push(color.r * light, color.g * light, color.b * light, 1);
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
}
