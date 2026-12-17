import type { AdminHistoryEvent, AdminHistoryGame, AdminHistoryRound } from '../../shared/admin';
import { ADMIN_CONFIG } from '../config/admin';
import { formatTime } from '../formatTime';
import { address, paragraph, when } from './dom';

const TEXT = ADMIN_CONFIG.texts.history;

/** One host's row: their games and the counts worked out from them. */
interface HostRow {
  /** What tells hosts apart: the browser's identifier, or name and address if it sent none. */
  key: string;
  /** The name they used last. */
  name: string;
  /** Other names they have used, most recent first. */
  otherNames: string[];
  /** The address they used last. */
  address: string;
  games: number;
  rounds: number;
  won: number;
  abandoned: number;
  /** Guests let in to their games. */
  players: number;
  /** When they last started a game, milliseconds since 1970. */
  lastPlayed: number;
  /** Newest first. */
  gameList: AdminHistoryGame[];
}

type Column = keyof typeof TEXT.columns;

/** The history, one row per host, sortable by any column; a host's row opens to list their games. */
export class HistoryView {
  private games: AdminHistoryGame[] = [];
  private sortBy: Column = 'lastPlayed';
  /** Largest first, which suits every column but the name and address. */
  private descending = true;
  /** The hosts whose games are listed, by key. */
  private readonly open = new Set<string>();

  constructor(private readonly container: HTMLElement) {}

  show(games: AdminHistoryGame[]): void {
    this.games = games;
    this.draw();
  }

  clear(): void {
    this.games = [];
    this.open.clear();
    this.container.replaceChildren();
  }

  private draw(): void {
    if (this.games.length === 0) {
      this.container.replaceChildren(paragraph(TEXT.empty, 'empty'));
      return;
    }
    const rows = hostRows(this.games);
    rows.sort((a, b) => compare(a[this.sortBy], b[this.sortBy]) * (this.descending ? -1 : 1));

    const result = document.createElement('table');
    result.className = 'history';
    const head = result.createTHead().insertRow();
    for (const column of Object.keys(TEXT.columns) as Column[]) {
      const th = document.createElement('th');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sort';
      const arrow = column === this.sortBy ? (this.descending ? ' ▼' : ' ▲') : '';
      button.textContent = TEXT.columns[column] + arrow;
      button.addEventListener('click', () => this.sort(column));
      th.append(button);
      head.append(th);
    }
    const body = result.createTBody();
    const columns = Object.keys(TEXT.columns).length;
    for (const row of rows) {
      const tr = body.insertRow();
      tr.className = 'host-row';
      tr.addEventListener('click', () => this.toggle(row.key));
      const name = document.createElement('span');
      name.textContent = row.name;
      const nameCell = tr.insertCell();
      nameCell.append(name);
      if (row.otherNames.length > 0) {
        const also = document.createElement('span');
        also.className = 'also';
        also.textContent = ` (${TEXT.alsoCalled.replace('{names}', row.otherNames.join(', '))})`;
        nameCell.append(also);
      }
      tr.insertCell().append(address(row.address));
      for (const n of [row.games, row.rounds, row.won, row.abandoned, row.players]) {
        tr.insertCell().textContent = String(n);
      }
      tr.insertCell().textContent = when(row.lastPlayed);
      if (this.open.has(row.key)) {
        tr.classList.add('open');
        const details = body.insertRow().insertCell();
        details.colSpan = columns;
        details.className = 'host-games';
        details.append(...row.gameList.map(gameDetails));
      }
    }
    this.container.replaceChildren(paragraph(TEXT.hint, 'hint'), result);
  }

  private sort(column: Column): void {
    if (column === this.sortBy) this.descending = !this.descending;
    else {
      this.sortBy = column;
      this.descending = column !== 'name' && column !== 'address';
    }
    this.draw();
  }

