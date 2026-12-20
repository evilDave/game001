import {
  cleanName,
  HOST_ID,
  SHARED_RULES,
  type PlayerId,
  type PlayerInfo,
} from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import { browserId, saveName, savedName } from './identity';
import { JoinNotice } from './joinNotice';
import { forgetPlace, loadPlace, markPlaceAway, savePlace } from './place';
import type { RoundMessage } from './roundMessages';
import { Session, type SessionEnd, type SessionEvents } from './session';

function element<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el as T;
}

const TEXT = MULTIPLAYER_CONFIG.text;

/** What the lobby asks of the rest of the game. */
export interface LobbyHooks {
  /**
   * The host's game was created: start its round, with the creature or without it, and enter it.
   */
  hostStarted(withCreature: boolean): void;
  /**
   * Host: what to send a newly accepted player, so they enter the round being played; or, with
   * `returning`, what to send a guest who came back to their place, to bring them into line.
   */
  welcome(returning?: PlayerId): Extract<RoundMessage, { type: 'welcome' }>;
  /**
   * Host: back in the game after a reload, with nothing of the round in memory. Carry the round
   * on, bringing every guest into line.
   */
  hostCameBack(): void;
  /** Host: back in the game after a dropped connection: bring every guest into line. */
  hostReconnected(): void;
  /**
   * This player's connection dropped and the game is trying to come back: stop their control
   * (a screen says so).
   */
  holdStill(): void;
  /**
   * The host let this player in and sent the round: start it, ready to enter with a click or tap.
   */
  guestAccepted(welcome: Extract<RoundMessage, { type: 'welcome' }>): void;
  /** The game this player was in is over for them: stop playing (a screen says why). */
  leftGame(): void;
  /** The player has read why their game ended: back to the start screen, as on first opening. */
  backToStart(): void;
  /** Show a short notice over the game. */
  notice(text: string): void;
  /** Another player came into the game this player is in. */
  playerJoined(player: PlayerInfo): void;
  /** Another player left the game this player is in. */
  playerLeft(player: PlayerInfo): void;
  /** Another player's connection dropped; their place is held. */
  playerAway(player: PlayerInfo): void;
  /** An away player is back. */
  playerBack(player: PlayerInfo): void;
  /** Where another player in the game stands now. */
  pose: NonNullable<SessionEvents<RoundMessage>['pose']>;
  /** Host: a round message from a guest. */
  fromPlayer: NonNullable<SessionEvents<RoundMessage>['fromPlayer']>;
  /** Guest, once in the round: a round message from the host. */
  fromHost: NonNullable<SessionEvents<RoundMessage>['fromHost']>;
}

/**
 * Getting into a multiplayer game, and out of it: the start screen's name field and buttons, the
 * join screen, the waiting screen, the invite code and the Leave button on the pause screen, the
 * host's join notice, coming back after a reload or a dropped connection, and the screen that
 * says why a game ended.
 */
export class Lobby {
  private readonly nameInput = element<HTMLInputElement>('mp-name');
  private readonly startButton = element<HTMLButtonElement>('mp-start');
  private readonly startWithoutButton = element<HTMLButtonElement>('mp-start-without');
  /** Whether the game being started has the creature in its first round. */
  private startWithCreature = true;
  private readonly joinButton = element<HTMLButtonElement>('mp-join');
  private readonly startStatus = element<HTMLElement>('mp-start-status');
  private readonly joinScreen = element<HTMLElement>('join-screen');
  private readonly joinForm = element<HTMLFormElement>('join-form');
  private readonly joinName = element<HTMLInputElement>('join-name');
  private readonly joinCode = element<HTMLInputElement>('join-code');
  private readonly joinError = element<HTMLElement>('join-error');
  private readonly waitingScreen = element<HTMLElement>('waiting-screen');
  private readonly holdScreen = element<HTMLElement>('mp-hold-screen');
  private readonly holdText = element<HTMLElement>('mp-hold-text');
  private readonly messageScreen = element<HTMLElement>('mp-message-screen');
  private readonly message = element<HTMLElement>('mp-message');
  private readonly leaveChoice = element<HTMLElement>('mp-leave-choice');
  /** Whether this guest is held on "Waiting for the host…" (see showWaitingForHost). */
  private waitingForHost = false;
  /** After the message screen's OK: the join screen with this code, or (if none) the start screen. */
  private joinAfterMessage: string | undefined;
  private readonly invite = element<HTMLElement>('invite');
  private readonly inviteCode = element<HTMLElement>('invite-code');
  private readonly inviteCopied = element<HTMLElement>('invite-copied');
  private readonly joinNotice = new JoinNotice();
  private current: Session<RoundMessage> | undefined;
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;
  private touchMode = false;
  /** Set when leaving the page closed the connection, so coming back to the page reloads it. */
  private leftOnPageHide = false;

