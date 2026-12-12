import { GAME_CONFIG } from './config/game';

function element(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el;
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
    this.message.hidden = true;
  }

  /** Advance by dt seconds: messages go away once their time is up. */
  update(dt: number) {
    if (this.messageSecondsLeft <= 0) return;
    this.messageSecondsLeft -= dt;
    if (this.messageSecondsLeft <= 0) this.message.hidden = true;
  }

  showPrompt(visible: boolean) {
    this.prompt.hidden = !visible;
  }

  showMessage(text: string, seconds: number) {
    this.message.textContent = text;
    this.message.hidden = false;
    this.messageSecondsLeft = seconds;
  }

  showKey(visible: boolean) {
    this.keyIcon.hidden = !visible;
  }
}
