import {
  GAME_SOCKET_PATH,
  HEARTBEAT,
  PROTOCOL_VERSION,
  SHARED_RULES,
  SOCKET_PARAMS,
  type ClientMessage,
  type ServerMessage,
} from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { ConnectionEnd, ConnectRequest, Transport } from './transport';

/** Server messages after which the server closes the connection, having said why. */
const FINAL_MESSAGES = new Set<ServerMessage['type']>([
  'refused',
  'removed',
  'game-over',
  'replaced',
]);

/**
 * A connection to the game server over one WebSocket. While open it sends the heartbeat
 * (SHARED_RULES.heartbeatSeconds); a ping that nothing answers within heartbeatTimeoutSeconds
 * means the connection has died quietly, and it ends as `lost`.
 */
export class WebSocketTransport<P> implements Transport<P> {
  private readonly socket: WebSocket;
  private readonly messageListeners: ((message: ServerMessage<P>) => void)[] = [];
  private readonly endListeners: ((why: ConnectionEnd) => void)[] = [];
  private opened = false;
  /** Set once the connection has ended, or once the reason it is about to end is known. */
  private endReason: ConnectionEnd | undefined;
  private ended = false;
  private readonly connectTimer: ReturnType<typeof setTimeout>;
  private heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  /** When anything was last heard from the server, milliseconds (performance.now()). */
  private lastHeard = 0;
  /** When the oldest ping not yet answered was sent, or undefined if none is waiting. */
  private pingWaiting: number | undefined;

  constructor(request: ConnectRequest) {
    this.socket = new WebSocket(socketUrl(request));
    this.connectTimer = setTimeout(() => {
      if (!this.opened) this.finish('unreachable');
    }, MULTIPLAYER_CONFIG.connection.connectTimeoutSeconds * 1000);
    this.socket.addEventListener('open', () => {
      this.opened = true;
      clearTimeout(this.connectTimer);
      this.lastHeard = performance.now();
      this.heartbeatTimer = setInterval(
        () => this.heartbeat(),
        SHARED_RULES.heartbeatSeconds * 1000,
      );
    });
    this.socket.addEventListener('message', (event) => this.receive(event.data));
    this.socket.addEventListener('close', () => {
      this.finish(this.endReason ?? (this.opened ? 'lost' : 'unreachable'));
    });
  }

  get isOpen(): boolean {
    return this.socket.readyState === WebSocket.OPEN && !this.ended;
  }

  send(message: ClientMessage<P>): void {
    if (this.isOpen) this.socket.send(JSON.stringify(message));
  }

  onMessage(listener: (message: ServerMessage<P>) => void): void {
    this.messageListeners.push(listener);
  }

  onEnd(listener: (why: ConnectionEnd) => void): void {
    this.endListeners.push(listener);
  }

  close(): void {
    this.finish('closed');
  }

  /**
   * Send the heartbeat, or end the connection if a ping has gone unanswered too long. Only an
   * unanswered ping counts, as a hidden page's timers may run late.
   */
  private heartbeat(): void {
    const now = performance.now();
    if (this.pingWaiting !== undefined && this.lastHeard >= this.pingWaiting) {
      this.pingWaiting = undefined;
    }
    if (
      this.pingWaiting !== undefined &&
      now - this.pingWaiting > SHARED_RULES.heartbeatTimeoutSeconds * 1000
    ) {
      this.finish('lost');
      return;
    }
    if (!this.isOpen) return;
    this.socket.send(HEARTBEAT.ping);
    this.pingWaiting ??= now;
  }

  private receive(data: unknown): void {
    if (this.ended || typeof data !== 'string') return;
    this.lastHeard = performance.now();
    if (data === HEARTBEAT.pong) return;
    let message: ServerMessage<P>;
    try {
      message = JSON.parse(data) as ServerMessage<P>;
    } catch {
      return;
    }
    if (message.type === 'reload') {
      this.finish('reload');
      return;
    }
    if (FINAL_MESSAGES.has(message.type)) this.endReason = 'ended';
    for (const listener of this.messageListeners) listener(message);
  }

  /** End the connection, telling the listeners why (only the first time). */
  private finish(why: ConnectionEnd): void {
    if (this.ended) return;
    this.ended = true;
    clearTimeout(this.connectTimer);
    clearInterval(this.heartbeatTimer);
    this.socket.close();
    for (const listener of this.endListeners) listener(why);
  }
}

/** The server's address for this request, on the same site as the game. */
function socketUrl(request: ConnectRequest): string {
  const url = new URL(GAME_SOCKET_PATH, location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set(SOCKET_PARAMS.version, String(PROTOCOL_VERSION));
  url.searchParams.set(SOCKET_PARAMS.name, request.name);
  if (request.start) url.searchParams.set(SOCKET_PARAMS.start, request.browserId);
  else {
    url.searchParams.set(SOCKET_PARAMS.join, request.code);
    url.searchParams.set(SOCKET_PARAMS.browser, request.browserId);
    if (request.secret !== undefined) url.searchParams.set(SOCKET_PARAMS.rejoin, request.secret);
  }
  return url.toString();
}