  constructor(private readonly hooks: LobbyHooks) {
    const texts: [id: string, text: string][] = [
      ['mp-heading', TEXT.heading],
      ['mp-name-label', TEXT.nameLabel],
      ['mp-start', TEXT.startGame],
      ['mp-start-without', TEXT.startGameWithoutCreature],
      ['mp-join', TEXT.joinGame],
      ['join-title', TEXT.joinTitle],
      ['join-name-label', TEXT.nameLabel],
      ['join-code-label', TEXT.codeLabel],
      ['join-ask', TEXT.askToJoin],
      ['join-back', TEXT.back],
      ['waiting-text', TEXT.waiting],
      ['waiting-cancel', TEXT.cancel],
      ['mp-message-ok', TEXT.ok],
      ['invite-copy', TEXT.copyLink],
      ['mp-leave', TEXT.leaveGame],
      ['mp-hold-leave', TEXT.leaveGame],
    ];
    for (const [id, text] of texts) element(id).textContent = text;
    this.joinCode.placeholder = TEXT.codePlaceholder;
    for (const input of [this.nameInput, this.joinName]) {
      input.maxLength = SHARED_RULES.nameMaxLength;
      input.value = savedName();
    }

    // None of these clicks may reach the start screen behind, which would enter the game.
    const onClick = (id: string, action: () => void) =>
      element(id).addEventListener('click', (e) => {
        e.stopPropagation();
        action();
      });
    onClick('mp-start', () => this.startGame(true));
    onClick('mp-start-without', () => this.startGame(false));
    onClick('mp-join', () => this.showJoinScreen(this.nameInput.value, ''));
    onClick('join-back', () => this.closeJoinScreen());
    onClick('waiting-cancel', () => this.cancelJoin());
    onClick('mp-message-ok', () => {
      this.showScreen(undefined);
      this.hooks.backToStart();
      const code = this.joinAfterMessage;
      this.joinAfterMessage = undefined;
      if (code !== undefined) this.showJoinScreen(savedName(), code);
    });
    onClick('invite-copy', () => this.copyLink());
    onClick('mp-leave', () => this.leaveGame());
    onClick('mp-hold-leave', () => this.leaveGame());
    for (const input of [this.nameInput, this.joinName]) {
      input.addEventListener('click', (e) => e.stopPropagation());
    }
    this.joinForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.askToJoin();
    });

    // Leaving the page closes the connection, without leaving the game: the server holds the
    // place, so a reload comes back to it (add-rejoining design.md decision 10). A player still asking to join
    // has no place, and stops asking. Without this a browser that keeps the page to come back to
    // (its back/forward cache) also keeps the connection, and the others never hear of it.
    window.addEventListener('pagehide', () => {
      const session = this.current;
      if (!session) return;
      if (session.secret === undefined) {
        session.leave();
      } else {
        session.drop();
        markPlaceAway(session.secret, Date.now() + SHARED_RULES.awayHoldSeconds * 1000);
      }
      this.current = undefined;
      this.leftOnPageHide = true;
    });
    // Coming back to such a kept page: reload it, which comes back to its place if still held.
    window.addEventListener('pageshow', (e) => {
      if (e.persisted && this.leftOnPageHide) location.reload();
    });
  }

  /**
   * At start-up: come back to this browser's place in a game if it is still held (design.md
   * decision 11), or else open an invite link if the page was opened from one.
   */
  begin(): void {
    const place = loadPlace();
    if (!place) {
      this.openInviteLink();
      return;
    }
    this.holdText.textContent = TEXT.rejoining;
    this.showScreen(this.holdScreen);
    const request = {
      name: place.name,
      start: false as const,
      code: place.code,
      browserId: browserId(),
      secret: place.secret,
    };
    const holdUntil = place.until ?? Date.now() + SHARED_RULES.awayHoldSeconds * 1000;
    const comingBack = { isHost: place.isHost, holdUntil };
    let session: Session<RoundMessage>;
    if (place.isHost) {
      session = new Session(
        request,
        this.hostEvents(() => session, true),
        comingBack,
      );
    } else {
      session = new Session(
        request,
        this.guestEvents(() => session, true),
        comingBack,
      );
    }
    this.current = session;
  }

  /** The game this player is in, or is asking to join. */
  get session(): Session<RoundMessage> | undefined {
    return this.current;
  }

  /** Host: those asking to join, oldest first. */
  get waitingToJoin(): readonly PlayerInfo[] {
    return this.joinNotice.waiting;
  }

  /** Host: answer player `id`, who is asking to join (from the host's list of players). */
  answerJoin(id: PlayerId, accept: boolean): void {
    this.joinNotice.answerFor(id, accept);
  }

  /** Whether this player is in a multiplayer game. */
  get inGame(): boolean {
    return this.current?.inGame ?? false;
  }

  setTouchMode(touch: boolean): void {
    this.touchMode = touch;
    this.joinNotice.setTouchMode(touch);
  }

  /**
   * Guest: hold this player on "Waiting for the host…", with Leave game, while the host is away
   * and must decide something (`waiting`); or let them go.
   */
  showWaitingForHost(waiting: boolean): void {
    this.waitingForHost = waiting;
    if (waiting) {
      this.holdText.textContent = TEXT.waitingForHost;
      this.showScreen(this.holdScreen);
    } else if (!this.holdScreen.hidden && this.holdText.textContent === TEXT.waitingForHost) {
      this.showScreen(undefined);
    }
  }

  /** Back in the game after coming back: hide the hold screen, unless still waiting for the host. */
  private backInGame(): void {
    if (this.waitingForHost) this.showWaitingForHost(true);
    else this.showScreen(undefined);
  }

  /**
   * Show what the pause screen offers in a multiplayer game, or hide it: the invite code (only
   * ever to the host) and the Leave button.
   */
  showOnPause(shown: boolean): void {
    const session = this.current;
    this.leaveChoice.hidden = !shown || !session?.inGame;
    const visible = shown && session?.isHost === true && session.code !== undefined;
    this.invite.hidden = !visible;
    if (visible) {
      const words = session.code!.split(SHARED_RULES.codeSeparator);
      this.inviteCode.textContent = TEXT.inviteCode.replace(
        '{code}',
        words.join(MULTIPLAYER_CONFIG.codeDisplaySeparator),
      );
    } else {
      this.inviteCopied.hidden = true;
    }
  }

  /** An invite link opens the join screen with its code filled in. */
  private openInviteLink(): void {
    const url = new URL(location.href);
    const code = url.searchParams.get(MULTIPLAYER_CONFIG.joinLinkParam);
    if (code === null) return;
    // Once read, the link has done its job: a reload should not ask to join again.
    url.searchParams.delete(MULTIPLAYER_CONFIG.joinLinkParam);
    history.replaceState(null, '', url);
    this.showJoinScreen(savedName(), code);
  }

  /** The name typed in `input`, saved for next time, or undefined (with `error` saying why). */
  private takeName(input: HTMLInputElement, error: HTMLElement): string | undefined {
    const typed = input.value.trim();
    const name = cleanName(typed);
    if (name === undefined) {
      showText(
        error,
        typed === ''
          ? TEXT.needName
          : TEXT.refused['bad-name'].replace('{max}', String(SHARED_RULES.nameMaxLength)),
      );
      input.focus();
      return undefined;
    }
    saveName(name);
    this.nameInput.value = this.joinName.value = name;
    return name;
  }

  private startGame(withCreature: boolean): void {
    if (this.current) return;
    this.startWithCreature = withCreature;
    const name = this.takeName(this.nameInput, this.startStatus);
    if (!name) return;
    showText(this.startStatus, TEXT.starting);
    this.setStartEnabled(false);
    const session: Session<RoundMessage> = new Session(
      { name, start: true, browserId: browserId() },
      this.hostEvents(() => session, false),
    );
    this.current = session;
  }

  /**
   * What the host's session reports, and what follows. `comingBack` is set when the session
   * comes back to the host's place after a reload.
   */
  private hostEvents(
    session: () => Session<RoundMessage>,
    comingBack: boolean,
  ): SessionEvents<RoundMessage> {
    return {
      started: () => {
        this.startStatus.hidden = true;
        this.setStartEnabled(true);
        this.keepPlace(session());
        this.joinNotice.open((id, accept) => session().answer(id, accept));
        this.hooks.hostStarted(this.startWithCreature);
        this.hooks.notice(this.touchMode ? TEXT.inviteHint.touch : TEXT.inviteHint.mouse);
      },
      joinRequest: (player) => this.joinNotice.add(player),
      joinWithdrawn: (id) => this.joinNotice.remove(id),
      ...this.playerEvents(session),
      rejoined: () => {
        this.keepPlace(session());
        this.showScreen(undefined);
        if (comingBack) {
          comingBack = false;
          this.joinNotice.open((id, accept) => session().answer(id, accept));
          this.hooks.hostCameBack();
        } else {
          this.hooks.hostReconnected();
        }
      },
      playerJoined: (player) => {
        session().fromHost(this.hooks.welcome(), player.id);
        this.hooks.playerJoined(player);
      },
      playerBack: (player) => {
        this.hooks.notice(TEXT.playerBack.replace('{name}', player.name));
        this.hooks.playerBack(player);
        session().fromHost(this.hooks.welcome(player.id), player.id);
      },
      fromPlayer: (from, message) => this.hooks.fromPlayer(from, message),
      ended: (end) => {
        this.setStartEnabled(true);
        this.ended(session(), end, this.startStatus);
      },
    };
  }

  /**
   * What a guest's session reports, and what follows. The guest enters the round on the host's
   * welcome, which comes once they are accepted, or once they are back after a reload
   * (`comingBack`).
   */
  private guestEvents(
    session: () => Session<RoundMessage>,
    comingBack: boolean,
  ): SessionEvents<RoundMessage> {
    let entered = false;
    return {
      accepted: () => this.keepPlace(session()),
      // Accepted, but the waiting screen stays until the host's welcome says what to play.
      fromHost: (message) => {
        if (entered) {
          this.hooks.fromHost(message);
        } else if (message.type === 'welcome') {
          entered = true;
          this.showScreen(undefined);
          this.hooks.guestAccepted(message);
        }
      },
      ...this.playerEvents(session),
      rejoined: () => {
        this.keepPlace(session());
        if (entered) {
          this.backInGame();
          return;
        }
        // Back after a reload: the round comes with the host's welcome. If the host is away too,
        // that waits for the host.
        if (comingBack && session().away.has(HOST_ID))
          this.holdText.textContent = TEXT.waitingForHost;
      },
      ended: (end) => this.ended(session(), end, this.joinError),
    };
  }

  /** What host and guests alike hear about the other players in their game, and their own connection. */
  private playerEvents(session: () => Session<RoundMessage>): SessionEvents<RoundMessage> {
    return {
      playerJoined: (player) => this.hooks.playerJoined(player),
      // The notice first, so one about what follows (a key passed on) shows after it.
      playerLeft: (player) => {
        this.hooks.notice(TEXT.playerLeft.replace('{name}', player.name));
        this.hooks.playerLeft(player);
      },
      playerAway: (player) => {
        this.hooks.notice(TEXT.playerAway.replace('{name}', player.name));
        this.hooks.playerAway(player);
      },
      playerBack: (player) => {
        this.hooks.notice(TEXT.playerBack.replace('{name}', player.name));
        this.hooks.playerBack(player);
      },
      pose: (from, pose) => this.hooks.pose(from, pose),
      reconnecting: (until) => {
        const secret = session().secret;
        if (secret !== undefined) markPlaceAway(secret, until);
        this.holdText.textContent = TEXT.reconnecting;
        this.showScreen(this.holdScreen);
        this.showOnPause(false);
        this.hooks.holdStill();
      },
      rejoined: () => {
        this.keepPlace(session());
        this.backInGame();
      },
    };
  }

  /** Keep this browser's place in `session`'s game, to come back to it from any tab. */
  private keepPlace(session: Session<RoundMessage>): void {
    if (session.code === undefined || session.secret === undefined) return;
    if (session.you === undefined) return;
    savePlace({
      code: session.code,
      secret: session.secret,
      isHost: session.isHost,
      you: session.you,
      name: session.players.get(session.you)?.name ?? savedName(),
    });
  }

  /** Leave the game on purpose, at once, and go back to the start screen. */
  private leaveGame(): void {
    const session = this.current;
    if (!session) return;
    session.leave();
    this.current = undefined;
    this.waitingForHost = false;
    if (session.secret !== undefined) forgetPlace(session.secret);
    this.joinNotice.close();
    this.showOnPause(false);
    this.showScreen(undefined);
    this.hooks.leftGame();
    this.hooks.backToStart();
  }

  private setStartEnabled(enabled: boolean): void {
    this.startButton.disabled =
      this.startWithoutButton.disabled =
      this.joinButton.disabled =
        !enabled;
  }

  private showJoinScreen(name: string, code: string): void {
    this.joinName.value = name;
    this.joinCode.value = code;
    this.joinError.hidden = true;
    this.showScreen(this.joinScreen);
    (name ? this.joinCode : this.joinName).focus();
  }

  private closeJoinScreen(): void {
    this.showScreen(undefined);
    this.nameInput.value = this.joinName.value;
  }

  private askToJoin(): void {
    if (this.current) return;
    const name = this.takeName(this.joinName, this.joinError);
    if (!name) return;
    const code = this.joinCode.value.trim();
    if (code === '') {
      showText(this.joinError, TEXT.needCode);
      this.joinCode.focus();
      return;
    }
    this.showScreen(this.waitingScreen);
    const session: Session<RoundMessage> = new Session(
      { name, start: false, code, browserId: browserId() },
      this.guestEvents(() => session, false),
    );
    this.current = session;
  }

  private cancelJoin(): void {
    this.current?.leave();
    this.current = undefined;
    this.showScreen(this.joinScreen);
  }

  /**
   * A session ended. If the player was in the game, they leave it and a screen says why;
   * otherwise the screen they started or joined from says why.
   */
  private ended(session: Session<RoundMessage>, end: SessionEnd, before: HTMLElement): void {
    if (session !== this.current) return;
    this.current = undefined;
    this.waitingForHost = false;
    // A place taken over by another tab of this browser is that tab's now: keep it.
    if (session.secret !== undefined && end.kind !== 'replaced') forgetPlace(session.secret);
    this.joinNotice.close();
    this.showOnPause(false);
    // A player who had a place: in the game, or coming back to it after a reload.
    if (session.secret !== undefined) {
      this.hooks.leftGame();
      const placeGone =
        end.kind === 'refused' && (end.reason === 'place-gone' || end.reason === 'not-found');
      if (placeGone) {
        // Too late: a guest may ask to join again, with the code filled in; a host's game is over.
        const guestCanAsk = !session.isHost && end.reason === 'place-gone';
        this.message.textContent = guestCanAsk ? TEXT.placeGone : TEXT.gameOver;
        this.joinAfterMessage = guestCanAsk ? session.code : undefined;
      } else {
        this.message.textContent = endText(end);
      }
      this.showScreen(this.messageScreen);
      return;
    }
    if (before === this.joinError) this.showScreen(this.joinScreen);
    showText(before, endText(end));
  }

  /** Show one of the lobby's screens over the start screen, which is hidden meanwhile; or none. */
  private showScreen(screen: HTMLElement | undefined): void {
    for (const s of [this.joinScreen, this.waitingScreen, this.holdScreen, this.messageScreen]) {
      s.hidden = s !== screen;
    }
    document.body.classList.toggle('lobby-open', screen !== undefined);
  }

  private copyLink(): void {
    const code = this.current?.code;
    if (!code) return;
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set(MULTIPLAYER_CONFIG.joinLinkParam, code);
    const link = url.toString();
    clearTimeout(this.copiedTimer);
    navigator.clipboard.writeText(link).then(
      () => {
        showText(this.inviteCopied, TEXT.linkCopied);
        this.copiedTimer = setTimeout(
          () => (this.inviteCopied.hidden = true),
          MULTIPLAYER_CONFIG.copiedSeconds * 1000,
        );
      },
      () => showText(this.inviteCopied, TEXT.copyFailed.replace('{link}', link)),
    );
  }
}

function showText(el: HTMLElement, text: string): void {
  el.textContent = text;
  el.hidden = false;
}

/** What to tell the player about why their session ended. */
function endText(end: SessionEnd): string {
  switch (end.kind) {
    case 'refused':
      return TEXT.refused[end.reason].replace('{max}', String(SHARED_RULES.nameMaxLength));
    case 'game-over':
      return end.reason === 'host-left' ? TEXT.hostLeft : TEXT.stopped;
    case 'removed':
      return end.by === 'host' ? TEXT.removedByHost : TEXT.removed;
    case 'replaced':
      return TEXT.replaced;
    case 'connection':
      return end.why === 'unreachable'
        ? TEXT.notAvailable
        : end.why === 'reload'
          ? TEXT.reload
          : TEXT.lost;
  }
}
