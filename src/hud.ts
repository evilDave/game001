import { GAME_CONFIG } from './config/game';

function element(id: string): Element {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el;
}

/**
 * Show or hide an element through its `hidden` attribute. (The `hidden` property exists only on
 * HTML elements; setting it on the SVG key icon silently does nothing.)
 */
function setShown(el: Element, shown: boolean) {
  el.toggleAttribute('hidden', !shown);
}

/**
 * The on-screen bits over the 3D view: the "look closer" prompt (a button when playing by
 * touch), messages and the key icon.
 */
export class Hud {
  private readonly prompt = element('prompt');
  private readonly interactButton = element('look-button');
  private readonly message = element('message');
  private readonly keyIcon = element('key-icon');
  private messageSecondsLeft = 0;
  private touchMode = false;
  private promptVisible = false;

  /** onInteract runs when the touch "look closer" button is tapped. */
  constructor(onInteract: () => void) {
    this.prompt.textContent = GAME_CONFIG.text.interactPrompt;
    this.interactButton.textContent = GAME_CONFIG.text.interactButton;
    this.interactButton.addEventListener('click', onInteract);
    this.reset();
  }

  /** Playing by touch shows a button to look closer instead of the keyboard prompt. */
  setTouchMode(touch: boolean) {
    this.touchMode = touch;
    this.showPrompt(this.promptVisible);
  }

  /** Hide everything, for the start of a round. */
  reset() {
    this.showPrompt(false);
    this.showKey(false);
    this.messageSecondsLeft = 0;
    setShown(this.message, false);
  }

  /** Advance by dt seconds: messages go away once their time is up. */
  update(dt: number) {
    if (this.messageSecondsLeft <= 0) return;
    this.messageSecondsLeft -= dt;
    if (this.messageSecondsLeft <= 0) setShown(this.message, false);
  }

  showPrompt(visible: boolean) {
    this.promptVisible = visible;
    setShown(this.prompt, visible && !this.touchMode);
    setShown(this.interactButton, visible && this.touchMode);
  }

  showMessage(text: string, seconds: number) {
    this.message.textContent = text;
    setShown(this.message, true);
    this.messageSecondsLeft = seconds;
  }

  showKey(visible: boolean) {
    setShown(this.keyIcon, visible);
  }
}
