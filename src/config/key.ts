/**
 * How the object hiding the key gives itself away (design decision 27): now and then it glitches
 * like a bad video tape, and it buzzes with static while there is a clear line between it and the
 * player. (It is also spotless where the other objects are worn: see the theme's props.wear.)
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
    /**
     * A thin colour fringe along the object's edges: coloured copies of it, shifted a little
     * sideways and set just behind it, so only the edge sticking out past it shows.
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
      alpha: 0.35,
      /** How far behind the object they sit, metres (so the object hides all but the edge). */
      behindMetres: 0.02,
    },
    /**
     * The fringe shows only in a horizontal band across part of the object, like a video tape's
     * tracking line, at a random height each flicker.
     */
    band: {
      /** The band's height, as a share of the object's height, 0 to 1. */
      heightShare: 0.25,
    },
    /** It is stronger while the player looks straight at the object. */
    lookingAt: {
      /**
       * How much stronger (fringe width and strength, band height) when looked straight at;
       * 1 is no stronger.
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
     * Furthest away it can be heard, metres in a straight line. It is heard only while nothing
     * stands between it and the player, whichever way they face.
     */
    hearingRangeMetres: 30,
    /** Loudness right next to it, 0 to 1. */
    volume: 0.22,
    /**
     * How loudness falls with distance: share of the range left, raised to this power. Below 1 it
     * stays nearly as loud over most of the range, fading only towards its far end.
     */
    falloffPower: 0.35,
    /** How quickly loudness follows changes, seconds (time constant). */
    smoothingSeconds: 0.1,
    /** Length of the random noise the static is cut from, seconds. */
    noiseSeconds: 1,
    /** The constant electrical buzz. */
    buzz: {
      /** Pitch of the buzz, Hz (mains hum is 100 or 120). */
      hz: 120,
      /** Loudness of the buzz, 0 to 1. */
      gain: 0.22,
      /** Cuts the buzz's lowest, boomy part below this, Hz (a high-pass filter). */
      highpassHz: 240,
      /** Soft hiss of static under the buzz, 0 to 1. */
      hissGain: 0.08,
    },
    /** Pops and crackles in the static. */
    crackle: {
      /** Average crackles a second. */
      perSecond: 7,
      /** Loudness of the loudest crackle, 0 to 1. */
      gain: 0.7,
      /** Time a crackle takes to die away, seconds. */
      decaySeconds: 0.025,
      /** Only noise above this is heard in a crackle, Hz (a high-pass filter). */
      highpassHz: 2000,
    },
    /** The short burst of broken noise as each glitch starts. */
    glitch: {
      /** Loudness, as a share of the buzz's loudness at the same distance. */
      gain: 0.5,
      /** How long it lasts, seconds. */
      durationSeconds: 0.12,
      /** How often the noise jumps to a new random sound, seconds. */
      stepSeconds: 0.03,
      /** Lowest and highest centre of the band of noise it jumps between, Hz. */
      minBandHz: 300,
      maxBandHz: 6000,
      /** Narrowness of that band (filter Q). */
      bandQ: 3,
      /** Lowest and highest pitch of the bleeping tone under the noise, Hz. */
      minToneHz: 180,
      maxToneHz: 1800,
      /** Loudness of the tone, as a share of the noise, 0 to 1. */
      toneGain: 0.35,
      /** Chance at each jump that it drops out to silence, 0 to 1. */
      dropoutChance: 0.25,
      /** Harshness of the distortion it goes through. */
      distortion: 30,
    },
  },
};
