/** Global rendering and frame-loop settings. */
export const RENDERING_CONFIG = {
  /** Smooth jagged edges. */
  antialias: true,
  /** Colour behind everything, where no geometry is drawn. Hex. */
  clearColor: '#000000',
  /** Longest frame step the game simulates, seconds. Stops huge jumps after a stall or tab switch. */
  maxFrameTimeSeconds: 0.1,
  /** Anisotropic filtering level for textures; keeps floors and ceilings sharp at shallow angles. */
  textureAnisotropy: 8,
  /**
   * The level is built in square chunks of this many cells, so only nearby walls are checked for
   * collisions and only chunks in view are drawn.
   */
  chunkSizeCells: 8,
  /**
   * Lighting is worked out ahead of time at points on each surface and blended between them.
   * More points look smoother but take longer to build.
   */
  bakedLighting: {
    /** Points across each floor and ceiling cell, and along each wall face, in each direction. */
    subdivisionsPerCell: 4,
    /** Points up each wall face. */
    wallRows: 5,
  },
};
