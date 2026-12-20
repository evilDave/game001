import type { Scene } from '@babylonjs/core/scene';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Tools } from '@babylonjs/core/Misc/tools';
// Side effect: registers the collision coordinator that moveWithCollisions needs.
import '@babylonjs/core/Collisions/collisionCoordinator';
import { PLAYER_CONFIG } from './config/player';
import { dev } from './dev/devSettings';
import { CONTROLS_CONFIG } from './config/controls';
import { isForFormControl } from './formControl';

/**
 * First-person controls: walk with the keys in CONTROLS_CONFIG, look with the mouse (while the
 * mouse is captured). Touch controls feed in through setTouchActive, setMoveInput and look. An
 * invisible body does the wall collisions; the camera follows it at eye height.
 */
export class PlayerController {
  private readonly body: Mesh;
  private readonly keys = new Set<string>();
  private yaw: number;
  private pitch = 0;
  /** True while playing with touch controls (there is no mouse capture on touch screens). */
  private touchActive = false;
  /** Playing on with the dev menu open over the game. */
  private devMenuOpen = false;
  /** Walking direction from the touch joystick: each -1 to 1. */
  private moveInput = { forward: 0, strafe: 0 };
  /** True while something else moves the camera (being pulled into the light): no walking. */
  private held = false;
  /** How far the player walked in the last update, metres. */
  private movedMetres = 0;

  constructor(
    scene: Scene,
    private readonly camera: FreeCamera,
    private readonly canvas: HTMLCanvasElement,
    start: { x: number; z: number; yaw: number },
  ) {
    this.yaw = start.yaw;

    // The body is an ellipsoid between the floor and eye level (with clearance at both ends), so
    // it never touches the floor or ceiling and only walls stop it.
    const { eyeHeight, bodyRadius, bodyClearance } = PLAYER_CONFIG;
    this.body = new Mesh('player-body', scene);
    this.body.ellipsoid = new Vector3(bodyRadius, eyeHeight / 2 - bodyClearance, bodyRadius);
    this.body.position = new Vector3(start.x, eyeHeight / 2, start.z);

    window.addEventListener('keydown', (e) => {
      if (!isForFormControl(e)) this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', (e) => this.onMouseMove(e));
    document.addEventListener('pointerlockchange', () => {
      // Back in the game from the dev menu, with the mouse captured again.
      if (document.pointerLockElement === this.canvas) this.devMenuOpen = false;
      if (!this.isActive) this.keys.clear();
    });

    this.syncCamera();
  }

  /** Put the player back at a start point, looking level. */
  reset(start: { x: number; z: number; yaw: number }) {
    this.body.position.set(start.x, PLAYER_CONFIG.eyeHeight / 2, start.z);
    this.yaw = start.yaw;
    this.pitch = 0;
    this.keys.clear();
    this.moveInput = { forward: 0, strafe: 0 };
    this.held = false;
    this.syncCamera();
  }

  /** Call `listener` with whatever the player's body bumps into as it walks. */
  onCollide(listener: (mesh: AbstractMesh) => void) {
    this.body.onCollideObservable.add(listener);
  }

  /** Hand the camera over to something else: no walking or looking until reset or letGo. */
  hold() {
    this.held = true;
  }

  /** Give the player back control after hold, where they stand. */
  letGo() {
    this.held = false;
  }

  /** Start or stop playing with touch controls. */
  setTouchActive(active: boolean) {
    this.touchActive = active;
    if (!active) {
      this.keys.clear();
      this.moveInput = { forward: 0, strafe: 0 };
    }
  }

  /** Walking direction from the touch joystick: each -1 to 1; any push walks at full speed. */
  setMoveInput(forward: number, strafe: number) {
    this.moveInput = { forward, strafe };
  }

  /** Turn and look up or down by a movement of dx, dy pixels, at degrees of turn per pixel. */
  look(dxPixels: number, dyPixels: number, degreesPerPixel: number) {
    if (!this.isActive || this.held) return;
    const sensitivity = Tools.ToRadians(degreesPerPixel);
    const maxPitch = Tools.ToRadians(PLAYER_CONFIG.maxPitchDegrees);
    this.yaw += dxPixels * sensitivity;
    this.pitch += dyPixels * sensitivity;
    this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
  }

  /** Where the player stands: x and z in world space, metres. */
  /**
   * How far the player actually walked in the last update, metres (along the floor, after walls
   * stopped them): for their footsteps.
   */
  get lastMoveMetres(): number {
    return this.movedMetres;
  }

  get position(): { x: number; z: number } {
    return { x: this.body.position.x, z: this.body.position.z };
  }

  /** The way the player faces, radians: 0 looks north (+z), positive turns east (+x). */
  get yawRadians(): number {
    return this.yaw;
  }

  /**
   * Keep playing with the dev menu open over the game (the mouse is free for the menu, so there
   * is no looking around), until the mouse is captured again or this is set back.
   */
  setDevMenuOpen(open: boolean) {
    this.devMenuOpen = open;
  }

  /**
   * True while the player is in the game: mouse captured, playing by touch, or with the dev menu
   * open over the game.
   */
  get isActive(): boolean {
    return document.pointerLockElement === this.canvas || this.touchActive || this.devMenuOpen;
  }

  /** Advance the player by dt seconds. */
  update(dt: number) {
    this.movedMetres = 0;
    if (this.held) return;
    if (this.isActive) {
      const forward =
        this.axis(CONTROLS_CONFIG.forward, CONTROLS_CONFIG.back) + this.moveInput.forward;
      const strafe = this.axis(CONTROLS_CONFIG.right, CONTROLS_CONFIG.left) + this.moveInput.strafe;
      if (forward !== 0 || strafe !== 0) {
        // Yaw 0 looks along +z; right is +x.
        const sin = Math.sin(this.yaw);
        const cos = Math.cos(this.yaw);
        const move = new Vector3(sin * forward + cos * strafe, 0, cos * forward - sin * strafe);
        move.normalize().scaleInPlace(PLAYER_CONFIG.walkSpeed * dt);
        const { x, z } = this.body.position;
        if (dev.walkThroughWalls) this.body.position.addInPlace(move);
        else this.body.moveWithCollisions(move);
        this.body.position.y = PLAYER_CONFIG.eyeHeight / 2;
        this.movedMetres = Math.hypot(this.body.position.x - x, this.body.position.z - z);
      }
    }
    this.syncCamera();
  }

  private axis(positive: string[], negative: string[]): number {
    const has = (codes: string[]) => codes.some((code) => this.keys.has(code));
    return (has(positive) ? 1 : 0) - (has(negative) ? 1 : 0);
  }

  private onMouseMove(e: MouseEvent) {
    if (document.pointerLockElement !== this.canvas) return;
    this.look(e.movementX, e.movementY, PLAYER_CONFIG.lookSensitivityDegrees);
  }

  private syncCamera() {
    this.camera.position.set(this.body.position.x, PLAYER_CONFIG.eyeHeight, this.body.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
