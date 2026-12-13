import type { PropPart } from './theme';

/** Colour of the creature's body: almost black. */
const BODY = '#0b0a08';
/** Colour of its eyes and smile: a dim, pale off-white. */
const FACE = '#d9d4bc';

/** One leg, hanging from the hip at x metres from the middle. */
function leg(x: number): PropPart {
  return {
    shape: 'cylinder',
    diameterTopMetres: 0.07,
    diameterBottomMetres: 0.05,
    heightMetres: 1.15,
    positionMetres: [x, 0.575, 0],
    color: BODY,
  };
}

/** One arm, hanging from the shoulder down to the knee, at x metres from the middle. */
function arm(x: number): PropPart {
  return {
    shape: 'cylinder',
    diameterTopMetres: 0.05,
    diameterBottomMetres: 0.035,
    heightMetres: 1.35,
    positionMetres: [x, 1.25, 0],
    color: BODY,
  };
}

/**
 * The creature: a very tall, stick-thin, almost black figure with small pale eyes and a
 * too-wide pale smile. It roams the maze, and while it can see the player it follows them.
 * Touching the player loses the round.
 */
export const CREATURE_CONFIG = {
  /** Walking speed, as a share of the player's walking speed, 0 to 1. Roaming and following. */
  speedShareOfPlayer: 0.2,
  /** Furthest away it can see the player, metres. Only walls block its view; it sees all round. */
  sightRangeMetres: 20,
  /** Step between the points checked along its line of sight, metres. */
  sightStepMetres: 0.1,
  /** How close it has to get to catch the player, metres (centre to centre). */
  catchDistanceMetres: 0.6,
  /** Closest it may start a round to the player, metres in a straight line. */
  minStartDistanceMetres: 30,
  /** Tries to find a starting cell that far away; after that, the farthest one tried is used. */
  maxStartTries: 200,
  /** Fastest it turns to face where it walks, degrees per second. */
  turnSpeedDegrees: 270,
  /** Sides used to draw its round parts. */
  cylinderSegments: 10,
  /**
   * Its body, head and eyes, from simple parts; about 2.4 m tall. Positions are of each part's
   * centre, relative to the point on the floor under the middle of it; it faces +z.
   */
  parts: [
    // Body, narrowing to the hips
    {
      shape: 'cylinder',
      diameterTopMetres: 0.24,
      diameterBottomMetres: 0.12,
      heightMetres: 0.8,
      positionMetres: [0, 1.55, 0],
      color: BODY,
    },
    // Neck and small head
    {
      shape: 'cylinder',
      diameterTopMetres: 0.05,
      diameterBottomMetres: 0.06,
      heightMetres: 0.16,
      positionMetres: [0, 2.03, 0],
      color: BODY,
    },
    { shape: 'box', sizeMetres: [0.17, 0.26, 0.16], positionMetres: [0, 2.24, 0], color: BODY },
    // Eyes, on the flat front of the head
    {
      shape: 'box',
      sizeMetres: [0.03, 0.02, 0.01],
      positionMetres: [-0.04, 2.29, 0.083],
      color: FACE,
    },
    {
      shape: 'box',
      sizeMetres: [0.03, 0.02, 0.01],
      positionMetres: [0.04, 2.29, 0.083],
      color: FACE,
    },
  ] satisfies PropPart[] as PropPart[],
  /**
   * Its legs and arms, which swing from the top of each part (hip or shoulder) as it walks.
   * side: -1 is its left (-x), 1 its right.
   */
  limbs: [
    { kind: 'leg', side: -1, part: leg(-0.08) },
    { kind: 'leg', side: 1, part: leg(0.08) },
    { kind: 'arm', side: -1, part: arm(-0.16) },
    { kind: 'arm', side: 1, part: arm(0.16) },
  ] as { kind: 'leg' | 'arm'; side: -1 | 1; part: PropPart }[],
  /**
   * Its smile: a thin pale curve across the front of the head, low in the middle and rising at
   * the ends towards the eyes.
   */
  smile: {
    /** From one end to the other, metres (the head is 0.17 m wide). */
    widthMetres: 0.16,
    /** Height of the middle of the curve above the floor, metres. */
    bottomHeightMetres: 2.15,
    /** How much higher the ends are than the middle, metres. */
    riseMetres: 0.11,
    /** Shape of the curve: the ends rise by (distance from the middle) to this power; 2 is a U. */
    curvePower: 2.4,
    /** Thickness of the line, metres. */
    thicknessMetres: 0.012,
    /** How far in front of the head's centre it sits, metres (the face is 0.08 m in front). */
    forwardMetres: 0.082,
    /** Straight pieces the curve is drawn with. */
    segments: 24,
    color: FACE,
  },
  /**
   * Its jerky walk: each step snaps quickly into the next pose, then holds still until the next
   * step. Legs swing one way and arms the other; it drops a little as the legs spread so its
   * feet stay on the floor.
   */
  walk: {
    /** Distance walked each step, metres. Each step also makes a tapping footstep. */
    stepLengthMetres: 0.9,
    /** How far each leg swings forward or back from straight down, degrees. */
    legSwingDegrees: 24,
    /** How far each arm swings forward or back from straight down, degrees. */
    armSwingDegrees: 16,
    /** Share of each step spent snapping into the new pose, 0 to 1; it holds still for the rest. */
    snapShare: 0.18,
  },
  /**
   * The tapping it makes: a dry tap with every step, and now and then a burst of fingertip
   * clicks. Generated in code. Heard only within range, louder the closer it is, and muffled
   * while walls stand between it and the player.
   */
  sound: {
    /** Furthest away it can be heard, metres in a straight line (walls do not count). */
    hearingRangeMetres: 50,
    /** Loudness right next to the player, 0 to 1. */
    volume: 0.6,
    /**
     * How loudness falls with distance: share of the range left, raised to this power. 1 falls
     * evenly; higher values stay quiet for longer and rise more sharply up close.
     */
    falloffPower: 1.5,
    /** Brightest the taps sound with nothing in the way, Hz (a low-pass filter's cutoff). */
    clearCutoffHz: 9000,
    /** How dull the taps sound behind walls, Hz (a low-pass filter's cutoff). */
    muffledCutoffHz: 650,
    /** Loudness behind walls, as a share of loudness in the open, 0 to 1. */
    muffledShare: 0.6,
    /** How quickly loudness and muffling follow changes, seconds (time constant). */
    smoothingSeconds: 0.12,
    /** Each tap is a short burst of noise through a band-pass filter, dying away fast. */
    /** A tap with every step (see walk.stepLengthMetres). */
    footstep: {
      /** Loudness, 0 to 1. */
      gain: 1,
      /** Centre of the band of noise, Hz. */
      bandHz: 1300,
      /** Narrowness of the band (filter Q). */
      bandQ: 1.4,
      /** Time to die away, seconds. */
      decaySeconds: 0.07,
      /** Random change in pitch from tap to tap, as a share, 0 to 1. */
      pitchVariation: 0.15,
    },
    fingers: {
      /** Loudness, 0 to 1. */
      gain: 0.45,
      bandHz: 3300,
      bandQ: 3,
      decaySeconds: 0.02,
      pitchVariation: 0.25,
      /** Quiet time between bursts of clicks, seconds: random between these. */
      minGapSeconds: 2,
      maxGapSeconds: 6,
      /** Clicks in each burst: random between these. */
      minClicks: 3,
      maxClicks: 7,
      /** Time between clicks in a burst, seconds. */
      clickSpacingSeconds: 0.11,
      /** Random change in that time from click to click, as a share, 0 to 1. */
      spacingVariation: 0.45,
    },
    /** Length of the stored noise the taps are cut from, seconds. */
    noiseSeconds: 0.5,
  },
  /** Its marker on the mini map, shown only where the player has walked. */
  map: {
    color: '#d0302a',
    /** Diameter of the marker, CSS pixels. */
    diameterPx: 7,
  },
};
