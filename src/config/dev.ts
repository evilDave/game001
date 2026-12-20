/** The hidden development menu (design decision 28). */
export const DEV_CONFIG = {
  /** Where the dev settings are kept in the browser (localStorage key). */
  storageKey: 'game001.dev',
  /**
   * While playing, in a tab signed in to the admin page, this key opens or closes the dev menu over the
   * running game, freeing the mouse (KeyboardEvent.code).
   */
  livePanelKey: 'Backquote',
  /** That key as the dev menu names it. */
  livePanelKeyName: 'The ` key',
  /** The button that does the same while playing by touch, in a tab signed in to the admin page. */
  touchButtonText: 'Dev',
  /** The button beside Dev on the start screen that opens the admin page, in the same tab. */
  adminButtonText: 'Admin',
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
  /** The menu's panel: down the right-hand side, or a sheet across the top on an upright phone. */
  layout: {
    /** Width of the panel down the right-hand side, CSS pixels (never wider than the screen). */
    sidePanelWidthPx: 440,
    /**
     * A screen taller than it is wide, and at most this wide, CSS pixels, gets the sheet across
     * the top instead, which leaves the lower part of the game to see and play (a phone held
     * upright).
     */
    uprightSheetMaxWidthPx: 600,
    /** The sheet's share of the screen's height, 0 to 1. */
    uprightSheetHeightShare: 0.4,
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
