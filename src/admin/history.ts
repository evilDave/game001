import type { AdminHistoryEvent, AdminHistoryGame, AdminHistoryRound } from '../../shared/admin';
import { ADMIN_CONFIG } from '../config/admin';
import { formatTime } from '../formatTime';
import { address, paragraph, when } from './dom';

const TEXT = ADMIN_CONFIG.texts.history;

/** One person's row: what they did as host and as guest, worked out from the games. */
interface PersonRow {
  /** What tells people apart: the browser's identifier, or name and address if it sent none. */
  key: string;
  /** The name they used last. */
  name: string;
  /** Other names they have used, most recent first. */
  otherNames: string[];
  /** The address they used last. */
  address: string;
  hosted: number;
  visited: number;
  /** Rounds of the games they hosted, and rounds started while they were a guest. */
  rounds: number;
  /** When they last started a game or were let in to one, milliseconds since 1970. */
  lastPlayed: number;
  /** The games they hosted, newest first. */
  hostedGames: AdminHistoryGame[];
  /** The hosts whose games they visited: the games together, by the host's key. */
  hostsVisited: Map<string, Set<AdminHistoryGame>>;
  /** The guests who visited their games: the games together, by the guest's key. */
  guestsHosted: Map<string, Set<AdminHistoryGame>>;
  /** Each time they were seen, to find their latest name and address and their other names. */
  seen: { name: string; address: string; at: number }[];
}

type Column = keyof typeof TEXT.columns;

/**
 * The history, one row per person who hosted or visited a game, sortable by any column; a
 * person's row opens to list who they played with and the games they hosted.
 */
