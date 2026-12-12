import type { Scene } from '@babylonjs/core/scene';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
// Side effect: registers the collision coordinator that moveWithCollisions needs.
import '@babylonjs/core/Collisions/collisionCoordinator';

/** Walking speed, metres per second. */
const WALK_SPEED = 1.8;
/** Eye height above the floor, metres. */
const EYE_HEIGHT = 1.6;
/** Radius of the player's body for wall collisions, metres. */
const BODY_RADIUS = 0.3;
/** Mouse-look sensitivity, radians per pixel of mouse movement. */
const LOOK_SENSITIVITY = 0.0022;
/** Stop just short of looking straight up or down. */
const MAX_PITCH = Math.PI / 2 - 0.05;

const FORWARD_KEYS = ['KeyW', 'ArrowUp'];
const BACK_KEYS = ['KeyS', 'ArrowDown'];
const LEFT_KEYS = ['KeyA', 'ArrowLeft'];
const RIGHT_KEYS = ['KeyD', 'ArrowRight'];

/**
 * First-person controls: WASD/arrows to walk, mouse to look (while the mouse is captured).
 * An invisible body does the wall collisions; the camera follows it at eye height.
 */
export class PlayerController {
  private readonly body: Mesh;
  private readonly keys = new Set<string>();
  private yaw: number;
  private pitch = 0;

  constructor(
    scene: Scene,
    private readonly camera: FreeCamera,
    private readonly canvas: HTMLCanvasElement,
    start: { x: number; z: number; yaw: number },
  ) {
    this.yaw = start.yaw;

    // The body is an ellipsoid from just above the floor to eye height, so it never touches the
    // floor or ceiling and only walls stop it.
    const halfHeight = EYE_HEIGHT / 2 - 0.05;
    this.body = new Mesh('player-body', scene);
    this.body.ellipsoid = new Vector3(BODY_RADIUS, halfHeight, BODY_RADIUS);
    this.body.position = new Vector3(start.x, EYE_HEIGHT / 2, start.z);

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', (e) => this.onMouseMove(e));
    document.addEventListener('pointerlockchange', () => {
      if (!this.isActive) this.keys.clear();
    });

    this.syncCamera();
  }

  /** True while the mouse is captured, which is when the player can move. */
  get isActive(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** Advance the player by dt seconds. */
  update(dt: number) {
    if (this.isActive) {
      const forward = this.axis(FORWARD_KEYS, BACK_KEYS);
      const strafe = this.axis(RIGHT_KEYS, LEFT_KEYS);
      if (forward !== 0 || strafe !== 0) {
        // Yaw 0 looks along +z; right is +x.
        const sin = Math.sin(this.yaw);
        const cos = Math.cos(this.yaw);
        const move = new Vector3(sin * forward + cos * strafe, 0, cos * forward - sin * strafe);
        move.normalize().scaleInPlace(WALK_SPEED * dt);
        this.body.moveWithCollisions(move);
        this.body.position.y = EYE_HEIGHT / 2;
      }
    }
    this.syncCamera();
  }

  private axis(positive: string[], negative: string[]): number {
    const has = (codes: string[]) => codes.some((code) => this.keys.has(code));
    return (has(positive) ? 1 : 0) - (has(negative) ? 1 : 0);
  }

  private onMouseMove(e: MouseEvent) {
    if (!this.isActive) return;
    this.yaw += e.movementX * LOOK_SENSITIVITY;
    this.pitch += e.movementY * LOOK_SENSITIVITY;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch));
  }

  private syncCamera() {
    this.camera.position.set(this.body.position.x, EYE_HEIGHT, this.body.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
