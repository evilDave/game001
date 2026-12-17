import { ADMIN_ROUTES, type AdminGame, type AdminGames } from '../../shared/admin';
import { ADMIN_CONFIG } from '../config/admin';
import { adminRequest, type AdminAnswer } from './api';

/**
 * The admin page: asks for the password, then shows the running games, fetched again every few
 * seconds. Everything shown comes from players (names) or the network (addresses), so it is only
 * ever written as text, never as HTML.
 */

const { texts } = ADMIN_CONFIG;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`admin.html has no #${id}`);
  return found as T;
}

const signInForm = element<HTMLFormElement>('sign-in');
const passwordInput = element<HTMLInputElement>('password');
const signOutButton = element<HTMLButtonElement>('sign-out');
const status = element('status');
const dashboard = element('dashboard');
const gamesList = element('games');

document.title = texts.title;
element('title').textContent = texts.title;
element('password-label').textContent = texts.passwordLabel;
element('sign-in-button').textContent = texts.signIn;
signOutButton.textContent = texts.signOut;
element('games-heading').textContent = texts.runningGames;

let password = sessionStorage.getItem(ADMIN_CONFIG.passwordStorageKey) ?? '';
let refreshTimer: number | undefined;

signInForm.addEventListener('submit', (event) => {
  event.preventDefault();
  password = passwordInput.value;
  passwordInput.value = '';
  status.textContent = texts.checking;
  void refresh(true);
});

signOutButton.addEventListener('click', () => signOut(''));

// Nothing to see in a hidden tab: fetch again on coming back, not in the meantime.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && password) void refresh(false);
});

if (password) void refresh(false);
else signOut('');

/** Fetch the running games and show them; `signingIn` if the password has just been typed. */
async function refresh(signingIn: boolean): Promise<void> {
  clearTimeout(refreshTimer);
  const answer: AdminAnswer<AdminGames> = await adminRequest(ADMIN_ROUTES.games, password);
  if (!answer.ok) {
    if (answer.why === 'unreachable') {
      status.textContent = texts.unreachable;
      scheduleRefresh();
    } else if (answer.why === 'too-many-tries') {
      signOut(texts.tooManyTries);
    } else {
      signOut(signingIn ? texts.wrongPassword : texts.passwordRejected);
    }
    return;
  }
  sessionStorage.setItem(ADMIN_CONFIG.passwordStorageKey, password);
  signInForm.hidden = true;
  signOutButton.hidden = false;
  dashboard.hidden = false;
  showGames(answer.value.games);
  status.textContent = `${texts.updatedAt} ${new Date().toLocaleTimeString()}`;
  scheduleRefresh();
}

function scheduleRefresh(): void {
  clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => {
    if (!document.hidden) void refresh(false);
  }, ADMIN_CONFIG.refreshSeconds * 1000);
}

/** Forget the password and show the sign-in form, with `message` (if any) beneath it. */
function signOut(message: string): void {
  clearTimeout(refreshTimer);
  password = '';
  sessionStorage.removeItem(ADMIN_CONFIG.passwordStorageKey);
  gamesList.replaceChildren();
  dashboard.hidden = true;
  signOutButton.hidden = true;
  signInForm.hidden = false;
  status.textContent = message;
  passwordInput.focus();
}

function showGames(games: AdminGame[]): void {
  element('games-heading').textContent = `${texts.runningGames} (${games.length})`;
  if (games.length === 0) {
    gamesList.replaceChildren(paragraph(texts.noGames, 'empty'));
    return;
  }
  gamesList.replaceChildren(...games.map(gameCard));
}

function gameCard(game: AdminGame): HTMLElement {
  const card = document.createElement('article');
  card.className = 'game';
  const heading = document.createElement('h3');
  heading.textContent = game.code;
  card.append(heading, paragraph(`${texts.started} ${when(game.startedAt)}`, 'meta'));
  card.append(
    table(
      texts.playerColumns,
      game.players.map((p) => [p.name, address(p.address), texts.roles[p.role], when(p.joinedAt)]),
    ),
  );
  if (game.waiting.length > 0) {
    const waitingHeading = document.createElement('h3');
    waitingHeading.textContent = texts.waiting;
    card.append(
      waitingHeading,
      table(
        texts.waitingColumns,
        game.waiting.map((w) => [w.name, address(w.address), when(w.askedAt)]),
      ),
    );
  }
  return card;
}

/** A table cell's content: plain text, or an element. */
type Cell = string | HTMLElement;

function table(columns: readonly string[], rows: Cell[][]): HTMLTableElement {
  const result = document.createElement('table');
  const head = result.createTHead().insertRow();
  for (const column of columns) {
    const th = document.createElement('th');
    th.textContent = column;
    head.append(th);
  }
  const body = result.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const cell of row) tr.insertCell().append(cell);
  }
  return result;
}

function paragraph(text: string, className: string): HTMLParagraphElement {
  const p = document.createElement('p');
  p.className = className;
  p.textContent = text;
  return p;
}

function address(value: string): HTMLElement {
  const span = document.createElement('span');
  span.className = 'address';
  span.textContent = value;
  return span;
}

/** A moment, in the admin's own time zone: the time today, or the date and time before today. */
function when(at: number): string {
  const date = new Date(at);
  const today = new Date().toDateString() === date.toDateString();
  return today ? date.toLocaleTimeString() : date.toLocaleString();
}
