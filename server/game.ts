import { DurableObject } from 'cloudflare:workers';
import type { AdminPlayer, AdminWaiting } from '../shared/admin';
import {
  HOST_ID,
  sameName,
  type ClientMessage,
  type GameOverReason,
  type PlayerId,
  type PlayerInfo,
  type Pose,
  type Refusal,
  type ServerMessage,
} from '../shared/protocol';
import { SERVER_CONFIG } from './config';
import { REGISTRY_NAME, type Env } from './env';
import { cleanRoundResult, type HistoryEventKind, type HistoryPlayer } from './history';

/** Where a connection stands in the game. A closed connection that has been dealt with is gone. */
type Role = 'host' | 'guest' | 'waiting' | 'gone';

/** What the game knows about each connection; kept on the connection itself, so it survives the object resting between messages. */
interface Member {
  /** The game's invite code. */
  code: string;
  id: PlayerId;
  name: string;
  role: Role;
  /** The player's network address. */
  address: string;
  /**
   * The browser's own random identifier, for the history; empty if it sent none. Missing on a
   * connection made before it was kept.
   */
  browserId?: string;
  /** When they connected, milliseconds since 1970. */
  connectedAt: number;
}

/** What the Worker passes on when it hands a connection to a game (see server/index.ts). */
export const CONNECT_PARAMS = {
  code: 'code',
  role: 'role',
  name: 'name',
  address: 'address',
  /** The browser's own random identifier, or empty. */
  browser: 'browser',
} as const;
export type ConnectRole = 'host' | 'guest';

/** Storage key of the next player's number. */
const NEXT_ID_KEY = 'nextId';

/** Close code for a connection the server ends on purpose (the reason was sent before it). */
const NORMAL_CLOSE = 1000;

/**
 * One running game: its host, its guests and the players waiting for the host's answer. It
 * passes messages between them, adding the sender's identity, and knows nothing about the round
 * itself. Connections use Cloudflare's hibernation API, so the object can rest between messages
 * without dropping anyone.
 */
