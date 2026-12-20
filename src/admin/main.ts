import {
  ADMIN_ROUTES,
  type AdminAddress,
  type AdminBlocked,
  type AdminDayCounts,
  type AdminGame,
  type AdminGames,
  type AdminHistory,
  type AdminNewGames,
  type AdminPlayer,
  type AdminRemove,
  type AdminStop,
} from '../../shared/admin';
import { ADMIN_CONFIG } from '../config/admin';
import { adminRequest, type AdminAnswer } from './api';
import { adminSession, SIGNS_IN_IN_BROWSER, type SignInRefusal } from './session';
import { address, paragraph, table, when } from './dom';
import { HistoryView } from './history';

/**
 * The admin page: asks for the password, then shows the running games, fetched again every few
 * seconds. Signing in makes a session that lasts until Sign out (src/admin/session.ts); on the
 * GitHub Pages copy, which has no game server, the page only signs in and out. Everything shown comes from players (names) or the network (addresses), so it is only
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
const backToGame = element<HTMLAnchorElement>('back-to-game');
const status = element('status');
const dashboard = element('dashboard');
const gamesList = element('games');
const blockedList = element('blocked');
const newGamesSection = element('new-games');
const historyView = new HistoryView(element('history'));
const daysList = element('days');

document.title = texts.title;
element('title').textContent = texts.title;
element('password-label').textContent = texts.passwordLabel;
element('sign-in-button').textContent = texts.signIn;
signOutButton.textContent = texts.signOut;
backToGame.textContent = texts.backToGame;
backToGame.href = ADMIN_CONFIG.gameAddress;
element('games-heading').textContent = texts.runningGames;
element('blocked-heading').textContent = texts.blockedAddresses;
element('history-heading').textContent = texts.history.heading;
element('days-heading').textContent = texts.days.heading;

const session = adminSession();
/** Whether this page is signed in, as far as it knows. */
let signedIn = false;
let refreshTimer: number | undefined;
/** The games last fetched, to draw again when a button changes. */
let shownGames: AdminGame[] = [];
let shownBlocked: AdminBlocked[] = [];
let shownNewGamesOn = true;
/** When the history was last fetched, milliseconds since 1970; 0 for never. */
let historyFetchedAt = 0;
/** The Stop or Remove button clicked once and waiting for its second click, by its key. */
let armed: string | undefined;
let disarmTimer: number | undefined;
/** What the last action did, shown before the time of the last refresh until the next action. */
let notice = '';

/** What to say when a sign-in is refused. */
const REFUSAL_TEXTS: Record<SignInRefusal, string> = {
  'wrong-password': texts.wrongPassword,
  'too-many-tries': texts.tooManyTries,
  'not-set-up': texts.notSetUp,
  unreachable: texts.unreachable,
};

signInForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const password = passwordInput.value;
  passwordInput.value = '';
  status.textContent = texts.checking;
  void session.signIn(password).then((refused) => {
    if (refused) showSignIn(REFUSAL_TEXTS[refused]);
    else showSignedIn();
  });
});

signOutButton.addEventListener('click', () => {
  // Shown signed out at once; the server ends the session meanwhile.
  void session.signOut().catch(() => undefined);
  showSignIn('');
});

// Nothing to see in a hidden tab: fetch again on coming back, not in the meantime.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && signedIn && !SIGNS_IN_IN_BROWSER) void refresh(true);
});

void start();

/** Ask whether this browser is signed in, trying again while the server cannot be reached. */
async function start(): Promise<void> {
  status.textContent = texts.checking;
  try {
    if (await session.signedIn()) showSignedIn();
    else showSignIn('');
  } catch {
    status.textContent = texts.unreachable;
    window.setTimeout(() => void start(), ADMIN_CONFIG.refreshSeconds * 1000);
  }
}

/** Signed in: show the games, or on the Pages copy just say so. */
function showSignedIn(): void {
  signedIn = true;
  signInForm.hidden = true;
  signOutButton.hidden = false;
  if (SIGNS_IN_IN_BROWSER) {
    status.textContent = texts.signedInOnPages;
    return;
  }
  status.textContent = texts.checking;
  void refresh(true);
}

/**
 * Fetch the running games and show them, and the history too if it is due or `historyNow`.
 */
async function refresh(historyNow = false): Promise<void> {
  clearTimeout(refreshTimer);
  const answer: AdminAnswer<AdminGames> = await adminRequest(ADMIN_ROUTES.games);
  if (!signedIn) return;
  if (!answer.ok) {
    if (answer.why === 'signed-out') showSignIn(texts.signedOutElsewhere);
    else {
      status.textContent = texts.unreachable;
      scheduleRefresh();
    }
    return;
  }
  dashboard.hidden = false;
  shownGames = answer.value.games;
  shownBlocked = answer.value.blocked;
  shownNewGamesOn = answer.value.newGamesOn;
  showGames();
  const updated = `${texts.updatedAt} ${new Date().toLocaleTimeString()}`;
  status.textContent = notice ? `${notice} ${updated}` : updated;
  scheduleRefresh();
  const due = Date.now() - historyFetchedAt >= ADMIN_CONFIG.historyRefreshSeconds * 1000;
  if (historyNow || due) await refreshHistory();
}

async function refreshHistory(): Promise<void> {
  const answer = await adminRequest<AdminHistory>(ADMIN_ROUTES.history);
  // An ended session or an unreachable server is dealt with by the next refresh.
  if (!answer.ok || !signedIn) return;
  historyFetchedAt = Date.now();
  historyView.show(answer.value.games);
  showDays(answer.value.days);
}

function showDays(days: AdminDayCounts[]): void {
  const note = paragraph(texts.days.note, 'hint');
  if (days.length === 0) {
    daysList.replaceChildren(note, paragraph(texts.days.empty, 'empty'));
    return;
  }
  const rows = days.map((d) => [
    d.day,
    String(d.gamesStarted),
    String(d.roundsPlayed),
    String(d.playersJoined),
  ]);
  daysList.replaceChildren(note, table(texts.days.columns, rows));
}

function scheduleRefresh(): void {
  clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => {
    if (!document.hidden) void refresh();
  }, ADMIN_CONFIG.refreshSeconds * 1000);
}

/** Show the sign-in form, with `message` (if any) beneath it, and forget what was shown. */
function showSignIn(message: string): void {
  clearTimeout(refreshTimer);
  signedIn = false;
  shownGames = [];
  shownBlocked = [];
  historyFetchedAt = 0;
  historyView.clear();
  daysList.replaceChildren();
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
        roleText(p),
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

/** A player's role, and how long their place is still held if they are away. */
function roleText(p: AdminPlayer): string {
  const role = texts.roles[p.role];
  if (p.awayUntil === undefined) return role;
  const seconds = Math.max(0, Math.ceil((p.awayUntil - Date.now()) / 1000));
  return `${role}, ${texts.away.replace('{seconds}', String(seconds))}`;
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
  const answer = await adminRequest<void>(route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (answer.ok) notice = done;
  else if (answer.why === 'not-found') notice = texts.alreadyGone;
  else if (answer.why === 'unreachable') notice = texts.unreachable;
  // An ended session is dealt with by the refresh.
  await refresh(true);
}
