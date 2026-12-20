/**
 * Escaping into the light (design decision 29): on reaching the crack the player loses control,
 * slides sideways and turns until it is straight ahead in the middle of the view, then is pulled
 * into it, slowly at first and faster and faster, as it opens into a doorway of
 * light and the screen fades to white, to a rising "beaming up" tune. Then the win screen, or the
 * next level.
 */
export const ESCAPE_CONFIG = {
  /** From reaching the crack to a fully white screen, seconds (lining up, then the pull). */
  durationSeconds: 3,
  /**
   * Share of the time spent lining up, 0 to 1: sliding sideways and turning (smoothly) until the
   * crack is straight ahead, in the middle of the view. The pull takes the rest.
   */
  alignShare: 0.3,
  /**
   * How the pull speeds up: the share of the way travelled is the share of the pull's time gone,
   * raised to this power (1 is steady; higher starts slower and ends faster).
   */
  pullPower: 2.5,
  /** How close to the wall the pull ends, metres (just beyond the camera's near clip). */
  stopDistanceMetres: 0.1,
  /**
   * The sound of the crack of light appearing (design decision 42): one deep, distant whump, under
   * a faint high shimmer that swells in and fades away, from no direction. Not heard by a player
   * joining a round whose crack is already open.
   */
  crackSound: {
    /** Time after the crack appears before it is heard, seconds (after the key's pickup sound). */
    delaySeconds: 1,
    /** Overall loudness, 0 to 1. */
    volume: 0.5,
    /**
     * The whump: a low tone falling in pitch (Hz from and to), and a rumble of noise through a
     * low-pass filter (cutoff Hz, Q), both dying away over decaySeconds.
     */
    whump: {
      startHz: 70,
      endHz: 32,
      toneGain: 0.9,
      rumbleCutoffHz: 180,
      rumbleQ: 0.7,
      rumbleGain: 0.7,
      decaySeconds: 1.2,
    },
    /**
     * The shimmer: two slightly detuned high tones (Hz, and how far apart, cents) with a flutter
     * in their loudness (times a second, and depth 0 to 1), swelling in over attackSeconds and
     * fading over releaseSeconds. Its pitch is where the escape tune's swell ends.
     */
    shimmer: {
      hz: 1760,
      detuneCents: 9,
      gain: 0.05,
      flutterHz: 7,
      flutterDepth: 0.35,
      attackSeconds: 1.2,
      releaseSeconds: 1.8,
    },
    /** Length of the stored noise the rumble is cut from, seconds. */
    noiseSeconds: 1.5,
  },
  /** The crack opening into a doorway of light. */
  open: {
    /** Width it opens to, metres. */
    widthMetres: 1,
    /**
     * Share of the time before it starts to open, 0 to 1 (once lined up); it is fully open at
     * the end.
     */
    startShare: 0.3,
    /**
     * How the opening speeds up: the share of the width opened is the share of its time gone,
     * raised to this power (higher stays a slit longer, then rushes open at the end).
     */
    power: 3.5,
  },
  /** The white that fills the screen. */
  white: {
    /** Share of the time before the screen starts to turn white, 0 to 1. */
    startShare: 0.75,
    /** Time the screen stays fully white while the tune's last chord rings, seconds. */
    holdSeconds: 1.2,
    /**
     * Time the white takes to fade away as the win screen appears, or the next level, seconds.
     */
    fadeOutSeconds: 0.8,
  },
  /**
   * Out of a level that is not the last (design decision 43): once the white has held, the next
   * level's name shows in it, then the white fades away with the player on the next level.
   */
  nextLevel: {
    title: {
      /** Time the name takes to fade in over the white, seconds. */
      fadeInSeconds: 0.6,
      /** Time from the name starting to show until the white starts to fade away, seconds. */
      holdSeconds: 2,
      color: '#4a4636',
      /** Size of the name, CSS rem. */
      sizeRem: 2.4,
      /** Space between its letters, CSS em. */
      letterSpacingEm: 0.12,
    },
    /** Time the next level's room hum takes to fade in as it shows, seconds. */
    humFadeInSeconds: 1.5,
  },
  /** The tune: a rising, shimmering swell with a twinkling arpeggio over it, then a chord. */
  tune: {
    /** Overall loudness, 0 to 1. */
    volume: 0.35,
    /** Time the room hum and other sounds take to fade out under it, seconds. */
    worldFadeSeconds: 0.8,
    /** The swell: two slightly detuned tones gliding steadily up the whole time. */
    glide: {
      /** Pitch it glides from and to, Hz (three octaves up). */
      startHz: 220,
      endHz: 1760,
      /** Loudness, 0 to 1. */
      gain: 0.22,
      /** How far apart the two tones are, cents (a hundredth of a semitone): the shimmer. */
      detuneCents: 9,
      /** Time it takes to swell in at the start, seconds. */
      attackSeconds: 0.4,
      /** A fast flutter in its loudness, speeding up as it rises: times a second, from and to. */
      flutterStartHz: 6,
      flutterEndHz: 18,
      /** How deep the flutter is, 0 (none) to 1 (fully off and on). */
      flutterDepth: 0.35,
    },
    /** Twinkling notes climbing over the swell, faster as it rises. */
    arpeggio: {
      /** Notes a second, from and to. */
      startRate: 6,
      endRate: 20,
      /**
       * The notes it climbs through, again and again, in semitones above the swell's pitch at
       * that moment (a major arpeggio, an octave above).
       */
      semitones: [12, 16, 19, 24, 28, 31],
      /** Loudness of each note, 0 to 1, and time it takes to die away, seconds. */
      gain: 0.1,
      decaySeconds: 0.22,
    },
    /** The last, bright chord as the screen turns white: notes in semitones above endHz. */
    chord: {
      semitones: [0, 4, 7, 12, 16],
      /** Loudness of each note, 0 to 1, and time it takes to die away, seconds. */
      gain: 0.08,
      decaySeconds: 2,
    },
  },
};
