import type { PlayerId, PlayerInfo } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { RoundState } from './roundState';

const TEXT = MULTIPLAYER_CONFIG.text.out;

function element(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el;
}

/**
 * The screen a player waits on once they have gone through the crack: every player in the game,
 * and for each whether they are out or still inside, and whether they hold a key.
 */
export class OutScreen {
  private readonly screen = element('out-screen');
  private readonly list = element('out-list');

  constructor() {
    element('out-title').textContent = TEXT.title;
  }

  get shown(): boolean {
    return !this.screen.hidden;
  }

  show(shown: boolean): void {
    this.screen.hidden = !shown;
  }

  /** List `players` as `state` has them; `you` is this player. */
  update(players: ReadonlyMap<PlayerId, PlayerInfo>, state: RoundState, you?: PlayerId): void {
    const lines = [...players.values()]
      .sort((a, b) => a.id - b.id)
      .map((player) => {
        const line = state.escaped.has(player.id)
          ? TEXT.player.out
          : state.holders.has(player.id)
            ? TEXT.player.withKey
            : TEXT.player.withoutKey;
        const li = document.createElement('li');
        // Names are shown as plain text only.
        li.textContent = line.replace('{name}', player.name + (player.id === you ? TEXT.you : ''));
        return li;
      });
    this.list.replaceChildren(...lines);
  }
}
