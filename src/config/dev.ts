/** The hidden development menu (design decision 28). */
export const DEV_CONFIG = {
  /** Typing these letters in order, anywhere, shows or hides the dev button. */
  unlockSequence: 'abc',
  /** Quick taps on the start screen's title that show or hide the dev button (touch). */
  titleTaps: 5,
  /**
   * A tap on the title waits this long for another tap before starting the game, seconds (so
   * the taps can be counted). Mouse clicks on the title start the game at once.
   */
  titleTapWaitSeconds: 0.5,
  /** Where the dev settings are kept in the browser (localStorage key). */
  storageKey: 'game001.dev',
  /**
   * While playing, with the dev button showing, this key opens or closes the dev menu over the
   * running game, freeing the mouse (KeyboardEvent.code).
   */
  livePanelKey: 'Backquote',
  /** That key as the dev menu names it. */
  livePanelKeyName: 'The ` key',
  /**
   * The button that does the same while playing by touch. It shows only while the dev button does
   * and this tab is signed in to the admin page.
   */
  touchButtonText: 'Dev',
  /**
   * Slider ranges for config values with no hand-set range in the dev menu, guessed from the
   * standard value. A number box beside each slider takes any value.
   */
  guessedRange: {
    /** The slider reaches this many times the standard value (and as far below 0 if negative). */
    timesStandard: 3,
    /** The slider's top for a value whose standard is 0. */
    topForZero: 1,
    /** Slider steps are this many decimal places finer than the standard value's first digit. */
    extraStepDigits: 2,
  },
  /** The lights for the key's sounds and glitch. */
  lights: {
    /** A light that is off. */
    offColor: '#3a3a3a',
    /** A light that is on. */
    onColor: '#40ff60',
    /** Brightness of a light that is only just on, 0 to 1 (it is fully bright at 100%). */
    minBrightness: 0.3,
  },
  /** The key's marker on the map, with "Show key on map". */
  keyMarker: {
    color: '#40ff60',
    /** Diameter, CSS pixels. */
    diameterPx: 8,
  },
};
