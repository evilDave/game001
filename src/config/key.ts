/**
 * How the object hiding the key gives itself away (design decision 27): now and then a band across
 * it flickers a little brighter, like a bad video tape, and it hums faintly while there is a clear
 * line between it and the player. (It is also spotless where the other objects are worn: see the theme's props.wear.)
 */
export const KEY_CONFIG = {
  glitch: {
    /** Shortest quiet time between glitches, seconds. */
    minGapSeconds: 4,
    /** Longest quiet time between glitches, seconds. */
    maxGapSeconds: 9,
    /** How long one glitch lasts, seconds. */
    durationSeconds: 0.33,
    /** How often the glitch flickers to a new random state, seconds. */
    stepSeconds: 0.04,
    /** Chance at each flicker that the glitch shows nothing for that moment, 0 to 1. */
    offChance: 0.3,
    /** How much brighter the band flickers, as a share of the object's own colour, 0 to 1. */
    brightness: 0.25,
    /**
     * It shows only in a horizontal band across part of the object, like a video tape's tracking
     * line, at a random height each flicker.
     */
    band: {
      /** The band's height, as a share of the object's height, 0 to 1. */
      heightShare: 0.33,
    },
    /** It is stronger while the player looks straight at the object. */
    lookingAt: {
      /**
       * How much stronger (brightness and band height) when looked straight at; 1 is no
       * stronger.
       */
      boost: 2,
      /** Within this angle of the middle of the view it is fully stronger, degrees. */
      fullDegrees: 5,
      /** Beyond this angle it is not stronger at all, degrees (it fades in between). */
      noneDegrees: 25,
    },
  },
  sound: {
    /**
     * Overall loudness right next to it, 0 to 1: each part of the sound is a share of this. The
     * parts carry different distances: the buzz through walls a couple of rooms away, the hiss to
     * the corridors next door, and the glitch's sound only in sight (the same room or corridor).
     * Each is louder the closer the player is.
     */
    volume: 0.22,
    /**
     * How each part's loudness falls with distance: share of its range left, raised to this
     * power. Below 1 it stays nearly as loud over most of the range, fading towards its far end.
     */
    falloffPower: 0.35,
    /** How quickly loudness and muffling follow changes, seconds (time constant). */
    smoothingSeconds: 0.1,
    /** Length of the random noise the static is cut from, seconds. */
    noiseSeconds: 1,
    /** The constant, low electrical buzz: heard furthest, through walls. */
    buzz: {
      /** Pitch of the buzz, Hz (mains hum is 100 or 120). */
      hz: 120,
      /** Loudness of the buzz, as a share of volume, 0 to 1 (barely there). */
      gain: 0.05,
      /** Cuts the buzz's lowest, boomy part below this, Hz (a high-pass filter). */
      highpassHz: 240,
      /** Furthest away it can be heard, metres of walking (the route, not through walls). */
      rangeMetres: 40,
      /** Brightest it sounds with nothing in the way, Hz (a low-pass filter's cutoff). */
      clearCutoffHz: 6000,
      /** How dull it sounds behind walls, Hz (a low-pass filter's cutoff). */
      muffledCutoffHz: 500,
    },
    /** A soft hiss of static: heard in the corridors next to the key's room. */
    hiss: {
      /** Loudness, as a share of volume, 0 to 1. */
      gain: 0.02,
      /** Furthest away it can be heard, metres of walking (the route, not through walls). */
      rangeMetres: 15,
    },
    /**
     * As each glitch starts, the buzz briefly crossfades to a different, lower machine hum full of
     * stuttering static, then back.
     */
    glitch: {
      /** Loudness of the other hum, as a share of volume, 0 to 1. */
      gain: 0.6,
      /**
       * Furthest away it can be heard, metres in a straight line; only while nothing stands
       * between the object and the player (whichever way they face).
       */
      rangeMetres: 20,
      /** Time to fade across each way, seconds. */
      fadeSeconds: 0.05,
      /** Time the other hum holds between the fades, seconds. */
      holdSeconds: 0.12,
      /** The machine hum: a low sawtooth and an overtone, dulled. */
      hum: {
        hz: 74,
        /** The overtone's pitch, as a multiple of hz (slightly off a whole number, to beat). */
        overtoneRatio: 2.02,
        /** The overtone's loudness, as a share of the hum's. */
        overtoneGain: 0.5,
        /** Loudness of the hum, 0 to 1. */
        gain: 0.2,
        /** Cuts the hum's harsh top above this, Hz (a low-pass filter). */
        lowpassHz: 900,
      },
      /** Static over the hum, stuttering on and off. */
      static: {
        /** Loudness, 0 to 1. */
        gain: 0.3,
        /** Centre and narrowness (filter Q) of its band of noise. */
        bandHz: 2200,
        bandQ: 0.8,
        /** How fast it stutters, times a second. */
        stutterHz: 31,
        /** How deeply it stutters, 0 (steady) to 1 (fully off and on). */
        stutterDepth: 0.7,
      },
    },
  },
};
