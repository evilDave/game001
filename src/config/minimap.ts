/**
 * The map of what the player has seen (any floor with a clear line of sight, at any distance): a small round map in the top-left corner, always on
 * during play, and a large map that opens over the view (M, or tapping the small map by touch).
 * Both turn with the player, so the way they face is always up. Colours are CSS colours.
 */
export const MINIMAP_CONFIG = {
  /** The small map in the corner. */
  corner: {
    /** Diameter on screen, CSS pixels. */
    diameterPx: 150,
    /** Gap from the top and left edges of the screen, CSS pixels. */
    marginPx: 16,
    /** Distance from the player to the map's edge, metres. */
    viewRadiusMetres: 14,
  },
  /** The large map, opened over the view. Play carries on underneath. */
  large: {
    /** Diameter on screen, as a share of the smaller of the screen's width and height, 0 to 1. */
    screenShare: 0.8,
    /** Distance from the player to the map's edge, metres. */
    viewRadiusMetres: 45,
  },
  /** How the map works out what the player has seen. */
  reveal: {
    /**
     * Work out again which cells are in line of sight each time the player has moved this far,
     * metres. Whether they are on screen is checked every frame.
     */
    everyMetres: 0.5,
    /**
     * A cell counts as seen if its centre or any of four points around it can be seen. The
     * points are at the corners of a square this share of the cell's size, 0 to 1.
     */
    samplePointShare: 0.8,
    /**
     * A cell in sight is revealed once any of those points is on screen, tried at each of these
     * heights: shares of the ceiling's height, 0 (the floor) to 1 (the ceiling).
     */
    sampleHeightShares: [0, 0.5, 1],
  },
  /** Resolution of the stored map image, pixels per grid cell (a whole number). */
  imagePixelsPerCell: 16,
  colors: {
    /** Behind the map, where nothing has been explored. */
    background: 'rgba(10, 10, 6, 0.55)',
    /** The ring around the map's edge. */
    border: 'rgba(232, 226, 200, 0.7)',
    /**
     * Floor the player has seen: made from the level's floor covering's colour (its carpet or lino
     * base colour), so each level's map matches its floor. Level 0's carpet gives
     * rgba(214, 196, 130, 0.75).
     */
    floor: {
      /** Turn the covering's hue by this much, degrees. */
      hueShiftDegrees: 5.1,
      /** Multiply the covering's saturation by this (capped at full). */
      saturationTimes: 2.06,
      /** The map colour's lightness, whatever the covering's, percent (0 black to 100 white). */
      lightnessPercent: 67.5,
      /** Opacity, 0 to 1. */
      alpha: 0.75,
    },
    /**
     * Walls next to floor the player has seen: made from the level's wall covering's colour (its
     * wallpaper or paint base colour) in the same way. Level 0's wallpaper gives
     * rgba(90, 76, 36, 0.95).
     */
    wall: {
      hueShiftDegrees: -6.2,
      saturationTimes: 0.97,
      lightnessPercent: 24.7,
      alpha: 0.95,
    },
    /** The arrow marking the player. */
    player: '#ffffff',
    /** Office objects already looked at. */
    checkedObject: 'rgba(150, 140, 120, 0.95)',
    /** The exit, marked once the player has the key. */
    exit: '#ffffff',
    /** The glow around the exit marker. */
    exitGlow: 'rgba(255, 250, 220, 0.9)',
  },
  /** Width of the ring around the map's edge, CSS pixels. */
  borderWidthPx: 2,
  /** The arrow marking the player, pointing the way they face. */
  playerArrow: {
    /** Tip to tail, CSS pixels. */
    lengthPx: 12,
    /** Width across the tail, as a share of the length. */
    widthShare: 0.8,
    /** How far the notch in the tail cuts in, as a share of the length. */
    notchShare: 0.25,
  },
  /** Diameter of an object marker, CSS pixels. */
  checkedObjectDiameterPx: 4,
  /** Diameter of the exit marker, CSS pixels. */
  exitDiameterPx: 7,
  /** Size of the glow around the exit marker, CSS pixels. */
  exitGlowPx: 8,
};
