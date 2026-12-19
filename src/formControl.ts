/**
 * Whether a key press went to a form control, such as a box being typed in or a slider in the dev
 * menu, rather than to the game.
 */
export function isForFormControl(e: KeyboardEvent): boolean {
  const target = e.target;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}
