/** The goal of a round: find the key hidden among the office objects, then escape. */
export const GAME_CONFIG = {
  objects: {
    /** Office objects placed each round, the key included, per open floor cell of the map. */
    perFloorCell: 0.375,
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
  /**
   * The quiet sound of looking closer at an ordinary object (design decision 42): it is picked up
   * and put back, a short, soft rustle and then a small dull tap. The key has its own pickup sound.
   */
  lookSound: {
    /** Overall loudness, 0 to 1. */
    volume: 0.35,
    /** Random change in pitch each time, as a share, 0 to 1. */
    pitchVariation: 0.1,
    /**
     * The rustle as it is handled: noise through a band-pass filter (centre Hz, Q), swelling in
     * over attackSeconds and dying away over decaySeconds.
     */
    rustle: { bandHz: 2600, bandQ: 0.8, gain: 0.5, attackSeconds: 0.02, decaySeconds: 0.14 },
    /**
     * The tap as it is put down, delaySeconds after the rustle starts: a click of low-passed noise
     * (cutoff Hz, Q) and a short, low knock (a sine falling from bodyStartHz to bodyEndHz).
     */
    tap: {
      delaySeconds: 0.25,
      cutoffHz: 1100,
      q: 0.7,
      gain: 0.8,
      decaySeconds: 0.035,
      bodyStartHz: 240,
      bodyEndHz: 170,
      bodyGain: 0.35,
      bodyDecaySeconds: 0.06,
    },
    /** Length of the stored noise it is cut from, seconds. */
    noiseSeconds: 0.5,
  },
  /** How close the player has to walk to the crack of light to escape, metres (to its centre). */
  exitReachMetres: 0.45,
  /**
   * The live cards over the game when a level ends (add-creature-to-multiplayer design.md decision
   * 13): how long each shows before the game moves on, seconds.
   */
  cards: {
    /** A won level that is not the last (multiplayer), before the next level's name. */
    levelWonSeconds: 4,
    /** A lost round, before the first level's name and the start again. */
    lostSeconds: 4,
  },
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
    /** Under won, alone; {time} becomes the time taken, as minutes:seconds. */
    escaped: 'You escaped in {time}.',
    /**
     * Under it, each level's time: {level} becomes the level's name and {time} its time, as
     * minutes:seconds; the levels are joined by levelTimesSeparator.
     */
    levelTime: '{level}: {time}',
    levelTimesSeparator: ' · ',
    /** The headings of the cards when a round or level is won, and when it is lost. */
    won: 'You won.',
    lost: 'You lost.',
    /** Under lost, when the creature catches the player. */
    caught: 'It caught you.',
    /** The start screen's buttons: play the normal game, or without the creature. */
    play: 'Play',
    playWithout: 'Play without the creature',
    /** On the won card, how to get to the pause screen's Play again, by mouse or by touch. */
    playAgainHint: {
      mouse: 'Press Esc to play again.',
      touch: 'Tap ❚❚ to play again.',
    },
    /** The pause screen's buttons once a round is won, the same choice for the next round. */
    playAgain: 'Play again',
    playAgainWithout: 'Play again without the creature',
  },
};