export class Game extends DurableObject<Env> {
  /** A new connection from the Worker, already admitted by the registry. */
  async fetch(request: Request): Promise<Response> {
    const params = new URL(request.url).searchParams;
    const code = params.get(CONNECT_PARAMS.code) ?? '';
    const role = params.get(CONNECT_PARAMS.role) as ConnectRole;
    const name = params.get(CONNECT_PARAMS.name) ?? '';
    const address = params.get(CONNECT_PARAMS.address) ?? '';
    const browserId = params.get(CONNECT_PARAMS.browser) ?? '';

    const [client, socket] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(socket);
    const member = (id: PlayerId, memberRole: Role): Member => ({
      code,
      id,
      name,
      role: memberRole,
      address,
      browserId,
      connectedAt: Date.now(),
    });

    if (role === 'host') {
      // A fresh start: the code may have been used by an earlier game that has ended.
      await this.ctx.storage.deleteAll();
      await this.ctx.storage.put(NEXT_ID_KEY, HOST_ID + 1);
      socket.serializeAttachment(member(HOST_ID, 'host'));
      send(socket, { type: 'started', code, you: HOST_ID });
    } else {
      const refusal = this.joinRefusal(name);
      if (refusal) {
        socket.serializeAttachment(member(0, 'gone'));
        if (refusal === 'not-found') await this.end(code);
        else await this.record(code, 'refused', { name, address, browserId }, refusal);
        endConnection(socket, { type: 'refused', reason: refusal });
      } else {
        const id = (await this.ctx.storage.get<number>(NEXT_ID_KEY)) ?? HOST_ID + 1;
        await this.ctx.storage.put(NEXT_ID_KEY, id + 1);
        socket.serializeAttachment(member(id, 'waiting'));
        send(socket, { type: 'waiting' });
        const host = this.host();
        if (host) send(host.socket, { type: 'join-request', player: { id, name } });
      }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Whether the game is still running: its host is connected. */
  isRunning(): boolean {
    return this.host() !== undefined;
  }

  /** Who is in the game and who is waiting, for the admin page; undefined if it is not running. */
  adminView(): { players: AdminPlayer[]; waiting: AdminWaiting[] } | undefined {
    if (!this.isRunning()) return undefined;
    const players: AdminPlayer[] = [];
    const waiting: AdminWaiting[] = [];
    for (const { member } of this.members()) {
      const { name, address, role, connectedAt } = member;
      if (role === 'host' || role === 'guest') {
        players.push({ id: member.id, name, address, role, joinedAt: connectedAt });
      } else if (role === 'waiting') {
        waiting.push({ name, address, askedAt: connectedAt });
      }
    }
    // The host first, then guests in the order they joined.
    players.sort(
      (a, b) => Number(b.role === 'host') - Number(a.role === 'host') || a.joinedAt - b.joinedAt,
    );
    waiting.sort((a, b) => a.askedAt - b.askedAt);
    return { players, waiting };
  }

  /** The admin stops the game: everyone in it is told. Returns false if it was not running. */
  async adminStop(): Promise<boolean> {
    const host = this.host();
    if (!host) return false;
    await this.end(host.member.code, 'stopped');
    return true;
  }

  /**
   * The admin removes player `id`: they are told, and the others see them leave. Removing the
   * host ends the game, for the others as if the host had left. Returns false if no such player
   * is in the game.
   */
  async adminRemove(id: PlayerId): Promise<boolean> {
    const removed = this.players().find((p) => p.member.id === id);
    if (!removed) return false;
    await this.remove(removed);
    return true;
  }

  /**
   * The admin has blocked `address`: remove every player connected from it (guests first, so
   * they are told they were removed rather than that the host left), and refuse anyone from it
   * still waiting for the host's answer.
   */
  async adminBlocked(address: string): Promise<void> {
    for (const waiting of this.members()) {
      if (waiting.member.role !== 'waiting' || waiting.member.address !== address) continue;
      waiting.socket.serializeAttachment({ ...waiting.member, role: 'gone' });
      endConnection(waiting.socket, { type: 'refused', reason: 'blocked' });
      await this.record(waiting.member.code, 'refused', waiting.member, 'blocked');
      const host = this.host();
      if (host) send(host.socket, { type: 'join-withdrawn', id: waiting.member.id });
    }
    const fromAddress = this.players().filter((p) => p.member.address === address);
    fromAddress.sort((a, b) => Number(a.member.role === 'host') - Number(b.member.role === 'host'));
    for (const player of fromAddress) await this.remove(player);
  }

  /** Remove a player on the admin's word; see adminRemove. */
  private async remove(removed: { socket: WebSocket; member: Member }): Promise<void> {
    const { id } = removed.member;
    removed.socket.serializeAttachment({ ...removed.member, role: 'gone' });
    endConnection(removed.socket, { type: 'removed' });
    await this.record(removed.member.code, 'removed', removed.member);
    if (removed.member.role === 'host') {
      await this.end(removed.member.code, 'host-left');
    } else {
      for (const p of this.players())
        send(p.socket, { type: 'player-left', id, reason: 'removed' });
    }
  }

  /** Why a player with `name` cannot ask to join right now, if they cannot. */
  private joinRefusal(name: string): Refusal | undefined {
    if (!this.host()) return 'not-found';
    if (this.players().length >= SERVER_CONFIG.maxPlayers) return 'full';
    const members = this.members().filter((m) => m.member.role !== 'gone');
    if (members.some((m) => sameName(m.member.name, name))) return 'name-taken';
    return undefined;
  }

  async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const me = attachment(socket);
    if (!me || me.role === 'gone') return;
    if (typeof data !== 'string') {
      send(socket, { type: 'ignored', reason: 'malformed' });
      return;
    }
    if (new TextEncoder().encode(data).length > SERVER_CONFIG.maxMessageBytes) {
      send(socket, { type: 'ignored', reason: 'too-large' });
      return;
    }
    const message = parse(data);
    if (!message) {
      send(socket, { type: 'ignored', reason: 'malformed' });
      return;
    }
    const allowed = await this.handle(me, message);
    if (!allowed) send(socket, { type: 'ignored', reason: 'not-allowed' });
  }

  /** Act on a message from `me`. Returns false if `me` may not send it. */
  private async handle(me: Member, message: ClientMessage): Promise<boolean> {
    switch (message.type) {
      case 'answer': {
        if (me.role !== 'host') return false;
        await this.answer(message.id, message.accept);
        return true;
      }
      case 'pose': {
        if (me.role !== 'host' && me.role !== 'guest') return false;
        const pose: ServerMessage = { type: 'pose', from: me.id, pose: message.pose };
        for (const p of this.players()) if (p.member.id !== me.id) send(p.socket, pose);
        return true;
      }
      case 'to-host': {
        if (me.role !== 'guest') return false;
        const host = this.host();
        if (host) send(host.socket, { type: 'from-player', from: me.id, payload: message.payload });
        return true;
      }
      case 'from-host': {
        if (me.role !== 'host') return false;
        const out: ServerMessage = { type: 'from-host', payload: message.payload };
        for (const p of this.players()) {
          if (p.member.role !== 'guest') continue;
          if (message.to === undefined || message.to === p.member.id) send(p.socket, out);
        }
        return true;
      }
      case 'round-started': {
        if (me.role !== 'host') return false;
        await this.registry().roundStarted(me.code);
        return true;
      }
      case 'round-result': {
        if (me.role !== 'host') return false;
        await this.registry().roundEnded(me.code, message.result);
        return true;
      }
    }
  }

  /** The host's answer to a waiting player. */
  private async answer(id: PlayerId, accept: boolean): Promise<void> {
    const waiting = this.members().find((m) => m.member.role === 'waiting' && m.member.id === id);
    if (!waiting) return; // Gave up already.
    if (!accept || this.players().length >= SERVER_CONFIG.maxPlayers) {
      const reason: Refusal = accept ? 'full' : 'host-said-no';
      waiting.socket.serializeAttachment({ ...waiting.member, role: 'gone' });
      endConnection(waiting.socket, { type: 'refused', reason });
      await this.record(waiting.member.code, 'refused', waiting.member, reason);
      return;
    }
    const joined: Member = { ...waiting.member, role: 'guest', connectedAt: Date.now() };
    waiting.socket.serializeAttachment(joined);
    const info: PlayerInfo = { id: joined.id, name: joined.name };
    for (const p of this.players()) {
      if (p.member.id !== id) send(p.socket, { type: 'player-joined', player: info });
    }
    send(waiting.socket, {
      type: 'accepted',
      code: joined.code,
      you: id,
      players: this.players().map((p) => ({ id: p.member.id, name: p.member.name })),
    });
    await this.record(joined.code, 'accepted', joined);
    await this.registry().playerCount(joined.code, this.players().length);
  }

  async webSocketClose(socket: WebSocket): Promise<void> {
    await this.leave(socket);
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    await this.leave(socket);
  }

  /** A connection closed: tell whoever needs to know. */
  private async leave(socket: WebSocket): Promise<void> {
    const me = attachment(socket);
    if (!me || me.role === 'gone') return;
    socket.serializeAttachment({ ...me, role: 'gone' });
    if (me.role === 'waiting') {
      const host = this.host();
      if (host) send(host.socket, { type: 'join-withdrawn', id: me.id });
    } else if (me.role === 'guest') {
      for (const p of this.players()) {
        send(p.socket, { type: 'player-left', id: me.id, reason: 'left' });
      }
      await this.record(me.code, 'left', me);
    } else {
      await this.record(me.code, 'left', me);
      await this.end(me.code, 'host-left');
    }
  }

  /**
   * End the game: tell everyone still connected why (if there is anyone), close their
   * connections, forget everything, and free the code.
   */
  private async end(code: string, reason?: GameOverReason): Promise<void> {
    for (const m of this.members()) {
      if (m.member.role === 'gone') continue;
      m.socket.serializeAttachment({ ...m.member, role: 'gone' });
      if (reason) endConnection(m.socket, { type: 'game-over', reason });
    }
    await this.ctx.storage.deleteAll();
    await this.registry().gameEnded(code);
  }

  /** The one registry object, which keeps the history among other things. */
  private registry() {
    return this.env.REGISTRY.getByName(REGISTRY_NAME);
  }

  /** Note in the history that something happened to `player` in game `code`. */
  private async record(
    code: string,
    kind: HistoryEventKind,
    player: HistoryPlayer,
    reason?: Refusal,
  ): Promise<void> {
    const { name, address, browserId } = player;
    await this.registry().playerEvent(code, kind, { name, address, browserId }, reason);
  }

  /** Every connection, with what the game knows about it. */
  private members(): { socket: WebSocket; member: Member }[] {
    return this.ctx.getWebSockets().flatMap((socket) => {
      const member = attachment(socket);
      return member ? [{ socket, member }] : [];
    });
  }

  /** The host and the accepted guests. */
  private players() {
    return this.members().filter((m) => m.member.role === 'host' || m.member.role === 'guest');
  }

  private host() {
    return this.members().find((m) => m.member.role === 'host');
  }
}

function attachment(socket: WebSocket): Member | undefined {
  return (socket.deserializeAttachment() as Member | null) ?? undefined;
}

function send(socket: WebSocket, message: ServerMessage): void {
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // Already closed; its close handler deals with it.
  }
}

