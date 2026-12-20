import { DurableObject } from 'cloudflare:workers';
import type { AdminPlayer, AdminWaiting } from '../shared/admin';
import {
  HOST_ID,
  HEARTBEAT,
  sameName,
  SHARED_RULES,
  type ClientMessage,
  type GameOverReason,
  type AwayPlayer,
  type PlayerId,
  type PlayerInfo,
  type RemovedBy,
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
  /**
   * The place's secret, given to the host and to an accepted guest, to come back to the place
   * after a reload or a dropped connection.
   */
  secret?: string;
}

/**
 * A place held for a player whose connection ended without them leaving on purpose (design.md
 * decision 2): kept in the game's storage, as a closed connection's attachment is gone with it.
 * Everything the player had, so they come back as they were, and a place that runs out is
 * recorded in the history as they joined (with their browser's identifier).
 */
interface HeldPlace {
  code: string;
  id: PlayerId;
  name: string;
  role: 'host' | 'guest';
  address: string;
  browserId?: string;
  connectedAt: number;
  secret: string;
  /** When the place stops being held, milliseconds since 1970. */
  until: number;
}

/** Storage keys of held places: this, then the player's number. */
const HELD_PREFIX = 'held:';
const heldKey = (id: PlayerId) => `${HELD_PREFIX}${id}`;

/** What the Worker passes on when it hands a connection to a game (see server/index.ts). */
export const CONNECT_PARAMS = {
  code: 'code',
  role: 'role',
  name: 'name',
  address: 'address',
  /** The browser's own random identifier, or empty. */
  browser: 'browser',
  /** Present to come back to a held place: the place's secret. */
  secret: 'secret',
} as const;
export type ConnectRole = 'host' | 'guest';

/**
 * Storage key of who the host has banned from this game: browsers by their identifier, and, for
 * a page that sent none, addresses.
 */
const BANNED_KEY = 'banned';
interface Banned {
  browserIds: string[];
  addresses: string[];
}

