/** On-screen controls for touch screens (phones, tablets, touch laptops). */
export const TOUCH_CONFIG = {
  /** Turn and look up or down when dragging on the screen, degrees per pixel dragged. */
  lookSensitivityDegrees: 0.25,
  /** The walking joystick, fixed in the bottom-left corner. */
  joystick: {
    /** Diameter of the joystick's base, pixels. */
    diameterPx: 130,
    /** Diameter of the knob you push around, pixels. */
    knobDiameterPx: 56,
    /** Gap from the left and bottom edges of the screen, pixels. */
    marginPx: 28,
    /** Push smaller than this does nothing, share of the base's radius, 0 to 1. */
    deadZoneShare: 0.2,
  },
  /** Opacity of the joystick and touch buttons, 0 to 1. */
  opacity: 0.35,
  /** Go fullscreen when entering the game by touch, where the browser allows it. */
  fullscreen: true,
};
