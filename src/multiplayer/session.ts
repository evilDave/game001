import type {
  AwayPlayer,
  GameOverReason,
  LeftReason,
  PlayerId,
  PlayerInfo,
  Pose,
  Refusal,
  RemovedBy,
  RoundResult,
  ServerMessage,
} from '../../shared/protocol';
import { SHARED_RULES } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { ConnectionEnd, ConnectRequest, Transport } from '../net/transport';
import { WebSocketTransport } from '../net/webSocketTransport';

/** Why a session ended, other than this player leaving. */
export type SessionEnd =
  /** The server would not let the player start or join (the host's no included). */
  | { kind: 'refused'; reason: Refusal }
  /** The game ended for everyone. */
  | { kind: 'game-over'; reason: GameOverReason }
  /** The admin or the host removed this player. */
  | { kind: 'removed'; by: RemovedBy }
  /** Another tab came back to this player's place, taking it over (a duplicated tab). */
  | { kind: 'replaced' }
  /** The server could not be reached, the connection dropped, or the game is out of date. */
  | { kind: 'connection'; why: 'unreachable' | 'lost' | 'reload' };

/** What a session reports. Every callback is optional. */
export interface SessionEvents<P> {
  /** Host: the game was created. */
  started?(): void;
  /** Guest: the host has been asked. */
  waiting?(): void;
  /** Guest: the host said yes. */
  accepted?(): void;
  /**
   * This player's connection dropped while in the game: the session tries to come back to its
   * place until `until` (milliseconds since 1970), when the place stops being held.
   */
  reconnecting?(until: number): void;
  /** Back in the game: after a dropped connection, or coming back after a reload. */
  rejoined?(): void;
  /** Another player's connection dropped; their place is held. */
  playerAway?(player: PlayerInfo): void;
  /** An away player is back. */
  playerBack?(player: PlayerInfo): void;
  /** Host: someone asks to join. */
  joinRequest?(player: PlayerInfo): void;
  /** Host: someone who asked gave up before an answer. */
  joinWithdrawn?(id: PlayerId): void;
  playerJoined?(player: PlayerInfo): void;
  playerLeft?(player: PlayerInfo, reason: LeftReason): void;
  pose?(from: PlayerId, pose: Pose): void;
  /** Host: a round message from a guest. */
  fromPlayer?(from: PlayerId, payload: P): void;
  /** Guest: a round message from the host. */
  fromHost?(payload: P): void;
  /** The session is over, and why. Not called when this player leaves. */
  ended?(end: SessionEnd): void;
}

/** A place this tab is coming back to after a reload (see Session's constructor). */
export interface ComingBack {
  isHost: boolean;
  /** When the place stops being held, milliseconds since 1970. */
  holdUntil: number;
}

/**
 * This browser's part in one multiplayer game, as host or guest: who is in the game, and the
 * messages to and from the server. It knows nothing of the screen. `P` is the round's own
 * messages.
 *
 * When the connection drops while the player is in the game, or the browser says it has gone
 * offline, the session comes back to its place by itself, with a growing pause between tries
 * (MULTIPLAYER_CONFIG.connection), until the place is no longer held (add-rejoining design.md decisions 5 and
 * 15). It does not try while the browser is offline, and tries at once when it is back online.
 * Each try is a new transport: the transport stays one connection, ended once.
 */
export class Session<P = unknown> {
  readonly isHost: boolean;
  /** The invite code, once known (words joined by hyphens). */
  code: string | undefined;
  /** This player's number in the game, once known. */
  you: PlayerId | undefined;
  /** The place's secret, to come back to it, once known. */
  secret: string | undefined;
  /** Everyone in the game, this player included, once in it. */
  readonly players = new Map<PlayerId, PlayerInfo>();
  /**
   * Those of `players` who are away (their connection dropped and their place is held), with when
   * the place stops being held, milliseconds since 1970 by this browser's clock.
   */
  readonly away = new Map<PlayerId, number>();
  /** Why the current transport is about to end, if its last message said. */
  private finalMessage: SessionEnd | undefined;
  private transport!: Transport<P>;
  private readonly name: string;
  private readonly browserId: string;
  /** While coming back to the place: when it stops being held, milliseconds since 1970. */
  private holdUntil: number | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  /** The pause before the next try to come back, seconds. */
  private retryPause = MULTIPLAYER_CONFIG.connection.retrySeconds;
  /** Whether a try to come back is under way (its transport has not ended yet). */
  private trying = false;
  /** Set once the session is over: left, dropped, or ended. */
  private over = false;
  private readonly onOffline = () => this.wentOffline();
  private readonly onOnline = () => this.cameOnline();