/** Why a player was removed, as the history keeps it (with the event's reason). */
const REMOVED_REASON = { host: 'host', hostBan: 'host-ban' } as const;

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
  /** When this object last looked for connections that have gone quiet (see closeSilent). */
  private lastSilenceCheck = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // The heartbeat is answered without waking the object (add-rejoining design.md decision 15).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(HEARTBEAT.ping, HEARTBEAT.pong));
  }

  /** A new connection from the Worker, already admitted by the registry. */
  async fetch(request: Request): Promise<Response> {
    const params = new URL(request.url).searchParams;
    const code = params.get(CONNECT_PARAMS.code) ?? '';
    const role = params.get(CONNECT_PARAMS.role) as ConnectRole;
    const name = params.get(CONNECT_PARAMS.name) ?? '';
    const address = params.get(CONNECT_PARAMS.address) ?? '';
    const browserId = params.get(CONNECT_PARAMS.browser) ?? '';
    const secret = params.get(CONNECT_PARAMS.secret);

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

    if (secret !== null) {
      await this.rejoin(socket, secret, member(0, 'gone'));
    } else if (role === 'host') {
      // A fresh start: the code may have been used by an earlier game that has ended.
      await this.ctx.storage.deleteAll();
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.put(NEXT_ID_KEY, HOST_ID + 1);
      const host: Member = { ...member(HOST_ID, 'host'), secret: newSecret() };
      socket.serializeAttachment(host);
      send(socket, { type: 'started', code, you: HOST_ID, secret: host.secret! });
    } else {
      const refusal = await this.joinRefusal(name, browserId, address);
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

  /**
   * Come back to a held place with its `secret` (`fresh` is the new connection as it arrived). A
   * place still connected is taken over, and the old connection told why: a reload the server
   * has not yet seen close, or a duplicated tab. An unknown secret is refused, and counts as a
   * wrong code, so secrets cannot be guessed.
   */
  private async rejoin(socket: WebSocket, secret: string, fresh: Member): Promise<void> {
    const held = (await this.heldPlaces()).find((place) => place.secret === secret);
    const live = this.players().find((p) => p.member.secret === secret);
    let me: Member;
    if (held) {
      await this.ctx.storage.delete(heldKey(held.id));
      await this.scheduleHoldAlarm();
      me = {
        code: held.code,
        id: held.id,
        name: held.name,
        role: held.role,
        address: held.address,
        browserId: held.browserId,
        connectedAt: held.connectedAt,
        secret: held.secret,
      };
    } else if (live) {
      live.socket.serializeAttachment({ ...live.member, role: 'gone' });
      endConnection(live.socket, { type: 'replaced' });
      me = live.member;
    } else {
      socket.serializeAttachment(fresh);
      if (await this.isRunning()) {
        await this.record(fresh.code, 'refused', fresh, 'place-gone');
      }
      await this.registry().wrongCode(fresh.address);
      endConnection(socket, { type: 'refused', reason: 'place-gone' });
      return;
    }
    // The player keeps the identity they joined with, not the new connection's.
    socket.serializeAttachment(me);
    send(socket, {
      type: 'rejoined',
      code: me.code,
      you: me.id,
      players: await this.playerList(),
      away: await this.awayPlayers(),
    });
    // Back, whether the place was held or taken over (a fast reload, whose old connection the
    // server has not seen close yet): the host sends a returning guest the round.
    for (const p of this.players()) {
      if (p.member.id !== me.id) send(p.socket, { type: 'player-back', id: me.id });
    }
    // A host back from a reload has forgotten who was asking to join.
    if (me.role === 'host') {
      for (const waiting of this.members()) {
        if (waiting.member.role !== 'waiting') continue;
        const { id, name } = waiting.member;
        send(socket, { type: 'join-request', player: { id, name } });
      }
    }
  }

  /** Whether the game is still running: its host is connected, or their place is held. */
  async isRunning(): Promise<boolean> {
    if (this.host()) return true;
    return (await this.heldPlaces()).some((place) => place.role === 'host');
  }

  /** Who is in the game and who is waiting, for the admin page; undefined if it is not running. */
  async adminView(): Promise<{ players: AdminPlayer[]; waiting: AdminWaiting[] } | undefined> {
    if (!(await this.isRunning())) return undefined;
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
    for (const place of await this.heldPlaces()) {
      const { id, name, address, role, connectedAt, until } = place;
      players.push({ id, name, address, role, joinedAt: connectedAt, awayUntil: until });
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
    const code = this.host()?.member.code ?? (await this.heldHost())?.code;
    if (code === undefined) return false;
    await this.end(code, 'stopped');
    return true;
  }

  /**
   * The admin removes player `id`: they are told, and the others see them leave. Removing the
   * host ends the game, for the others as if the host had left. Returns false if no such player
   * is in the game.
   */
  async adminRemove(id: PlayerId): Promise<boolean> {
    const removed = this.players().find((p) => p.member.id === id);
    if (removed) {
      await this.remove(removed);
      return true;
    }
    const held = (await this.heldPlaces()).find((place) => place.id === id);
    if (!held) return false;
    await this.removeHeld(held);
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
    const heldFromAddress = (await this.heldPlaces()).filter((place) => place.address === address);
    heldFromAddress.sort((a, b) => Number(a.role === 'host') - Number(b.role === 'host'));
    // Guests first, held or not, so the host's end comes last.
    for (const player of fromAddress) if (player.member.role === 'guest') await this.remove(player);
    for (const place of heldFromAddress) if (place.role === 'guest') await this.removeHeld(place);
    for (const player of fromAddress) if (player.member.role === 'host') await this.remove(player);
    for (const place of heldFromAddress) if (place.role === 'host') await this.removeHeld(place);
  }

  /**
   * Remove an away player on the admin's or the host's word: their place is no longer held, so
   * its secret stops working; the others see them leave. Removing an away host ends the game.
   * `reason` is kept in the history.
   */
  private async removeHeld(place: HeldPlace, reason?: string): Promise<void> {
    await this.ctx.storage.delete(heldKey(place.id));
    await this.record(place.code, 'removed', place, reason);
    if (place.role === 'host') {
      await this.end(place.code, 'host-left');
      return;
    }
    for (const p of this.players()) {
      send(p.socket, { type: 'player-left', id: place.id, reason: 'removed' });
    }
    await this.scheduleHoldAlarm();
  }

  /**
   * Remove a connected player on the admin's word (see adminRemove), or a guest on the host's.
   * `reason` is kept in the history.
   */
  private async remove(
    removed: { socket: WebSocket; member: Member },
    by: RemovedBy = 'admin',
    reason?: string,
  ): Promise<void> {
    const { id } = removed.member;
    removed.socket.serializeAttachment({ ...removed.member, role: 'gone' });
    endConnection(removed.socket, { type: 'removed', by });
    await this.record(removed.member.code, 'removed', removed.member, reason);
    if (removed.member.role === 'host') {
      await this.end(removed.member.code, 'host-left');
    } else {
      for (const p of this.players())
        send(p.socket, { type: 'player-left', id, reason: 'removed' });
    }
  }

  /**
   * The host removes guest `id`, connected or away (add-rejoining design.md decision 17). With `ban`, their
   * browser (or, if it sent no identifier, their address) is refused by this game from then on.
   */
  private async kick(id: PlayerId, ban: boolean): Promise<void> {
    const connected = this.players().find((p) => p.member.id === id && p.member.role === 'guest');
    const held = (await this.heldPlaces()).find((p) => p.id === id && p.role === 'guest');
    const player = connected?.member ?? held;
    if (!player) return;
    if (ban) {
      const banned = await this.banned();
      if (player.browserId) banned.browserIds.push(player.browserId);
      else banned.addresses.push(player.address);
      await this.ctx.storage.put(BANNED_KEY, banned);
    }
    const reason = ban ? REMOVED_REASON.hostBan : REMOVED_REASON.host;
    if (connected) await this.remove(connected, 'host', reason);
    else if (held) await this.removeHeld(held, reason);
  }

  private async banned(): Promise<Banned> {
    return (await this.ctx.storage.get<Banned>(BANNED_KEY)) ?? { browserIds: [], addresses: [] };
  }

  /**
   * Why a player with `name`, from `browserId` (or empty) at `address`, cannot ask to join right
   * now, if they cannot. Held places count as in the game: for the player limit and for names
   * taken.
   */
  private async joinRefusal(
    name: string,
    browserId: string,
    address: string,
  ): Promise<Refusal | undefined> {
    if (!(await this.isRunning())) return 'not-found';
    const banned = await this.banned();
    if (browserId !== '' && banned.browserIds.includes(browserId)) return 'banned';
    if (banned.addresses.includes(address)) return 'banned';
    if ((await this.playerCount()) >= SERVER_CONFIG.maxPlayers) return 'full';
    const names = this.members()
      .filter((m) => m.member.role !== 'gone')
      .map((m) => m.member.name);
    for (const place of await this.heldPlaces()) names.push(place.name);
    if (names.some((taken) => sameName(taken, name))) return 'name-taken';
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
    const allowed = await this.handle(socket, me, message);
    if (!allowed) send(socket, { type: 'ignored', reason: 'not-allowed' });
    await this.closeSilent();
  }

  /**
   * While awake anyway, and at most every heartbeat: close any player's connection that has not
   * sent the heartbeat for SHARED_RULES.silentSeconds, so their place is held and the others are
   * told. A connection that has not pinged yet is left alone.
   */
  private async closeSilent(): Promise<void> {
    const now = Date.now();
    if (now - this.lastSilenceCheck < SHARED_RULES.heartbeatSeconds * 1000) return;
    this.lastSilenceCheck = now;
    for (const { socket } of this.players()) {
      const lastPing = this.ctx.getWebSocketAutoResponseTimestamp(socket);
      if (!lastPing || now - lastPing.getTime() <= SHARED_RULES.silentSeconds * 1000) {
        continue;
      }
      try {
        socket.close(NORMAL_CLOSE);
      } catch {
        // Already closed.
      }
      await this.leave(socket);
    }
  }

  /** Act on a message from `me`, on `socket`. Returns false if `me` may not send it. */
  private async handle(socket: WebSocket, me: Member, message: ClientMessage): Promise<boolean> {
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
      case 'leave': {
        await this.leaveOnPurpose(socket);
        return true;
      }
      case 'kick': {
        if (me.role !== 'host') return false;
        await this.kick(message.id, message.ban);
        return true;
      }
    }
  }

  /** The host's answer to a waiting player. */
  private async answer(id: PlayerId, accept: boolean): Promise<void> {
    const waiting = this.members().find((m) => m.member.role === 'waiting' && m.member.id === id);
    if (!waiting) return; // Gave up already.
    if (!accept || (await this.playerCount()) >= SERVER_CONFIG.maxPlayers) {
      const reason: Refusal = accept ? 'full' : 'host-said-no';
      waiting.socket.serializeAttachment({ ...waiting.member, role: 'gone' });
      endConnection(waiting.socket, { type: 'refused', reason });
      await this.record(waiting.member.code, 'refused', waiting.member, reason);
      return;
    }
    const joined: Member = {
      ...waiting.member,
      role: 'guest',
      connectedAt: Date.now(),
      secret: newSecret(),
    };
    waiting.socket.serializeAttachment(joined);
    const info: PlayerInfo = { id: joined.id, name: joined.name };
    for (const p of this.players()) {
      if (p.member.id !== id) send(p.socket, { type: 'player-joined', player: info });
    }
    send(waiting.socket, {
      type: 'accepted',
      code: joined.code,
      you: id,
      players: await this.playerList(),
      away: await this.awayPlayers(),
      secret: joined.secret!,
    });
    await this.record(joined.code, 'accepted', joined);
    await this.registry().playerCount(joined.code, await this.playerCount());
  }

  async webSocketClose(socket: WebSocket): Promise<void> {
    // Finish the closing handshake, so the browser's side closes at once rather than waiting.
    try {
      socket.close(NORMAL_CLOSE);
    } catch {
      // Already closed.
    }
    await this.leave(socket);
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    await this.leave(socket);
  }

  /**
   * A connection closed without the player leaving on purpose (a reload, a lost connection, a
   * suspended page): a host's or guest's place is held for a while (SHARED_RULES.awayHoldSeconds),
   * and the others are told they are away. A player waiting for an answer just stops waiting.
   */
  private async leave(socket: WebSocket): Promise<void> {
    const me = attachment(socket);
    if (!me || me.role === 'gone') return;
    socket.serializeAttachment({ ...me, role: 'gone' });
    if (me.role === 'waiting') {
      const host = this.host();
      if (host) send(host.socket, { type: 'join-withdrawn', id: me.id });
    } else if (me.secret === undefined) {
      // No secret to come back with: gone at once.
      await this.depart(me);
    } else {
      await this.hold({
        code: me.code,
        id: me.id,
        name: me.name,
        role: me.role,
        address: me.address,
        browserId: me.browserId,
        connectedAt: me.connectedAt,
        secret: me.secret,
        until: Date.now() + SHARED_RULES.awayHoldSeconds * 1000,
      });
    }
  }

  /** The player on `socket` leaves on purpose: at once, with no place held. */
  private async leaveOnPurpose(socket: WebSocket): Promise<void> {
    const me = attachment(socket);
    if (!me || me.role === 'gone') return;
    socket.serializeAttachment({ ...me, role: 'gone' });
    try {
      socket.close(NORMAL_CLOSE);
    } catch {
      // Already closed.
    }
    if (me.role === 'waiting') {
      const host = this.host();
      if (host) send(host.socket, { type: 'join-withdrawn', id: me.id });
    } else {
      await this.depart(me);
    }
  }

  /** A player is gone from the game: a guest's departure is announced, a host's ends the game. */
  private async depart(me: HistoryPlayer & { code: string; id: PlayerId; role: Role }) {
    await this.record(me.code, 'left', me);
    if (me.role === 'host') {
      await this.end(me.code, 'host-left');
      return;
    }
    for (const p of this.players()) {
      send(p.socket, { type: 'player-left', id: me.id, reason: 'left' });
    }
  }

  /** Hold `place` until it runs out, telling the others the player is away. */
  private async hold(place: HeldPlace): Promise<void> {
    await this.ctx.storage.put(heldKey(place.id), place);
    const secondsLeft = SHARED_RULES.awayHoldSeconds;
    for (const p of this.players()) {
      send(p.socket, { type: 'player-away', id: place.id, secondsLeft });
    }
    await this.scheduleHoldAlarm();
  }

  /** Held places run out: a guest leaves as if they had disconnected, a host ends the game. */
  async alarm(): Promise<void> {
    const now = Date.now();
    const expired = (await this.heldPlaces()).filter((place) => place.until <= now);
    // Guests first, so a host's end comes last.
    expired.sort((a, b) => Number(a.role === 'host') - Number(b.role === 'host'));
    for (const place of expired) {
      await this.ctx.storage.delete(heldKey(place.id));
      await this.depart(place);
      if (place.role === 'host') return; // The game has ended; nothing is held any more.
    }
    await this.scheduleHoldAlarm();
  }

  /** Set the alarm for when the first held place runs out, or clear it if none is held. */
  private async scheduleHoldAlarm(): Promise<void> {
    const places = await this.heldPlaces();
    if (places.length === 0) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    await this.ctx.storage.setAlarm(Math.min(...places.map((place) => place.until)));
  }

  /** Every held place, with how long it is still held, as the players are told. */
  private async awayPlayers(): Promise<AwayPlayer[]> {
    const now = Date.now();
    return (await this.heldPlaces()).map((place) => ({
      id: place.id,
      secondsLeft: Math.max(0, (place.until - now) / 1000),
    }));
  }

  /** Every held place. */
  private async heldPlaces(): Promise<HeldPlace[]> {
    const places = await this.ctx.storage.list<HeldPlace>({ prefix: HELD_PREFIX });
    return [...places.values()];
  }

  private async heldHost(): Promise<HeldPlace | undefined> {
    return (await this.heldPlaces()).find((place) => place.role === 'host');
  }

  /** How many are in the game: the connected players and the held places. */
  private async playerCount(): Promise<number> {
    return this.players().length + (await this.heldPlaces()).length;
  }

  /** Everyone in the game, connected or held, as every player sees them. */
  private async playerList(): Promise<PlayerInfo[]> {
    const list = this.players().map((p) => ({ id: p.member.id, name: p.member.name }));
    for (const { id, name } of await this.heldPlaces()) list.push({ id, name });
    return list.sort((a, b) => a.id - b.id);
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
    await this.ctx.storage.deleteAlarm();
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
    reason?: string,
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

/** A new place's secret: random, and long enough that it cannot be guessed. */
function newSecret(): string {
  return crypto.randomUUID();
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
    case 'leave':
      return { type: 'leave' };
    case 'kick':
      return isId(m.id) && typeof m.ban === 'boolean'
        ? { type: 'kick', id: m.id, ban: m.ban }
        : undefined;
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
