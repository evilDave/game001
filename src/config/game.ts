/** The goal of a round: find the key hidden among the office objects, then escape. */
export const GAME_CONFIG = {
  objects: {
    /** Office objects placed each round, the key included, per open floor cell of the map. */
    perFloorCell: 0.375,
    /** How bright the object hiding the key is, compared with the others (1 is the same). */
    keyBrightness: 1.35,
    /** Closest an object may be to a wall (the edge of its floor cell), metres. */
    wallMarginMetres: 0.35,
    /** Closest two objects may be to each other, metres. */
    minSpacingMetres: 0.8,
    /** Tries to find a free spot for an object before giving up on it. */
    maxPlacementTries: 50,
  },
  /** Furthest away an object can be looked at or picked up, metres from the eyes. */
  interactReachMetres: 5.4,
  /** How long a message about an object stays on screen, seconds. */
  messageSeconds: 2.5,
  /** How close the player has to walk to the crack of light to escape, metres (to its centre). */
  exitReachMetres: 0.45,
  text: {
    /** The start and pause screen's title: for mouse only, touch only, or devices with both. */
    enter: {
      mouse: 'Click to enter',
      touch: 'Tap to enter',
      either: 'Click or tap to enter',
    },
    /** The start and pause screen's control hints. */
    hint: {
      mouse:
        'WASD or arrow keys to walk, mouse to look, click to look closer, M for the map, Esc to release the mouse',
      touch:
        'Joystick to walk, drag to look, Look closer when something is in reach, tap the map to enlarge it, ❚❚ to pause',
    },
    /** Shown while an object is in reach. */
    interactPrompt: 'Click: look closer',
    /** The touch button for looking closer, shown while an object is in reach. */
    interactButton: 'Look closer',
    pauseButton: '❚❚',
    /** The escape screen; {time} becomes the time taken, as minutes:seconds. */
    escaped: 'Well done, you escaped in {time}.',
    /** The end screen when the creature catches the player. */
    caught: 'It caught you.',
    playAgain: 'Play again',
  },
};