  private toggle(key: string): void {
    if (!this.open.delete(key)) this.open.add(key);
    this.draw();
  }
}

/** The history's games gathered by host. */
function hostRows(games: AdminHistoryGame[]): HostRow[] {
  const rows = new Map<string, HostRow>();
  // Newest first, so the first game seen for a host gives their latest name and address.
  const newestFirst = [...games].sort((a, b) => b.startedAt - a.startedAt);
  for (const game of newestFirst) {
    const { host } = game;
    const key = host.browserId || `${host.name}\n${host.address}`;
    let row = rows.get(key);
    if (!row) {
      row = {
        key,
        name: host.name,
        otherNames: [],
        address: host.address,
        games: 0,
        rounds: 0,
        won: 0,
        abandoned: 0,
        players: 0,
        lastPlayed: game.startedAt,
        gameList: [],
      };
      rows.set(key, row);
    }
    if (host.name !== row.name && !row.otherNames.includes(host.name)) {
      row.otherNames.push(host.name);
    }
    row.games += 1;
    row.rounds += game.rounds.length;
    row.won += game.rounds.filter((r) => r.outcome === 'won').length;
    row.abandoned += game.rounds.filter((r) => r.outcome === 'abandoned').length;
    row.players += game.events.filter((e) => e.kind === 'accepted').length;
    row.gameList.push(game);
  }
  return [...rows.values()];
}

function compare(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { sensitivity: 'base' });
}

/** One game in an opened host's list: when, how long, who came and went, and its rounds. */
function gameDetails(game: AdminHistoryGame): HTMLElement {
  const box = document.createElement('div');
  box.className = 'history-game';
  const heading = document.createElement('h4');
  heading.textContent = TEXT.game
    .replace('{code}', game.code)
    .replace('{started}', when(game.startedAt));
  const length =
    game.endedAt === undefined
      ? TEXT.running
      : TEXT.lasted.replace('{time}', formatTime((game.endedAt - game.startedAt) / 1000));
  const meta = paragraph(
    `${length}, ${TEXT.peak.replace('{players}', String(game.peakPlayers))}`,
    'meta',
  );

  const people = document.createElement('ul');
  people.append(listItem(`${TEXT.host} ${game.host.name}`, game.host.address, game.startedAt));
  for (const event of game.events) people.append(eventItem(event));

  const rounds = document.createElement('ul');
  if (game.rounds.length === 0) rounds.append(textItem(TEXT.noRounds));
  for (const round of game.rounds) rounds.append(textItem(roundText(round)));

  box.append(heading, meta, people, rounds);
  return box;
}

function eventItem(event: AdminHistoryEvent): HTMLLIElement {
  let text = `${TEXT.events[event.kind]} ${event.name}`;
  if (event.reason) text += ` (${TEXT.refusals[event.reason] ?? event.reason})`;
  return listItem(text, event.address, event.at);
}

/** A list line: what happened, the address it came from, and when. */
function listItem(text: string, from: string, at: number): HTMLLIElement {
  const li = document.createElement('li');
  li.append(`${when(at)}: ${text}, `, address(from));
  return li;
}

function textItem(text: string): HTMLLIElement {
  const li = document.createElement('li');
  li.textContent = text;
  return li;
}

function roundText(round: AdminHistoryRound): string {
  const start = TEXT.round.replace('{number}', String(round.number));
  switch (round.outcome) {
    case 'playing':
      return `${start} ${TEXT.playing}`;
    case 'not-finished':
      return `${start} ${TEXT.notFinished}`;
    case 'won':
      return `${start} ${TEXT.won.replace('{time}', formatTime(round.seconds))}`;
    case 'abandoned':
      return `${start} ${TEXT.abandoned
        .replace('{names}', round.abandoned.join(', '))
        .replace('{escaped}', String(round.escaped))
        .replace('{players}', String(round.players))
        .replace('{time}', formatTime(round.seconds))}`;
  }
}
