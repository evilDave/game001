import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
// Side effect: lets the scene pick meshes along a ray.
import '@babylonjs/core/Culling/ray';
import { GAME_CONFIG } from './config/game';
import { CONTROLS_CONFIG } from './config/controls';
import { cellCenter, isFloor, type Level } from './level/level';
import type { BuiltLevel } from './level/buildLevel';
import type { PlayerController } from './player';
import { PropFactory, type Prop } from './props';
import { createRandom, type Random } from './random';
import type { Hud } from './hud';
import { ExitDoor } from './exitDoor';

/**
 * One round of the game: office objects are scattered over the floor, and one of them, which
 * looks like the rest, is secretly the key. Looking closer at it takes the key, and a crack of
 * light appears on a random wall. Walking into the light escapes. The clock runs only while the
 * player is in the game (mouse captured).
 */
export class EscapeRound {
  private readonly factory: PropFactory;
  private random: Random = Math.random;
  private props: Prop[] = [];
  private propOfMesh = new Map<AbstractMesh, Prop>();
  private keyProp: Prop | undefined;
  private door: ExitDoor | undefined;
  private hasKey = false;
  private finished = false;
  private elapsedSeconds = 0;

  constructor(
    private readonly scene: Scene,
    private readonly level: Level,
    private readonly built: BuiltLevel,
    private readonly camera: Camera,
    private readonly player: PlayerController,
    private readonly hud: Hud,
    /** Called once, when the player escapes, with the time taken in seconds. */
    private readonly onEscape: (seconds: number) => void,
  ) {
    this.factory = new PropFactory(scene, level.theme.props);

    window.addEventListener('keydown', (e) => {
      if (CONTROLS_CONFIG.interact.includes(e.code) && !e.repeat) this.interact();
    });
  }

  /** Clear the last round and set up a new one with fresh random positions. */
  start() {
    for (const prop of this.props) prop.root.dispose();
    this.door?.dispose();
    this.door = undefined;
    this.props = [];
    this.propOfMesh.clear();
    this.hasKey = false;
    this.finished = false;
    this.elapsedSeconds = 0;
    this.hud.reset();

    this.random = createRandom(Math.floor(Math.random() * 2 ** 32));
    this.placeProps();
    this.keyProp = this.props[Math.floor(this.random() * this.props.length)];
  }

  /** Advance by dt seconds. */
  update(dt: number) {
    if (this.finished) return;
    const active = this.player.isActive;
    if (active) this.elapsedSeconds += dt;
    this.hud.update(dt);
    this.hud.showPrompt(active && this.aimedProp() !== undefined);

    if (this.door) {
      this.door.update(dt, this.camera);
      const { x, z } = this.player.position;
      const dx = x - this.door.floorPosition.x;
      const dz = z - this.door.floorPosition.z;
      if (Math.hypot(dx, dz) < GAME_CONFIG.exitReachMetres) {
        this.finished = true;
        this.hud.reset();
        this.onEscape(this.elapsedSeconds);
      }
    }
  }

  /** Look closer at the object in the middle of the view (E, or the touch button). */
  interact() {
    if (this.finished || !this.player.isActive) return;
    const prop = this.aimedProp();
    if (!prop) return;
    if (prop === this.keyProp && !this.hasKey) {
      this.hasKey = true;
      this.removeProp(prop);
      this.hud.showKey(true);
      this.openDoor();
    } else {
      this.hud.showMessage(prop.kind.message, GAME_CONFIG.messageSeconds);
    }
  }

  /** The object in the middle of the view, if it is within reach and not behind a wall. */
  private aimedProp(): Prop | undefined {
    const ray = this.camera.getForwardRay(GAME_CONFIG.interactReachMetres);
    const hit = this.scene.pickWithRay(
      ray,
      (mesh) => this.propOfMesh.has(mesh) || this.built.colliders.includes(mesh as Mesh),
    );
    return hit?.pickedMesh ? this.propOfMesh.get(hit.pickedMesh) : undefined;
  }

  private placeProps() {
    const { objects } = GAME_CONFIG;
    const kinds = Object.values(this.level.theme.props.kinds);
    const cells: { col: number; row: number }[] = [];
    for (let row = 0; row < this.level.rows; row++) {
      for (let col = 0; col < this.level.cols; col++) {
        if (isFloor(this.level, col, row)) cells.push({ col, row });
      }
    }

    const placed: { x: number; z: number }[] = [];
    const usable = this.level.cellSize / 2 - objects.wallMarginMetres;
    for (let i = 0; i < objects.count; i++) {
      for (let attempt = 0; attempt < objects.maxPlacementTries; attempt++) {
        const center = cellCenter(this.level, this.pick(cells));
        const x = center.x + (this.random() * 2 - 1) * usable;
        const z = center.z + (this.random() * 2 - 1) * usable;
        if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < objects.minSpacingMetres)) continue;
        placed.push({ x, z });
        const prop = this.factory.create(this.pick(kinds), x, z, this.random() * Math.PI * 2);
        this.props.push(prop);
        for (const mesh of prop.meshes) this.propOfMesh.set(mesh, prop);
        break;
      }
    }
  }

  private removeProp(prop: Prop) {
    for (const mesh of prop.meshes) this.propOfMesh.delete(mesh);
    prop.root.dispose();
    this.props = this.props.filter((p) => p !== prop);
  }

  /** Make the crack of light appear on a random wall. */
  private openDoor() {
    this.door = new ExitDoor(
      this.scene,
      this.level.theme.exitDoor,
      this.pick(this.built.wallFaces),
      this.built.colliders,
    );
  }

  private pick<T>(items: T[]): T {
    return items[Math.floor(this.random() * items.length)];
  }
}