export class HistoryView {
  private games: AdminHistoryGame[] = [];
  private sortBy: Column = 'lastPlayed';
  /** Largest first, which suits every column but the name and address. */
  private descending = true;
  /** The people whose rows are open, by key. */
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
    const people = personRows(this.games);
    const rows = [...people.values()];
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
      tr.className = 'person-row';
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
      for (const n of [row.hosted, row.visited, row.rounds]) {
        tr.insertCell().textContent = String(n);
      }
      tr.insertCell().textContent = when(row.lastPlayed);
      if (this.open.has(row.key)) {
        tr.classList.add('open');
        const details = body.insertRow().insertCell();
        details.colSpan = columns;
        details.className = 'person-details';
        details.append(...playedWith(row, people), ...row.hostedGames.map(gameDetails));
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

/** What tells people apart: the browser's identifier, or name and address if it sent none. */
function personKey(person: { name: string; address: string; browserId?: string }): string {
  return person.browserId || `${person.name}\n${person.address}`;
}

/** The history's games gathered by person, by key. */
function personRows(games: AdminHistoryGame[]): Map<string, PersonRow> {
  const rows = new Map<string, PersonRow>();
  // By key. A guest who left and came back is one visit to that game, and a round is played once
  // even by someone in it twice (two tabs of one browser, in local testing).
  const visitedGames = new Map<string, Set<AdminHistoryGame>>();
  const roundsPlayed = new Map<string, Set<AdminHistoryRound>>();
  const rowFor = (key: string): PersonRow => {
    let row = rows.get(key);
    if (!row) {
      row = {
        key,
        name: '',
        otherNames: [],
        address: '',
        hosted: 0,
        visited: 0,
        rounds: 0,
        lastPlayed: 0,
        hostedGames: [],
        hostsVisited: new Map(),
        guestsHosted: new Map(),
        seen: [],
      };
      rows.set(key, row);
    }
    return row;
  };

  // Newest first, so each host's games are listed newest first.
  for (const game of [...games].sort((a, b) => b.startedAt - a.startedAt)) {
    const hostKey = personKey(game.host);
    const host = rowFor(hostKey);
    host.seen.push({ name: game.host.name, address: game.host.address, at: game.startedAt });
    host.hosted += 1;
    for (const round of game.rounds) setIn(roundsPlayed, hostKey).add(round);
    host.hostedGames.push(game);

    for (const visit of visits(game)) {
      const guestKey = personKey(visit.accepted);
      const guest = rowFor(guestKey);
      const { name, address: from, at } = visit.accepted;
      guest.seen.push({ name, address: from, at });
      setIn(visitedGames, guestKey).add(game);
      for (const round of game.rounds) {
        if (round.startedAt >= at && round.startedAt < visit.until) {
          setIn(roundsPlayed, guestKey).add(round);
        }
      }
      // Two tabs of the host's own browser, in local testing: not someone they played with.
      if (guestKey === hostKey) continue;
      setIn(guest.hostsVisited, hostKey).add(game);
      setIn(host.guestsHosted, guestKey).add(game);
    }
  }

  for (const row of rows.values()) {
    row.visited = visitedGames.get(row.key)?.size ?? 0;
    row.rounds = roundsPlayed.get(row.key)?.size ?? 0;
    row.seen.sort((a, b) => b.at - a.at);
    const [latest] = row.seen;
    row.name = latest?.name ?? '';
    row.address = latest?.address ?? '';
    row.lastPlayed = latest?.at ?? 0;
    for (const { name } of row.seen) {
      if (name !== row.name && !row.otherNames.includes(name)) row.otherNames.push(name);
    }
  }
  return rows;
}

/**
 * Each time a guest was let in to `game`, and until when they stayed: until they next left or
 * were removed (matched by name, which is unique among the players of a running game), or for
 * good if they did not.
 */
function visits(game: AdminHistoryGame): { accepted: AdminHistoryEvent; until: number }[] {
  const result: { accepted: AdminHistoryEvent; until: number }[] = [];
  game.events.forEach((event, i) => {
    if (event.kind !== 'accepted') return;
    const gone = game.events
      .slice(i + 1)
      .find((e) => (e.kind === 'left' || e.kind === 'removed') && e.name === event.name);
    result.push({ accepted: event, until: gone?.at ?? Infinity });
  });
  return result;
}

/** An opened person's row: the hosts they visited and the guests at their games, with counts. */
function playedWith(row: PersonRow, people: Map<string, PersonRow>): HTMLElement[] {
  const line = (label: string, together: Map<string, Set<AdminHistoryGame>>): HTMLElement[] => {
    if (together.size === 0) return [];
    const names = [...together]
      .map(([key, shared]) => ({ name: people.get(key)?.name ?? '', games: shared.size }))
      .sort((a, b) => b.games - a.games || compare(a.name, b.name))
      .map(({ name, games }) =>
        TEXT.playedWith.replace('{name}', name).replace('{games}', String(games)),
      );
    return [paragraph(`${label} ${names.join(', ')}`, 'played-with')];
  };
  const lines = [
    ...line(TEXT.hostsVisited, row.hostsVisited),
    ...line(TEXT.guestsHosted, row.guestsHosted),
  ];
  return lines.length > 0 ? lines : [paragraph(TEXT.playedWithNoOne, 'played-with')];
}

function setIn<T>(map: Map<string, Set<T>>, key: string): Set<T> {
  let set = map.get(key);
  if (!set) map.set(key, (set = new Set()));
  return set;
}

function compare(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { sensitivity: 'base' });
}

/** One game in an opened person's list of games they hosted: when, how long, who came and went, and its rounds. */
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
      return round.caught.length === 0
        ? `${start} ${TEXT.won.replace('{time}', formatTime(round.seconds))}`
        : `${start} ${TEXT.wonCaught
            .replace('{time}', formatTime(round.seconds))
            .replace('{names}', round.caught.join(', '))}`;
    case 'abandoned': {
      const caught =
        round.caught.length === 0
          ? ''
          : TEXT.abandonedCaught.replace('{names}', round.caught.join(', '));
      return `${start} ${TEXT.abandoned
        .replace('{names}', round.abandoned.join(', '))
        .replace('{escaped}', String(round.escaped))
        .replace('{players}', String(round.players))
        .replace('{time}', formatTime(round.seconds))}${caught}`;
    }
    case 'caught':
      return `${start} ${TEXT.caught.replace('{time}', formatTime(round.seconds))}`;
  }
}
