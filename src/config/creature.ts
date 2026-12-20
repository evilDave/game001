/**
 * The creature: about 4.5 m long from foot to head, folded under the ceiling with its back
 * nearly flat and its head hanging down in front at about the player's eye level. Stick-thin
 * and wiry: bent knees and elbows, long thin fingers, ribs showing. No eyes; a dark red,
 * disappointed frown. It roams the maze; when it sees the player it chases them at double
 * speed, and after losing sight of them follows the trail they walked for a while. Touching the
 * player loses the round.
 */
export const CREATURE_CONFIG = {
  /** Walking speed while roaming, as a share of the player's walking speed, 0 to 1. */
  speedShareOfPlayer: 0.2,
  /** Speed while chasing or following the player's trail, as a multiple of the roaming speed. */
  huntSpeedMultiplier: 2,
  /** Furthest away it can see the player, metres. Only walls block its view; it sees all round. */
  sightRangeMetres: 20,
  /** Step between the points checked along its line of sight, metres. */
  sightStepMetres: 0.1,
  /** How long it follows the player's trail after losing sight of them, seconds. */
  trackSeconds: 20,
  /**
   * How close it has to get to catch the player, metres (from the middle of it, on the floor,
   * to the player). Its head hangs about 0.6 m in front of its middle.
   */
  catchDistanceMetres: 1.1,
  /** Closest it may start a round to the player, metres in a straight line. */
  minStartDistanceMetres: 30,
  /** Tries to find a starting cell that far away; after that, the farthest one tried is used. */
  maxStartTries: 200,
  /** Fastest it turns to face where it walks, degrees per second. */
  turnSpeedDegrees: 270,
  /** Sides used to draw its round parts. */
  cylinderSegments: 8,
  /** Its almost black colour. */
  bodyColor: '#0b0a08',
  /**
   * Its shape. Angles are degrees from straight down (for hanging parts) or straight up (for the
   * body), positive leaning forward. Thicknesses are diameters.
   */
  body: {
    legs: {
      /** Distance between the hips, metres. */
      hipSpacingMetres: 0.12,
      thighLengthMetres: 1.05,
      shinLengthMetres: 1.05,
      /** Thickness at the hip, at the knee and at the foot, metres. */
      hipThicknessMetres: 0.04,
      kneeThicknessMetres: 0.026,
      footThicknessMetres: 0.02,
      /** How far the knees are bent, degrees (the thigh leans forward by half of this). */
      kneeBendDegrees: 34,
      /** Size of the knobbly knee joint, metres. */
      kneeKnobMetres: 0.045,
    },
    torso: {
      lengthMetres: 1.4,
      /** Thickness at the hips and at the shoulders, metres. */
      hipThicknessMetres: 0.07,
      shoulderThicknessMetres: 0.15,
      /** How far it leans forward from upright, degrees: near 90 is a flat back. */
      leanDegrees: 72,
    },
    ribs: {
      count: 6,
      /** Where the ribs start and end along the body, as shares of its length from the hips. */
      fromShare: 0.4,
      toShare: 0.9,
      /** Thickness of each rib, metres. */
      thicknessMetres: 0.012,
      /** How much wider than the body the ribs stand out, as a share. */
      standOutShare: 0.25,
    },
    arms: {
      /** Distance between the shoulders, metres. */
      shoulderSpacingMetres: 0.18,
      upperLengthMetres: 0.9,
      foreLengthMetres: 0.85,
      /** Thickness at the shoulder, elbow and wrist, metres. */
      shoulderThicknessMetres: 0.032,
      elbowThicknessMetres: 0.022,
      wristThicknessMetres: 0.016,
      /** How far the upper arms hang forward of straight down, degrees. */
      hangDegrees: -8,
      /** How far the elbows bend forward, degrees. */
      elbowBendDegrees: 28,
      /** Size of the knobbly elbow joint, metres. */
      elbowKnobMetres: 0.035,
    },
    fingers: {
      count: 3,
      lengthMetres: 0.38,
      thicknessMetres: 0.01,
      /** How far apart the fingers fan out, degrees between neighbours. */
      spreadDegrees: 14,
      /** How far they curl forward, degrees. */
      curlDegrees: 18,
    },
    neck: {
      lengthMetres: 0.75,
      thicknessMetres: 0.04,
      /** How far it hangs forward of straight down from the shoulders, degrees. */
      hangDegrees: 28,
    },
    /**
     * The head: a thin oval disc, like a sheet of paper, hanging from the neck facing forward,
     * gouged on both sides.
     */
    head: {
      widthMetres: 0.22,
      heightMetres: 0.32,
      /** Front to back, metres. */
      thicknessMetres: 0.006,
      /** Sides used to draw its edge. */
      edgeSegments: 32,
      /**
       * Deep gouges, as if clawed: thick, rough, jagged marks cut through the black. Drawn once
       * onto a generated texture, at random. Sizes are in pixels of that texture.
       */
      gouges: {
        /** Width and height of the texture, pixels. */
        textureSizePx: 256,
        /** Gouges on each head: random between these. */
        minCount: 3,
        maxCount: 6,
        /** Length of a gouge, as a share of the texture's size: random between these. */
        minLengthShare: 0.25,
        maxLengthShare: 0.6,
        /** Widest a gouge gets in the middle, pixels: random between these. */
        minWidthPx: 6,
        maxWidthPx: 14,
        /** Points along each gouge; more points make it more jagged. */
        points: 9,
        /** How far each point strays sideways, pixels. */
        jaggedPx: 5,
        /** The colour showing through the gouge. */
        color: '#3d352c',
        /** The rim around each gouge, slightly lighter, where the surface is torn. */
        rimColor: '#5a5046',
        /** Width of the rim, pixels. */
        rimPx: 2,
        /** Most the set of gouges leans from straight across, degrees. */
        maxTiltDegrees: 35,
        /** Most each gouge leans away from the others, degrees (claw marks run roughly together). */
        tiltVariationDegrees: 18,
        /** Gouge middles stay at least this far from the texture's edges, as a share of its size. */
        edgeMarginShare: 0.2,
      },
    },
  },
  /**
   * Its frown: a thin dark red curve across the face, high in the middle and drooping at the ends.
   */
  frown: {
    /** From one end to the other, metres (the head is 0.22 m wide). */
    widthMetres: 0.12,
    /** Height of the middle of the curve below the centre of the head, metres. */
    belowCentreMetres: 0.05,
    /** How much lower the ends are than the middle, metres. */
    droopMetres: 0.05,
    /** Shape of the curve: the ends droop by (distance from the middle) to this power. */
    curvePower: 2,
    /** Thickness of the line, metres. */
    thicknessMetres: 0.011,
    /** Straight pieces the curve is drawn with. */
    segments: 24,
    /** Dark blood red. */
    color: '#5c0b0b',
  },
  /**
   * Its jerky walk: each step snaps quickly into the next pose, then holds still until the next
   * step. Legs swing one way and arms the other; it drops a little as the legs spread so its
   * feet stay on the floor.
   */
  walk: {
    /** Distance walked each step, metres. Each step also makes a tapping footstep. */
    stepLengthMetres: 1.1,
    /** How far each leg swings forward or back from its resting angle, degrees. */
    legSwingDegrees: 20,
    /** How far each arm swings forward or back from its resting angle, degrees. */
    armSwingDegrees: 14,
    /** Share of each step spent snapping into the new pose, 0 to 1; it holds still for the rest. */
    snapShare: 0.18,
  },
  /**
   * Its sounds, generated in code. Tapping (a dry tap with every step, and now and then a burst
   * of fingertip clicks) plays only while it is chasing or following the player's trail: louder
   * the closer it is, and muffled while walls stand between them. A long, distorted, low groan
   * plays the moment it spots the player.
   */
  sound: {
    /** Furthest away it can be heard, metres in a straight line (walls do not count). */
    hearingRangeMetres: 50,
    /** Loudness of the tapping right next to the player, 0 to 1. */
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
    /**
     * A tap with every step (see walk.stepLengthMetres): a short burst of noise through a
     * band-pass filter, dying away fast.
     */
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
    /**
     * The groan when it spots the player: a few slightly out-of-tune low voices sliding down in
     * pitch, shaped into a dull "uhh" by vowel filters, then distorted.
     */
    groan: {
      /** Loudness right next to the player, 0 to 1 (it falls with distance like the tapping). */
      volume: 0.7,
      /** Length, seconds. */
      durationSeconds: 3.4,
      /** Time to swell up, and to fade away at the end, seconds. */
      attackSeconds: 0.35,
      releaseSeconds: 1.4,
      /** Pitch at the start and at the end, Hz. */
      startHz: 92,
      endHz: 52,
      /** Detuning of each voice from the pitch, cents (100 cents is a semitone). */
      voiceDetuneCents: [-14, 0, 11],
      /** A slow, uneven wobble in pitch. */
      vibrato: { rateHz: 4.3, depthHz: 2.5 },
      /** Vowel filters (band-pass) that make it sound like a voice. */
      formants: [
        { hz: 180, q: 1, gain: 0.8 },
        { hz: 520, q: 5, gain: 1 },
        { hz: 920, q: 7, gain: 0.55 },
        { hz: 2400, q: 9, gain: 0.2 },
      ],
      /** Breathy noise mixed in, 0 to 1. */
      breathGain: 0.25,
      /** Strength of the distortion: higher is harsher. */
      distortion: 60,
      /** Softens the distortion's harshness, Hz (a low-pass filter's cutoff). */
      toneCutoffHz: 2600,
      /** Shortest time between groans, seconds, so a flickering line of sight does not repeat it. */
      cooldownSeconds: 10,
    },
    /**
     * The sound of being caught (design decision 42), the one loud sound in the game: the room hum
     * cuts dead, and a short, harsh crash plays (a dissonant low drone, a burst of noise and a
     * scrape rising in pitch, all distorted), then silence.
     */
    caught: {
      /** Loudness, 0 to 1. */
      volume: 0.8,
      /** Length, seconds (it dies away over this). */
      durationSeconds: 1.1,
      /** Time it takes to hit full loudness, seconds. */
      attackSeconds: 0.005,
      /** Time the room hum takes to cut out, seconds (just enough to avoid a click). */
      humCutSeconds: 0.02,
      /** The drone: out-of-tune sawtooth voices (detune in cents) around a low pitch, Hz. */
      drone: { hz: 55, voiceDetuneCents: [-40, 0, 35], gain: 0.6 },
      /** The crash: noise through a low-pass filter (cutoff Hz, Q). */
      crash: { cutoffHz: 1400, q: 0.7, gain: 1 },
      /** The scrape: noise through a narrow band-pass filter (Q) sweeping up, Hz from and to. */
      scrape: { startHz: 300, endHz: 2600, q: 6, gain: 0.7 },
      /** Strength of the distortion: higher is harsher. */
      distortion: 80,
      /** Softens the distortion's harshness, Hz (a low-pass filter's cutoff). */
      toneCutoffHz: 4500,
      /** Length of the stored noise it is cut from, seconds. */
      noiseSeconds: 1.5,
    },
  },
  /** Its marker on the mini map, shown only on cells the player has already seen. */
  map: {
    color: '#d0302a',
    /** Diameter of the marker, CSS pixels. */
    diameterPx: 7,
  },
  /**
   * In multiplayer the host's browser moves the creature and sends where it is to the guests
   * (add-creature-to-multiplayer design.md decision 5).
   */
  multiplayer: {
    /** How often the host sends where it is while it moves, times a second. */
    updatesPerSecond: 5,
    /**
     * How far in the past guests draw it, seconds, eased between the host's messages (more than
     * one gap between them, so there is always a message either side).
     */
    drawDelaySeconds: 0.25,
    /** How many of the host's latest messages a guest keeps, to ease between. */
    placesKept: 6,
  },
};
