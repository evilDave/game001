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
};