/** Send a last message, then close the connection. */
export function endConnection(socket: WebSocket, message: ServerMessage): void {
  send(socket, message);
  try {
    socket.close(NORMAL_CLOSE);
  } catch {
    // Already closed.
  }
}

/** A message from a browser, if it is one the server understands, with its parts checked. */
function parse(data: string): ClientMessage | undefined {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    return undefined;
  }
  if (typeof value !== 'object' || value === null) return undefined;
  const m = value as Record<string, unknown>;
  switch (m.type) {
    case 'answer':
      return isId(m.id) && typeof m.accept === 'boolean'
        ? { type: 'answer', id: m.id, accept: m.accept }
        : undefined;
    case 'pose':
      return isPose(m.pose)
        ? { type: 'pose', pose: { x: m.pose.x, z: m.pose.z, yaw: m.pose.yaw } }
        : undefined;
    case 'to-host':
      return 'payload' in m ? { type: 'to-host', payload: m.payload } : undefined;
    case 'from-host':
      if (!('payload' in m) || (m.to !== undefined && !isId(m.to))) return undefined;
      return { type: 'from-host', to: m.to, payload: m.payload };
    case 'round-started':
      return { type: 'round-started' };
    case 'round-result': {
      const result = cleanRoundResult(m.result);
      return result ? { type: 'round-result', result } : undefined;
    }
    default:
      return undefined;
  }
}

function isId(value: unknown): value is PlayerId {
  return Number.isInteger(value);
}

function isPose(value: unknown): value is Pose {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return [p.x, p.z, p.yaw].every((n) => typeof n === 'number' && Number.isFinite(n));
}
