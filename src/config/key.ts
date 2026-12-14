/**
 * How the object hiding the key gives itself away (design decision 27): now and then a band across
 * it flickers a little brighter, with a faint colour fringe, like a bad video tape, and it hums faintly while there is a clear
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
     * A faint colour fringe along the object's edges within the band: coloured copies of it,
     * shifted a little sideways and set just behind it, so only the edge sticking out shows.
     */
    fringe: {
      /** The copies: colour, and which side they shift to (-1 left, 1 right). */
      copies: [
        { color: '#ff2a2a', side: -1 },
        { color: '#2affff', side: 1 },
      ],
      /** How far they shift, metres (so the fringe looks thinner the further away it is). */
      widthMetres: 0.004,
      /** Thickest the fringe may look up close, degrees of view (it is capped to this). */
      maxWidthDegrees: 0.3,
      /** How strongly they show, 0 to 1 (they add light to what is behind them). */
      alpha: 0.15,
      /** How far behind the object they sit, metres (so the object hides all but the edge). */
      behindMetres: 0.02,
    },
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
    /**
     * The constant electrical buzz: heard furthest, through walls. It must stand apart from the
     * room's own hum of the lights (60 Hz mains and its harmonics, 120 Hz and up), so it is at a
     * pitch that is no multiple of mains, and throbs slowly instead of holding steady.
     */
    buzz: {
      /** Pitch of the buzz, Hz: not a multiple of 50 or 60, so it clashes with the room's hum. */
      hz: 167,
      /** Loudness of the buzz, as a share of volume, 0 to 1. */
      gain: 0.12,
      /** Cuts the buzz's lowest, boomy part below this, Hz (a high-pass filter). */
      highpassHz: 110,
      /** The slow throb: times a second, and how deep, 0 (steady) to 1 (fully off and on). */
      throbHz: 2.3,
      throbDepth: 0.7,
      /** Furthest away it can be heard, metres of walking (the route, not through walls). */
      rangeMetres: 40,
      /** Brightest it sounds with nothing in the way, Hz (a low-pass filter's cutoff). */
      clearCutoffHz: 6000,
      /** How dull it sounds behind walls, Hz (a low-pass filter's cutoff; above its pitch). */
      muffledCutoffHz: 700,
    },
    /** A soft hiss of static: heard in the corridors next to the key's room. */
    hiss: {
      /** Loudness, as a share of volume, 0 to 1 (the band filter takes much of it away). */
      gain: 0.25,
      /** Furthest away it can be heard, metres of walking (the route, not through walls). */
      rangeMetres: 15,
      /**
       * Its own falloff power (see falloffPower): 1 grows steadily louder all the way in, so it
       * is clear when the player is getting closer.
       */
      falloffPower: 1,
      /**
       * Only noise in a high band is heard, so it stands apart from the room's low hum: centre,
       * Hz, and narrowness (filter Q).
       */
      bandHz: 4500,
      bandQ: 0.9,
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
    /**
     * The sound of picking up the key: a single plink, like a small tubular bell struck once,
     * ringing for a moment, then a soft thud as it drops into a pocket, which damps the ring. Not
     * tied to distance.
     */
    pickup: {
      /** Loudness, 0 to 1. */
      gain: 0.05,
      /** Pitch of its lowest partial, Hz. */
      hz: 620,
      /** Random change in the pitch each time, as a share, 0 to 1 (all partials move together). */
      pitchVariation: 0.06,
      /**
       * The partials of a struck tube (a tubular bell): pitch as a multiple of hz (uneven, as a
       * free tube rings, which gives the clang), loudness, and time to die away, seconds (the
       * higher ones die sooner, leaving the low ring).
       */
      partials: [
        { ratio: 1, gain: 1, decaySeconds: 1.8 },
        { ratio: 2.756, gain: 0.7, decaySeconds: 1.2 },
        { ratio: 5.404, gain: 0.45, decaySeconds: 0.7 },
        { ratio: 8.933, gain: 0.3, decaySeconds: 0.4 },
        { ratio: 13.344, gain: 0.18, decaySeconds: 0.25 },
      ],
      /**
       * The thud as it drops into the pocket: a low sine whose pitch falls as it dies away. When
       * it starts after the plink, seconds; its pitch from and to, Hz; time to die away,
       * seconds; and loudness, 0 to 1.
       */
      thud: { delaySeconds: 0.6, startHz: 120, endHz: 55, decaySeconds: 0.1, gain: 0.22 },
      /** How quickly the pocket damps the plink's ring once the thud starts, seconds (to die away). */
      dampSeconds: 0.12,
    },
  },
};
