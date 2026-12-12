/** The player's body and movement. */
export const PLAYER_CONFIG = {
  /** Walking speed, metres per second. */
  walkSpeed: 2.3,
  /** Eye height above the floor, metres. */
  eyeHeight: 1.6,
  /** Radius of the body for wall collisions, metres. */
  bodyRadius: 0.3,
  /** Gap kept between the collision body and the floor, and between its top and eye level, metres. */
  bodyClearance: 0.05,
  /** Mouse-look sensitivity, degrees of turn per pixel of mouse movement. */
  lookSensitivityDegrees: 0.126,
  /** Furthest the player can look up or down, degrees from level. */
  maxPitchDegrees: 87,
};