  /**
   * Start or join a game as `request` asks; or, with `comingBack`, come back to the place held
   * for this tab after a reload (`request` then holds the place's code and secret).
   */
  constructor(
    request: ConnectRequest,
    private readonly events: SessionEvents<P>,
    comingBack?: ComingBack,
  ) {
    this.isHost = comingBack?.isHost ?? request.start;
    this.name = request.name;
    this.browserId = request.browserId;
    if (comingBack && !request.start) {
      this.code = request.code;
      this.secret = request.secret;
      this.holdUntil = comingBack.holdUntil;
      this.trying = true;
    }
    window.addEventListener('offline', this.onOffline);
    window.addEventListener('online', this.onOnline);
    this.connect(request);
  }

  /** Whether this player is in the game (not still asking to join, or coming back after a reload). */
  get inGame(): boolean {
    return this.you !== undefined;
  }

  /** Whether the connection dropped and the session is trying to come back. */
  get reconnecting(): boolean {
    return this.holdUntil !== undefined;
  }

  /** Host: answer someone who asked to join. */
  answer(id: PlayerId, accept: boolean): void {
    this.transport.send({ type: 'answer', id, accept });
  }

  sendPose(pose: Pose): void {
    this.transport.send({ type: 'pose', pose });
  }

  /** Guest: a round message to the host. */
  toHost(payload: P): void {
    this.transport.send({ type: 'to-host', payload });
  }

  /** Host: a round message to one player, or to every guest. */
  fromHost(payload: P, to?: PlayerId): void {
    this.transport.send({ type: 'from-host', to, payload });
  }

  /** Host: remove guest `id` from the game; with `ban`, they cannot ask to join it again. */
  kick(id: PlayerId, ban: boolean): void {
    this.transport.send({ type: 'kick', id, ban });
  }

  /** Host: a round has started, for the admin's history. */
  sendRoundStarted(): void {
    this.transport.send({ type: 'round-started' });
  }

  /** Host: how a round ended, for the admin's history. */
  sendRoundResult(result: RoundResult): void {
    this.transport.send({ type: 'round-result', result });
  }

  /** Leave the game on purpose (or stop asking to join): at once, with no place held. */
  leave(): void {
    this.transport.send({ type: 'leave' });
    this.stop();
  }

  /**
   * Close the connection without leaving: the server holds the place, so this tab can come back
   * to it after a reload (add-rejoining design.md decision 10).
   */
  drop(): void {
    this.stop();
  }

  private stop(): void {
    this.finished();
    this.transport.close();
  }

  /** The session is over: stop trying and listening. */
  private finished(): void {
    this.over = true;
    clearTimeout(this.retryTimer);
    window.removeEventListener('offline', this.onOffline);
    window.removeEventListener('online', this.onOnline);
  }

  /**
   * The browser says it has gone offline: the connection is as good as lost. End it now, rather
   * than wait for it to fail, and come back once online.
   */
  private wentOffline(): void {
    if (this.over || this.secret === undefined || !this.inGame || this.reconnecting) return;
    this.transport.close();
    this.transportEnded('lost');
  }

  /** The browser says it is back online: try to come back at once. */
  private cameOnline(): void {
    if (this.over || !this.reconnecting || this.trying) return;
    clearTimeout(this.retryTimer);
    this.tryAgain();
  }

  /** Open a new transport for `request`; only the latest one's messages and end count. */
  private connect(request: ConnectRequest): void {
    const transport = new WebSocketTransport<P>(request);
    this.transport = transport;
    this.finalMessage = undefined;
    transport.onMessage((message) => {
      if (transport === this.transport) this.receive(message);
    });
    transport.onEnd((why) => {
      if (transport === this.transport) this.transportEnded(why);
    });
  }

  /** The transport ended: come back to the place if it is held, otherwise the session is over. */
  private transportEnded(why: ConnectionEnd): void {
    this.trying = false;
    if (why === 'closed' || this.over) return;
    if (why === 'ended' && this.finalMessage) {
      this.end(this.finalMessage);
      return;
    }
    if (why === 'reload') {
      this.end({ kind: 'connection', why });
      return;
    }
    const canComeBack = this.secret !== undefined && (this.inGame || this.reconnecting);
    if (!canComeBack) {
      this.end({ kind: 'connection', why: why === 'ended' ? 'lost' : why });
      return;
    }
    if (this.holdUntil === undefined) {
      this.holdUntil = Date.now() + SHARED_RULES.awayHoldSeconds * 1000;
      this.events.reconnecting?.(this.holdUntil);
    }
    this.retry();
  }

