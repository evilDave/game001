import type { PlayerId, PlayerInfo } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import { formatTime } from '../formatTime';
import type { RoundState } from './roundState';

function element<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el as T;
}

const TEXT = MULTIPLAYER_CONFIG.text.hostList;

/** What the host's buttons ask of the rest of the game. */
export interface HostPanelActions {
  /** Remove guest `id` from the game; with `ban`, they cannot ask to join it again. */
  kick(id: PlayerId, ban: boolean): void;
  /** Move guest `id` beside the host. */
  bringHere(id: PlayerId): void;
  /** Move the host beside guest `id`. */
  goTo(id: PlayerId): void;
  /** Answer player `id`, who is asking to join. */
  answer(id: PlayerId, accept: boolean): void;
}

/** Everything the list shows, as it is now. */
export interface HostPanelView {
  /** Everyone in the game. */
  players: ReadonlyMap<PlayerId, PlayerInfo>;
  /** The host's own number. */
  you: PlayerId;
  /** Those away, with when their place stops being held, milliseconds since 1970. */
  away: ReadonlyMap<PlayerId, number>;
  round: RoundState;
  /** The players asking to join, oldest first. */
  waiting: readonly PlayerInfo[];
}

/** One line of the list, kept from one update to the next so a click is never lost. */
interface Row {
  item: HTMLLIElement;
  status: HTMLSpanElement;
  buttons: Partial<Record<'kick' | 'ban' | 'bringHere' | 'goTo', HTMLButtonElement>>;
}

/**
 * The host's list of players on the pause screen (add-rejoining design.md decisions 16 and 17): each player's
 * name and colour, whether they are connected or away, and inside with or without a key, or out;
 * with buttons to kick, ban and move each guest. Under it, the players asking to join, with yes
 * and no. Only the host sees it.
 */
export class HostPanel {
  private readonly box = element<HTMLElement>('host-players');
  private readonly list = element<HTMLUListElement>('host-players-list');
  private readonly waitingTitle = element<HTMLElement>('host-waiting-title');
  private readonly waitingList = element<HTMLUListElement>('host-waiting-list');
  private readonly rows = new Map<PlayerId, Row>();
  private readonly waitingRows = new Map<PlayerId, HTMLLIElement>();
  /** Kick and Ban buttons clicked once, with when their second click stops counting. */
  private readonly confirming = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();

  constructor(private readonly actions: HostPanelActions) {
    element('host-players-title').textContent = TEXT.title;
    this.waitingTitle.textContent = TEXT.waitingTitle;
    // A click on the list must not reach the pause screen behind, which would resume the game.
    this.box.addEventListener('click', (e) => e.stopPropagation());
  }

  /** Show the list, as `view` describes, or hide it (`view` undefined). */
  show(view: HostPanelView | undefined): void {
    this.box.hidden = view === undefined;
    if (!view) return;
    this.updatePlayers(view);
    this.updateWaiting(view.waiting);
  }

  private updatePlayers(view: HostPanelView): void {
    // The host first, then guests in the order they joined.
    const ids = [...view.players.keys()].sort(
      (a, b) => Number(b === view.you) - Number(a === view.you) || a - b,
    );
    for (const [id, row] of this.rows) {
      if (!view.players.has(id)) {
        row.item.remove();
        this.rows.delete(id);
      }
    }
    for (const id of ids) {
      const row = this.rows.get(id) ?? this.makeRow(view.players.get(id)!, id === view.you);
      this.list.append(row.item); // In order, moving it if needed.
      const awayUntil = view.away.get(id);
      const out = view.round.isOut(id);
      const connection =
        awayUntil === undefined
          ? TEXT.connected
          : TEXT.away.replace('{time}', formatTime(Math.max(0, (awayUntil - Date.now()) / 1000)));
      const inRound = view.round.caught.has(id)
        ? TEXT.caught
        : out
          ? TEXT.out
          : view.round.holders.has(id)
            ? TEXT.withKey
            : TEXT.inside;
      row.status.textContent = `${connection} · ${inRound}`;
      // Moving a guest only makes sense while they are connected and inside.
      const movable = awayUntil === undefined && !out && !view.round.over;
      if (row.buttons.bringHere) row.buttons.bringHere.disabled = !movable;
      if (row.buttons.goTo) row.buttons.goTo.disabled = !movable;
    }
  }

  private makeRow(player: PlayerInfo, isYou: boolean): Row {
    const item = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    const { colors } = MULTIPLAYER_CONFIG.figure;
    swatch.style.background = colors[(player.id - 1) % colors.length];
    const name = document.createElement('span');
    name.textContent = isYou ? `${player.name}${TEXT.you}` : player.name;
    const status = document.createElement('span');
    status.className = 'status';
    item.append(swatch, name, status);
    const row: Row = { item, status, buttons: {} };
    if (!isYou) {
      const id = player.id;
      row.buttons.kick = this.confirmButton(TEXT.kick, () => this.actions.kick(id, false));
      row.buttons.ban = this.confirmButton(TEXT.ban, () => this.actions.kick(id, true));
      row.buttons.bringHere = button(TEXT.bringHere, () => this.actions.bringHere(id));
      row.buttons.goTo = button(TEXT.goTo, () => this.actions.goTo(id));
      item.append(row.buttons.bringHere, row.buttons.goTo, row.buttons.kick, row.buttons.ban);
    }
    this.rows.set(player.id, row);
    return row;
  }

  /** A button that does `action` only on a second click within confirmSeconds. */
  private confirmButton(label: string, action: () => void): HTMLButtonElement {
    const b = button(label, () => {
      const timer = this.confirming.get(b);
      if (timer !== undefined) {
        clearTimeout(timer);
        this.confirming.delete(b);
        b.textContent = label;
        action();
        return;
      }
      b.textContent = TEXT.confirm;
      this.confirming.set(
        b,
        setTimeout(() => {
          this.confirming.delete(b);
          b.textContent = label;
        }, MULTIPLAYER_CONFIG.hostList.confirmSeconds * 1000),
      );
    });
    return b;
  }

  private updateWaiting(waiting: readonly PlayerInfo[]): void {
    this.waitingTitle.hidden = waiting.length === 0;
    const ids = new Set(waiting.map((p) => p.id));
    for (const [id, item] of this.waitingRows) {
      if (!ids.has(id)) {
        item.remove();
        this.waitingRows.delete(id);
      }
    }
    for (const player of waiting) {
      if (this.waitingRows.has(player.id)) continue;
      const item = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = player.name;
      item.append(
        name,
        button(TEXT.yes, () => this.actions.answer(player.id, true)),
        button(TEXT.no, () => this.actions.answer(player.id, false)),
      );
      this.waitingList.append(item);
      this.waitingRows.set(player.id, item);
    }
  }
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'play-button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
