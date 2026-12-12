/** The goal of a round: find the key hidden among the office objects, then escape. */
export const GAME_CONFIG = {
  objects: {
    /** Office objects placed each round, the key included. */
    count: 15,
    /** Closest an object may be to a wall (the edge of its floor cell), metres. */
    wallMarginMetres: 0.35,
    /** Closest two objects may be to each other, metres. */
    minSpacingMetres: 0.8,
    /** Tries to find a free spot for an object before giving up on it. */
    maxPlacementTries: 50,
  },
  /** Furthest away an object can be looked at or picked up, metres from the eyes. */
  interactReachMetres: 1.8,
  /** How long a message about an object stays on screen, seconds. */
  messageSeconds: 2.5,
  /** How close the player has to walk to the crack of light to escape, metres (to its centre). */
  exitReachMetres: 0.45,
  text: {
    /** Shown while an object is in reach. */
    interactPrompt: 'E: look closer',
    /** The escape screen; {time} becomes the time taken, as minutes:seconds. */
    escaped: 'Well done, you escaped in {time}.',
    playAgain: 'Play again',
  },
};
