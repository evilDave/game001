import { cleanName, SHARED_RULES, type PlayerInfo } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import { browserId, saveName, savedName } from './identity';
import { JoinNotice } from './joinNotice';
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
  /** The host's game was created: start its round and enter it. */
  hostStarted(): void;
  /** Host: what to send a newly accepted player, so they enter the round being played. */
  welcome(): Extract<RoundMessage, { type: 'welcome' }>;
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
  /** Where another player in the game stands now. */
  pose: NonNullable<SessionEvents<RoundMessage>['pose']>;
  /** Host: a round message from a guest. */
  fromPlayer: NonNullable<SessionEvents<RoundMessage>['fromPlayer']>;
  /** Guest, once in the round: a round message from the host. */
  fromHost: NonNullable<SessionEvents<RoundMessage>['fromHost']>;
}

/**
 * Getting into a multiplayer game, and out of it: the start screen's name field and buttons, the
 * join screen, the waiting screen, the invite code on the host's pause screen, the host's join
 * notice, and the screen that says why a game ended.
 */
export class Lobby {
  private readonly nameInput = element<HTMLInputElement>('mp-name');
  private readonly startButton = element<HTMLButtonElement>('mp-start');
  private readonly joinButton = element<HTMLButtonElement>('mp-join');
  private readonly startStatus = element<HTMLElement>('mp-start-status');
  private readonly joinScreen = element<HTMLElement>('join-screen');
  private readonly joinForm = element<HTMLFormElement>('join-form');
  private readonly joinName = element<HTMLInputElement>('join-name');
  private readonly joinCode = element<HTMLInputElement>('join-code');
  private readonly joinError = element<HTMLElement>('join-error');
  private readonly waitingScreen = element<HTMLElement>('waiting-screen');
  private readonly messageScreen = element<HTMLElement>('mp-message-screen');
  private readonly message = element<HTMLElement>('mp-message');
  private readonly invite = element<HTMLElement>('invite');
  private readonly inviteCode = element<HTMLElement>('invite-code');
  private readonly inviteCopied = element<HTMLElement>('invite-copied');
  private readonly joinNotice = new JoinNotice();
  private current: Session<RoundMessage> | undefined;
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;
  private touchMode = false;
  /** Set when leaving the page ended a game, so coming back to the page reloads it. */
  private leftOnPageHide = false;

  constructor(private readonly hooks: LobbyHooks) {
    const texts: [id: string, text: string][] = [
      ['mp-heading', TEXT.heading],
      ['mp-name-label', TEXT.nameLabel],
      ['mp-start', TEXT.startGame],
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
    onClick('mp-start', () => this.startGame());
    onClick('mp-join', () => this.showJoinScreen(this.nameInput.value, ''));
    onClick('join-back', () => this.closeJoinScreen());
    onClick('waiting-cancel', () => this.cancelJoin());
    onClick('mp-message-ok', () => {
      this.showScreen(undefined);
      this.hooks.backToStart();
    });
    onClick('invite-copy', () => this.copyLink());
    for (const input of [this.nameInput, this.joinName]) {
      input.addEventListener('click', (e) => e.stopPropagation());
    }
    this.joinForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.askToJoin();
    });

    // Leaving the page leaves the game. Without this a browser that keeps the page to come back
    // to (its back/forward cache) also keeps the connection, and the others never hear of it.
    window.addEventListener('pagehide', () => {
      if (!this.current) return;
      this.current.leave();
      this.current = undefined;
      this.leftOnPageHide = true;
    });
    // Coming back to such a kept page: its game is gone, so start afresh.
    window.addEventListener('pageshow', (e) => {
      if (e.persisted && this.leftOnPageHide) location.reload();
    });

    this.openInviteLink();
  }

  /** The game this player is in, or is asking to join. */
  get session(): Session<RoundMessage> | undefined {
    return this.current;
  }

  /** Whether this player is in a multiplayer game. */
  get inGame(): boolean {
    return this.current?.inGame ?? false;
  }

  setTouchMode(touch: boolean): void {
    this.touchMode = touch;
    this.joinNotice.setTouchMode(touch);
  }

  /** Show the invite code on the pause screen, or hide it. Only ever shown to the host. */
  showInvite(shown: boolean): void {
    const session = this.current;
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

  private startGame(): void {
    if (this.current) return;
    const name = this.takeName(this.nameInput, this.startStatus);
    if (!name) return;
    showText(this.startStatus, TEXT.starting);
    this.setStartEnabled(false);
    const session: Session<RoundMessage> = new Session(
      { name, start: true, browserId: browserId() },
      {
        started: () => {
          this.startStatus.hidden = true;
          this.setStartEnabled(true);
          this.joinNotice.open((id, accept) => session.answer(id, accept));
          this.hooks.hostStarted();
          this.hooks.notice(this.touchMode ? TEXT.inviteHint.touch : TEXT.inviteHint.mouse);
        },
        joinRequest: (player) => this.joinNotice.add(player),
        joinWithdrawn: (id) => this.joinNotice.remove(id),
        ...this.playerEvents(),
        playerJoined: (player) => {
          session.fromHost(this.hooks.welcome(), player.id);
          this.hooks.playerJoined(player);
        },
        fromPlayer: (from, message) => this.hooks.fromPlayer(from, message),
        ended: (end) => {
          this.setStartEnabled(true);
          this.ended(session, end, this.startStatus);
        },
      },
    );
    this.current = session;
  }

  /** What host and guests alike hear about the other players in their game. */
  private playerEvents(): SessionEvents<RoundMessage> {
    return {
      playerJoined: (player) => this.hooks.playerJoined(player),
      // The notice first, so one about what follows (a key passed on) shows after it.
      playerLeft: (player) => {
        this.hooks.notice(TEXT.playerLeft.replace('{name}', player.name));
        this.hooks.playerLeft(player);
      },
      pose: (from, pose) => this.hooks.pose(from, pose),
    };
  }

  private setStartEnabled(enabled: boolean): void {
    this.startButton.disabled = this.joinButton.disabled = !enabled;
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
    let entered = false;
    const session: Session<RoundMessage> = new Session(
      { name, start: false, code, browserId: browserId() },
      {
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
        ...this.playerEvents(),
        ended: (end) => this.ended(session, end, this.joinError),
      },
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
    this.joinNotice.close();
    this.showInvite(false);
    if (session.inGame) {
      this.hooks.leftGame();
      this.message.textContent = endText(end);
      this.showScreen(this.messageScreen);
      return;
    }
    if (before === this.joinError) this.showScreen(this.joinScreen);
    showText(before, endText(end));
  }

  /** Show one of the lobby's screens over the start screen, which is hidden meanwhile; or none. */
  private showScreen(screen: HTMLElement | undefined): void {
    for (const s of [this.joinScreen, this.waitingScreen, this.messageScreen]) {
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
      return TEXT.removed;
    case 'connection':
      return end.why === 'unreachable'
        ? TEXT.notAvailable
        : end.why === 'reload'
          ? TEXT.reload
          : TEXT.lost;
  }
}
