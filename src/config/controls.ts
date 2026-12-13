/**
 * Key bindings, as KeyboardEvent.code values (physical key positions, layout independent), and
 * mouse buttons, as MouseEvent.button values (0 is the main button, usually the left).
 */
export const CONTROLS_CONFIG = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  /** Mouse button that looks closer at (or picks up) the object in the middle of the view. */
  interactMouseButton: 0,
  /** Open or close the large map. */
  map: ['KeyM'],
};
