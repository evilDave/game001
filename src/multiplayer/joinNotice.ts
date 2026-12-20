import type { PlayerId, PlayerInfo } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';

function element<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el as T;
}

/**
 * The host's notice that someone wants to join, over the game. It is answered with a key (yes or
 * no) while the host keeps playing with the mouse captured, or with its buttons (by touch, or with
 * the mouse released). Requests queue and are asked about one at a time, oldest first.
 */
export class JoinNotice {
  private readonly box = element<HTMLElement>('join-notice');
  private readonly text = element<HTMLElement>('join-notice-text');
  private readonly yesButton = element<HTMLButtonElement>('join-yes');
  private readonly noButton = element<HTMLButtonElement>('join-no');
  private queue: PlayerInfo[] = [];
  private answer: ((id: PlayerId, accept: boolean) => void) | undefined;
  private touchMode = false;

  constructor() {
    this.yesButton.addEventListener('click', (e) => this.answerFirst(e, true));
    this.noButton.addEventListener('click', (e) => this.answerFirst(e, false));
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.target instanceof HTMLInputElement || !this.queue.length) return;
      const { keys } = MULTIPLAYER_CONFIG;
      if (keys.yes.includes(e.code)) this.answerFirst(e, true);
      else if (keys.no.includes(e.code)) this.answerFirst(e, false);
    });
    this.setTouchMode(false);
  }

  /** Start taking requests for a game; `answer` sends the host's answer. */
  open(answer: (id: PlayerId, accept: boolean) => void): void {
    this.answer = answer;
    this.queue = [];
    this.show();
  }

  /** Stop: the game is over. */
  close(): void {
    this.answer = undefined;
    this.queue = [];
    this.show();
  }

  add(player: PlayerInfo): void {
    // Asked again (a host back after a dropped connection is told again of everyone waiting).
    if (this.queue.some((p) => p.id === player.id)) return;
    this.queue.push(player);
    this.show();
  }

  /** Those asking to join, oldest first. */
  get waiting(): readonly PlayerInfo[] {
    return this.queue;
  }

  /** Answer player `id`, from elsewhere than the notice (the host's list of players). */
  answerFor(id: PlayerId, accept: boolean): void {
    if (!this.queue.some((p) => p.id === id) || !this.answer) return;
    this.queue = this.queue.filter((p) => p.id !== id);
    this.answer(id, accept);
    this.show();
  }

  /** Someone gave up asking. */
  remove(id: PlayerId): void {
    this.queue = this.queue.filter((p) => p.id !== id);
    this.show();
  }

  /** By touch the buttons just say yes and no; with the mouse they also name the keys. */
  setTouchMode(touch: boolean): void {
    this.touchMode = touch;
    const { yes, no } = MULTIPLAYER_CONFIG.text;
    this.yesButton.textContent = touch ? yes.touch : yes.mouse;
    this.noButton.textContent = touch ? no.touch : no.mouse;
  }

  private answerFirst(e: Event, accept: boolean): void {
    const first = this.queue.shift();
    if (!first || !this.answer) return;
    // Neither a click on the game behind (which would look closer) nor a key for anything else.
    e.stopPropagation();
    e.preventDefault();
    this.answer(first.id, accept);
    this.show();
  }

  private show(): void {
    const first = this.queue[0];
    this.box.hidden = !first;
    this.box.classList.toggle('touch', this.touchMode);
    if (first) {
      this.text.textContent = MULTIPLAYER_CONFIG.text.joinRequest.replace('{name}', first.name);
    }
  }
}
