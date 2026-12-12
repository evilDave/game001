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

/** The on-screen bits over the 3D view: the "look closer" prompt, messages and the key icon. */
export class Hud {
  private readonly prompt = element('prompt');
  private readonly message = element('message');
  private readonly keyIcon = element('key-icon');
  private messageSecondsLeft = 0;

  constructor() {
    this.prompt.textContent = GAME_CONFIG.text.interactPrompt;
    this.reset();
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
    setShown(this.prompt, visible);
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
