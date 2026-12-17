import type {
  GameOverReason,
  LeftReason,
  PlayerId,
  PlayerInfo,
  Pose,
  Refusal,
  RoundResult,
  ServerMessage,
} from '../../shared/protocol';
import type { ConnectRequest, Transport } from '../net/transport';
import { WebSocketTransport } from '../net/webSocketTransport';

/** Why a session ended, other than this player leaving. */
export type SessionEnd =
  /** The server would not let the player start or join (the host's no included). */
  | { kind: 'refused'; reason: Refusal }
  /** The game ended for everyone. */
  | { kind: 'game-over'; reason: GameOverReason }
  /** The admin removed this player. */
  | { kind: 'removed' }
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

/**
 * This browser's part in one multiplayer game, as host or guest: who is in the game, and the
 * messages to and from the server. It knows nothing of the screen. `P` is the round's own
 * messages.
 */
export class Session<P = unknown> {
  readonly isHost: boolean;
  /** The invite code, once known (words joined by hyphens). */
  code: string | undefined;
  /** This player's number in the game, once known. */
  you: PlayerId | undefined;
  /** Everyone in the game, this player included, once in it. */
  readonly players = new Map<PlayerId, PlayerInfo>();
  private finalMessage: SessionEnd | undefined;
  private readonly transport: Transport<P>;

  constructor(
    request: ConnectRequest,
    private readonly events: SessionEvents<P>,
  ) {
    this.isHost = request.start;
    this.transport = new WebSocketTransport<P>(request);
    this.transport.onMessage((message) => this.receive(message, request.name));
    this.transport.onEnd((why) => {
      if (why === 'closed') return;
      const end: SessionEnd =
        why === 'ended' && this.finalMessage
          ? this.finalMessage
          : { kind: 'connection', why: why === 'ended' ? 'lost' : why };
      this.events.ended?.(end);
    });
  }

  /** Whether this player is in the game (not still asking to join). */
  get inGame(): boolean {
    return this.you !== undefined;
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

  /** Host: a round has started, for the admin's history. */
  sendRoundStarted(): void {
    this.transport.send({ type: 'round-started' });
  }

  /** Host: how a round ended, for the admin's history. */
  sendRoundResult(result: RoundResult): void {
    this.transport.send({ type: 'round-result', result });
  }

  /** Leave the game (or stop asking to join). */
  leave(): void {
    this.transport.close();
  }

  private receive(message: ServerMessage<P>, name: string): void {
    const events = this.events;
    switch (message.type) {
      case 'started':
        this.code = message.code;
        this.you = message.you;
        this.players.set(message.you, { id: message.you, name });
        events.started?.();
        break;
      case 'waiting':
        events.waiting?.();
        break;
      case 'accepted':
        this.code = message.code;
        this.you = message.you;
        for (const player of message.players) this.players.set(player.id, player);
        events.accepted?.();
        break;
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
        this.finalMessage = { kind: 'removed' };
        break;
      case 'ignored':
      case 'reload':
        // A message the server ignored needs nothing more; reload ends the transport itself.
        break;
    }
  }
}