  /**
   * Try again to come back to the place after a pause, growing each time, unless it is no longer
   * held. While the browser is offline, only wait for the place to run out (or to be online).
   */
  private retry(): void {
    clearTimeout(this.retryTimer);
    const left = this.holdUntil === undefined ? 0 : this.holdUntil - Date.now();
    if (left <= 0) {
      this.end({ kind: 'connection', why: 'lost' });
      return;
    }
    if (!navigator.onLine) {
      this.retryTimer = setTimeout(() => this.retry(), left);
      return;
    }
    const pause = Math.min(this.retryPause * 1000, left);
    this.retryPause = Math.min(this.retryPause * 2, MULTIPLAYER_CONFIG.connection.retryMaxSeconds);
    this.retryTimer = setTimeout(() => this.tryAgain(), pause);
  }

  /** Open a connection to come back to the place. */
  private tryAgain(): void {
    if (this.over || this.code === undefined) return;
    this.trying = true;
    this.connect({
      name: this.name,
      start: false,
      code: this.code,
      browserId: this.browserId,
      secret: this.secret,
    });
  }

  private end(end: SessionEnd): void {
    if (this.over) return;
    this.finished();
    this.holdUntil = undefined;
    this.events.ended?.(end);
  }

  /** Who is in the game, and who of them is away, as the server says. */
  private setPlayers(players: PlayerInfo[], away: AwayPlayer[]): void {
    this.players.clear();
    for (const player of players) this.players.set(player.id, player);
    this.away.clear();
    for (const { id, secondsLeft } of away) this.away.set(id, Date.now() + secondsLeft * 1000);
  }

  private receive(message: ServerMessage<P>): void {
    const events = this.events;
    switch (message.type) {
      case 'started':
        this.code = message.code;
        this.you = message.you;
        this.secret = message.secret;
        this.players.set(message.you, { id: message.you, name: this.name });
        events.started?.();
        break;
      case 'waiting':
        events.waiting?.();
        break;
      case 'accepted':
        this.code = message.code;
        this.you = message.you;
        this.secret = message.secret;
        this.setPlayers(message.players, message.away);
        events.accepted?.();
        break;
      case 'rejoined':
        this.code = message.code;
        this.you = message.you;
        this.holdUntil = undefined;
        this.trying = false;
        this.retryPause = MULTIPLAYER_CONFIG.connection.retrySeconds;
        this.setPlayers(message.players, message.away);
        events.rejoined?.();
        break;
      case 'player-away': {
        this.away.set(message.id, Date.now() + message.secondsLeft * 1000);
        const player = this.players.get(message.id);
        if (player) events.playerAway?.(player);
        break;
      }
      case 'player-back': {
        this.away.delete(message.id);
        const player = this.players.get(message.id);
        if (player) events.playerBack?.(player);
        break;
      }
      case 'join-request':
        events.joinRequest?.(message.player);
        break;
      case 'join-withdrawn':
        events.joinWithdrawn?.(message.id);
        break;
      case 'player-joined':
        this.players.set(message.player.id, message.player);
        events.playerJoined?.(message.player);
        break;
      case 'player-left': {
        const player = this.players.get(message.id);
        this.players.delete(message.id);
        this.away.delete(message.id);
        if (player) events.playerLeft?.(player, message.reason);
        break;
      }
      case 'pose':
        events.pose?.(message.from, message.pose);
        break;
      case 'from-player':
        events.fromPlayer?.(message.from, message.payload);
        break;
      case 'from-host':
        events.fromHost?.(message.payload);
        break;
      case 'refused':
        this.finalMessage = { kind: 'refused', reason: message.reason };
        break;
      case 'game-over':
        this.finalMessage = { kind: 'game-over', reason: message.reason };
        break;
      case 'removed':
        this.finalMessage = { kind: 'removed', by: message.by };
        break;
      case 'replaced':
        this.finalMessage = { kind: 'replaced' };
        break;
      case 'ignored':
      case 'reload':
        // A message the server ignored needs nothing more; reload ends the transport itself.
        break;
    }
  }
}
