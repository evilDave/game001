/**
 * How the object hiding the key gives itself away (design decision 27): now and then it glitches
 * like a bad video tape, and it buzzes with static while there is a clear line between it and the
 * player. (How much brighter it looks is GAME_CONFIG.objects.keyBrightness.)
 */
export const KEY_CONFIG = {
  glitch: {
    /** Shortest quiet time between glitches, seconds. */
    minGapSeconds: 4,
    /** Longest quiet time between glitches, seconds. */
    maxGapSeconds: 9,
    /** How long one glitch lasts, seconds. */
    durationSeconds: 0.33,
    /** How often the picture jumps to a new random state during a glitch, seconds. */
    stepSeconds: 0.04,
    /** Furthest the object jumps sideways (across the view), metres. */
    jitterMetres: 0.03,
    /**
     * Coloured ghost copies that split off the object while it glitches: each is offset by
     * rightMetres across the view and upMetres up, plus its own random jitter.
     */
    ghosts: [
      { color: '#ff0000', rightMetres: -0.04, upMetres: 0 },
      { color: '#00ff00', rightMetres: 0.012, upMetres: 0.02 },
      { color: '#0000ff', rightMetres: 0.04, upMetres: -0.006 },
    ],
    /** How strongly the ghosts show, 0 to 1 (they add light to what is behind them). */
    ghostAlpha: 0.6,
    /** Chance at each jump that the object flashes one of flashColors, 0 to 1. */
    flashChance: 0.4,
    /** Colours the object flashes; its own colours are tinted by them. */
    flashColors: ['#ff40ff', '#40ffff', '#ffff40', '#40ff40'],
    /** Chance at each jump that the object vanishes for that moment, leaving only the ghosts. */
    hideChance: 0.2,
  },
  sound: {
    /**
     * Furthest away it can be heard, metres in a straight line. It is heard only while nothing
     * stands between it and the player, whichever way they face.
     */
    hearingRangeMetres: 15,
    /** Loudness right next to it, 0 to 1. */
    volume: 0.35,
    /** How loudness falls with distance: share of the range left, raised to this power. */
    falloffPower: 1.5,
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
    /** The burst of broken noise with each glitch (its length is glitch.durationSeconds). */
    glitch: {
      /** Loudness, 0 to 1. */
      gain: 1,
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
