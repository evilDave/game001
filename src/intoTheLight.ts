import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ESCAPE_CONFIG } from './config/escape';
import type { ExitDoor } from './exitDoor';

/** The white that covers the screen as the player goes into the light. */
const white = document.getElementById('into-light') as HTMLElement;

/** The next level's name, shown in the white on the way to it. */
const levelTitle = document.getElementById('level-title') as HTMLElement;
{
  const { color, sizeRem, letterSpacingEm } = ESCAPE_CONFIG.nextLevel.title;
  levelTitle.style.color = color;
  levelTitle.style.fontSize = `${sizeRem}rem`;
  levelTitle.style.letterSpacing = `${letterSpacingEm}em`;
}

/**
 * Show `name` in the middle of the white, fading in over `fadeSeconds`; or, with no name, fade
 * the one showing away.
 */
export function setLevelTitle(name: string | undefined, fadeSeconds = 0) {
  if (name !== undefined) levelTitle.textContent = name;
  levelTitle.style.transition = fadeSeconds > 0 ? `opacity ${fadeSeconds}s` : '';
  levelTitle.style.opacity = name === undefined ? '0' : '1';
}

/** Cover the screen with `opacity` of white (0 to 1), fading to it over `fadeSeconds`. */
export function setWhite(opacity: number, fadeSeconds = 0) {
  white.style.transition = fadeSeconds > 0 ? `opacity ${fadeSeconds}s` : '';
  white.style.opacity = String(opacity);
}

/** 0 to 1, clamped. */
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Eases 0 to 1 in and out smoothly. */
const smooth = (x: number) => x * x * (3 - 2 * x);
/** How far `share` (0 to 1) is through the part from `from` (0 to 1) to the end. */
const after = (share: number, from: number) => clamp01((share - from) / (1 - from));

/**
 * Being pulled into the light (design decision 29): first the camera slides sideways and turns
 * until the crack is straight ahead in the middle of the view, then it is drawn into it, slowly at
 * first and faster and faster, as the crack opens into a doorway of light and the screen turns
 * white, then holds there. The player is held still meanwhile.
 */
export class IntoTheLight {
  private readonly from: Vector3;
  /** Straight out from the crack, as far from the wall as the player was: lined up. */
  private readonly lined: Vector3;
  private readonly to: Vector3;
  private readonly fromYaw: number;
  private readonly turnBy: number;
  private readonly fromPitch: number;
  private seconds = 0;

  constructor(
    private readonly camera: FreeCamera,
    private readonly door: ExitDoor,
  ) {
    const { normal, floorPosition } = door;
    const { stopDistanceMetres } = ESCAPE_CONFIG;
    this.from = camera.position.clone();
    const out = Math.max(stopDistanceMetres, this.from.subtract(floorPosition).dot(normal));
    this.lined = floorPosition.add(normal.scale(out));
    this.lined.y = this.from.y;
    // Just in front of the crack, at eye height.
    this.to = floorPosition.add(normal.scale(stopDistanceMetres));
    this.to.y = this.from.y;
    // Yaw 0 looks along +z and turns towards +x; face into the wall, the short way round.
    this.fromYaw = camera.rotation.y;
    const faceYaw = Math.atan2(-normal.x, -normal.z);
    this.turnBy = Math.atan2(Math.sin(faceYaw - this.fromYaw), Math.cos(faceYaw - this.fromYaw));
    this.fromPitch = camera.rotation.x;
  }

  /** Advance by dt seconds. Returns true once it is over (the screen has been white a while). */
  update(dt: number): boolean {
    const { durationSeconds, alignShare, pullPower, open, white } = ESCAPE_CONFIG;
    this.seconds += dt;
    const share = clamp01(this.seconds / durationSeconds);

    // Line up: slide and turn together until the crack is straight ahead.
    const align = smooth(clamp01(share / alignShare));
    this.camera.rotation.set(this.fromPitch * (1 - align), this.fromYaw + this.turnBy * align, 0);
    // Then the pull, speeding up.
    const pull = after(share, alignShare) ** pullPower;
    if (pull > 0) Vector3.LerpToRef(this.lined, this.to, pull, this.camera.position);
    else Vector3.LerpToRef(this.from, this.lined, align, this.camera.position);

    this.door.open(open.widthMetres * after(share, open.startShare) ** open.power);
    setWhite(smooth(after(share, white.startShare)));
    return this.seconds >= durationSeconds + white.holdSeconds;
  }
}
