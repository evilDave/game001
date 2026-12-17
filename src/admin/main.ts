import {
  ADMIN_ROUTES,
  type AdminAddress,
  type AdminBlocked,
  type AdminGame,
  type AdminGames,
  type AdminNewGames,
  type AdminPlayer,
  type AdminRemove,
  type AdminStop,
} from '../../shared/admin';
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
const blockedList = element('blocked');
const newGamesSection = element('new-games');

document.title = texts.title;
element('title').textContent = texts.title;
element('password-label').textContent = texts.passwordLabel;
element('sign-in-button').textContent = texts.signIn;
signOutButton.textContent = texts.signOut;
element('games-heading').textContent = texts.runningGames;
element('blocked-heading').textContent = texts.blockedAddresses;

let password = sessionStorage.getItem(ADMIN_CONFIG.passwordStorageKey) ?? '';
let refreshTimer: number | undefined;
/** The games last fetched, to draw again when a button changes. */
let shownGames: AdminGame[] = [];
let shownBlocked: AdminBlocked[] = [];
let shownNewGamesOn = true;
/** The Stop or Remove button clicked once and waiting for its second click, by its key. */
let armed: string | undefined;
let disarmTimer: number | undefined;
/** What the last action did, shown before the time of the last refresh until the next action. */
let notice = '';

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
  shownGames = answer.value.games;
  shownBlocked = answer.value.blocked;
  shownNewGamesOn = answer.value.newGamesOn;
  showGames();
  const updated = `${texts.updatedAt} ${new Date().toLocaleTimeString()}`;
  status.textContent = notice ? `${notice} ${updated}` : updated;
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
  shownGames = [];
  shownBlocked = [];
  armed = undefined;
  notice = '';
  gamesList.replaceChildren();
  blockedList.replaceChildren();
  dashboard.hidden = true;
  signOutButton.hidden = true;
  signInForm.hidden = false;
  status.textContent = message;
  passwordInput.focus();
}

/** Draw the running games and the block list as last fetched. */
function showGames(): void {
  showNewGames();
  showBlocked();
  const games = shownGames;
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
  const header = document.createElement('div');
  header.className = 'game-header';
  const heading = document.createElement('h3');
  heading.textContent = game.code;
  header.append(heading, stopButton(game));
  card.append(header, paragraph(`${texts.started} ${when(game.startedAt)}`, 'meta'));
  card.append(
    table(
      texts.playerColumns,
      game.players.map((p) => [
        p.name,
        address(p.address),
        texts.roles[p.role],
        when(p.joinedAt),
        removeButton(game, p),
        blockButton(p.address),
      ]),
    ),
  );
  if (game.waiting.length > 0) {
    const waitingHeading = document.createElement('h3');
    waitingHeading.textContent = texts.waiting;
    card.append(
      waitingHeading,
      table(
        texts.waitingColumns,
        game.waiting.map((w) => [
          w.name,
          address(w.address),
          when(w.askedAt),
          blockButton(w.address),
        ]),
      ),
    );
  }
  return card;
}

function stopButton(game: AdminGame): HTMLButtonElement {
  return actionButton(`stop ${game.code}`, texts.stopGame, async () => {
    const body: AdminStop = { code: game.code };
    return act(ADMIN_ROUTES.stop, body, `${texts.stopped} ${game.code}.`);
  });
}

function removeButton(game: AdminGame, player: AdminPlayer): HTMLButtonElement {
  return actionButton(`remove ${game.code} ${player.id}`, texts.removePlayer, async () => {
    const body: AdminRemove = { code: game.code, id: player.id };
    return act(ADMIN_ROUTES.remove, body, `${texts.removed} ${player.name}.`);
  });
}

function showNewGames(): void {
  const on = shownNewGamesOn;
  const state = paragraph(
    on ? texts.newGamesOn : texts.newGamesOff,
    on ? 'switch-on' : 'switch-off',
  );
  const label = on ? texts.switchNewGamesOff : texts.switchNewGamesOn;
  const button = actionButton(`new games ${on ? 'off' : 'on'}`, label, async () => {
    const body: AdminNewGames = { on: !on };
    return act(
      ADMIN_ROUTES.newGames,
      body,
      on ? texts.switchedNewGamesOff : texts.switchedNewGamesOn,
    );
  });
  newGamesSection.replaceChildren(state, button);
}

function showBlocked(): void {
  if (shownBlocked.length === 0) {
    blockedList.replaceChildren(paragraph(texts.noBlocked, 'empty'));
    return;
  }
  blockedList.replaceChildren(
    table(
      texts.blockedColumns,
      shownBlocked.map((b) => [address(b.address), when(b.blockedAt), unblockButton(b.address)]),
    ),
  );
}

/** Block `value`; every button for the same address arms together, as they do the same thing. */
function blockButton(value: string): HTMLButtonElement {
  return actionButton(`block ${value}`, texts.blockAddress, async () => {
    const body: AdminAddress = { address: value };
    return act(ADMIN_ROUTES.block, body, `${texts.blocked} ${value}.`);
  });
}

function unblockButton(value: string): HTMLButtonElement {
  return actionButton(`unblock ${value}`, texts.unblockAddress, async () => {
    const body: AdminAddress = { address: value };
    return act(ADMIN_ROUTES.unblock, body, `${texts.unblocked} ${value}.`);
  });
}

/**
 * A button that does `action` on its second click within ADMIN_CONFIG.confirmSeconds. `key`
 * names what it acts on, so it stays waiting for its second click when the list is drawn again.
 */
function actionButton(key: string, label: string, action: () => Promise<void>): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = armed === key ? 'action armed' : 'action';
  button.textContent = armed === key ? texts.confirm : label;
  button.addEventListener('click', () => {
    clearTimeout(disarmTimer);
    if (armed === key) {
      armed = undefined;
      button.disabled = true;
      void action();
      return;
    }
    armed = key;
    disarmTimer = window.setTimeout(() => {
      armed = undefined;
      showGames();
    }, ADMIN_CONFIG.confirmSeconds * 1000);
    showGames();
  });
  return button;
}

/** Send an admin action, then show what it did and fetch the list again. */
async function act(
  route: string,
  body: AdminStop | AdminRemove | AdminAddress | AdminNewGames,
  done: string,
): Promise<void> {
  const answer = await adminRequest<void>(route, password, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (answer.ok) notice = done;
  else if (answer.why === 'not-found') notice = texts.alreadyGone;
  else if (answer.why === 'unreachable') notice = texts.unreachable;
  // A refused password is dealt with by the refresh.
  await refresh(false);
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
