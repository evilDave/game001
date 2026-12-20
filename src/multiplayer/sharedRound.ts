import { HOST_ID, type PlayerId, type PlayerInfo } from '../../shared/protocol';
import { CREATURE_CONFIG } from '../config/creature';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { CreaturePlace } from '../creatureMind';
import type { CreatureRole, RoundActions, RoundRules } from '../roundRules';
import { CreatureTrack } from './creatureTrack';
import { Referee } from './referee';
import type { RoundMessage } from './roundMessages';
import { RoundState, type Ending, type RoundEvent, type RoundSnapshot } from './roundState';
import type { Session } from './session';

const TEXT = MULTIPLAYER_CONFIG.text;

/** A point on the floor, metres. */
interface FloorPoint {
  x: number;
  z: number;
}

/** What a shared round asks of the rest of the game. */
export interface SharedRoundHooks {
  /** Show a short notice over the game. */
  notice(text: string): void;
  /** Who holds a key or is out has changed. */
  changed(): void;
  /** The round is over for everyone. */
  over(ending: Ending): void;
  /** Everyone is out of this level, which is not the last: the game moves on to the next. */
  levelOver(): void;
  /**
   * Guest: this player did something the host must decide while the host is away: hold them on
   * "Waiting for the host…" (`waiting` true), or let them go (false).
   */
  waitingForHost(waiting: boolean): void;
}

/** What a guest waits for the host to decide. */
export type HostRequest = 'take-key' | 'escape' | 'bump';

/**
 * The key and exit rules of a multiplayer round (plan decision 5), on every browser in the game.
 * Guests ask the host; the host decides with its Referee and tells everyone, itself included.
 * Each browser keeps the same RoundState from the host's events, and carries them out in its own
 * round: the key's object vanishing, the crack opening, this player's key, and the notices.
 */
export class SharedRound implements RoundRules {
  readonly state = new RoundState();
  /** The host's rules; unused on a guest's browser. */
  private readonly referee = new Referee();
  private session: Session<RoundMessage> | undefined;
  /** The name of everyone who has been in the game, kept to name players who have just left. */
  private readonly names = new Map<PlayerId, string>();
  /** Guest: what this player is waiting on an away host to decide, if anything. */
  private waiting: HostRequest | undefined;
  /** Host: where the players inside stood when last told (update), for the creature. */
  private positions: ReadonlyMap<PlayerId, FloorPoint> = new Map();
  /** Host: what was last sent of the creature, and when (seconds, performance.now()). */
  private creatureSent: { place: CreaturePlace; hunting: boolean; at: number } | undefined;
  /** Guest: where the host's creature has been. */
  private readonly creatureTrack = new CreatureTrack();
  /**
   * Whether the creature caught this player on this level, as their own browser saw it: before
   * the host's word that it did (a guest's), and after.
   */
  private caughtHere = false;

  constructor(
    private readonly round: RoundActions,
    private readonly hooks: SharedRoundHooks,
  ) {}

  /**
   * A round has started in `session`, already built: a fresh one, or one under way that this
   * player joins or comes back to, as `snapshot` describes it. A round already built here can be
   * started again from the host's snapshot, to bring it into line (add-rejoining design.md decision 8): this
   * player's key follows the snapshot, quietly.
   */
  start(session: Session<RoundMessage>, snapshot?: RoundSnapshot): void {
    this.session = session;
    this.state.reset(snapshot);
    this.creatureSent = undefined;
    this.creatureTrack.clear();
    this.caughtHere = session.you !== undefined && this.state.caught.has(session.you);
    for (const player of session.players.values()) this.names.set(player.id, player.name);
    if (session.isHost) {
      this.referee.restore(session.players.keys(), snapshot);
      for (const id of session.away.keys()) this.referee.setAway(id, true);
    }
    const wall = this.state.exitWall;
    if (wall !== undefined) {
      this.round.removeKeyObject();
      this.round.openExit(wall, false);
    }
    const you = session.you;
    this.round.setKeyQuietly(you !== undefined && this.state.holders.has(you));
    this.hooks.changed();
  }

  /**
   * Guest: the host is back, and has brought this round into line. Stop waiting, and if this
   * player was waiting to go through the crack and is still in it, try again (reaching the crack
   * only counts on arrival).
   */
  hostIsBack(): void {
    const waited = this.waiting;
    if (waited === undefined) return;
    this.waiting = undefined;
    this.hooks.waitingForHost(false);
    if (waited === 'escape' && this.round.isAtExit) this.reachedExit();
  }

  /**
   * Guest: whether a request to the host must wait, as the host is away; if so, hold this player
   * on "Waiting for the host…" until the host is back (add-rejoining design.md decision 7).
   */
  mustWaitForHost(request: HostRequest): boolean {
    const session = this.session;
    if (!session || session.isHost || !session.away.has(HOST_ID)) return false;
    this.waiting ??= request;
    this.hooks.waitingForHost(true);
    return true;
  }

  /** Guest: whether this player is waiting for an away host. */
  get waitingForHost(): boolean {
    return this.waiting !== undefined;
  }

  /** Host: player `id` is away (their place is held), or back. */
  playerAway(id: PlayerId, away: boolean): void {
    if (this.session?.isHost) this.referee.setAway(id, away);
    this.hooks.changed();
  }

  /** The round's state as one message, for a player joining it. */
  snapshot(): RoundSnapshot {
    return this.state.snapshot();
  }

  /**
   * Use `session` from now on, before a round is built in it: the round asks who moves the
   * creature as it starts.
   */
  attach(session: Session<RoundMessage>): void {
    this.session = session;
  }

  /** Whether this player is out of the level: through the crack, or caught. */
  get isOut(): boolean {
    const you = this.session?.you;
    return this.caughtHere || (you !== undefined && this.state.isOut(you));
  }

  /** Whether the creature caught this player on this level. */
  get isCaught(): boolean {
    return this.caughtHere;
  }

  get creatureRole(): CreatureRole {
    return this.session?.isHost ? 'host' : 'guest';
  }

  huntable(): ReadonlyMap<number, FloorPoint> | undefined {
    if (!this.session?.isHost || this.state.over) return undefined;
    const players = new Map<PlayerId, FloorPoint>();
    for (const id of this.referee.huntable()) {
      const at = this.positions.get(id);
      if (at) players.set(id, at);
    }
    return players;
  }

  creatureMoved(place: CreaturePlace, hunting: boolean, spotted: PlayerId | undefined): void {
    const session = this.session;
    if (!session?.isHost || session.players.size < 2) return;
    const now = performance.now() / 1000;
    const last = this.creatureSent;
    const due =
      !last ||
      spotted !== undefined ||
      hunting !== last.hunting ||
      (place.walked !== last.place.walked &&
        now - last.at >= 1 / CREATURE_CONFIG.multiplayer.updatesPerSecond);
    if (!due) return;
    this.creatureSent = { place, hunting, at: now };
    session.fromHost({
      type: 'creature',
      place,
      hunting,
      ...(spotted === undefined ? {} : { spotted }),
    });
  }

  /** Host: send where the creature is with its next move, even standing still (someone joined). */
  resendCreature(): void {
    this.creatureSent = undefined;
  }

  creatureSeen(): { place: CreaturePlace; hunting: boolean } | undefined {
    return this.creatureTrack.at(performance.now() / 1000);
  }

  get mayBeCaught(): boolean {
    const session = this.session;
    if (!session || session.you === undefined || this.isOut || this.state.over) return false;
    // While the host is away the creature stands still, and nobody can tell the host.
    return session.isHost || (!session.away.has(HOST_ID) && this.waiting === undefined);
  }

  caught(): void {
    const session = this.session;
    if (!session || session.you === undefined || this.caughtHere) return;
    this.caughtHere = true;
    if (session.isHost) this.decide(this.referee.caught(session.you, this.round.seconds));
    else session.toHost({ type: 'caught' });
    this.hooks.changed();
  }

  lookedAtKey(): void {
    const session = this.session;
    if (!session || session.you === undefined) return;
    if (session.isHost) this.decide(this.referee.takeKey(session.you, this.round.wallCount));
    else if (!this.mustWaitForHost('take-key')) session.toHost({ type: 'take-key' });
  }

  reachedExit(): void {
    const session = this.session;
    if (!session || session.you === undefined) return;
    if (!this.round.holdsKey) {
      this.hooks.notice(TEXT.needKey);
      return;
    }
    // While the host is away, nobody can let the player out: wait, before the pull starts.
    if (this.mustWaitForHost('escape')) return;
    // Only the host gives out keys, so a player holding one is sure to be let out: the pull
    // starts at once, and the host is told.
    this.round.escape();
    if (session.isHost) this.decide(this.referee.escape(session.you, this.round.seconds));
    else session.toHost({ type: 'escape' });
  }

  /** Host: a guest's request. */
  fromPlayer(from: PlayerId, message: RoundMessage): void {
    if (message.type === 'take-key') {
      this.decide(this.referee.takeKey(from, this.round.wallCount));
    } else if (message.type === 'escape') {
      this.decide(this.referee.escape(from, this.round.seconds));
    } else if (message.type === 'caught') {
      this.decide(this.referee.caught(from, this.round.seconds));
    }
  }

  /** Guest: the host's decisions. */
  fromHost(message: RoundMessage): void {
    if (message.type === 'events') for (const event of message.events) this.apply(event);
    else if (message.type === 'creature') {
      this.creatureTrack.receive(message.place, message.hunting, performance.now() / 1000);
      if (message.spotted !== undefined) this.round.creatureGroans();
    }
  }

  /**
   * Host, every frame: where the players inside stand now, for passing keys on by touch and for
   * the creature to hunt; `clearLine` says whether there is no wall between two points.
   */
  update(
    positions: ReadonlyMap<PlayerId, FloorPoint>,
    clearLine: (a: FloorPoint, b: FloorPoint) => boolean,
  ): void {
    if (!this.session?.isHost) return;
    this.positions = positions;
    this.decide(this.referee.touches(positions, clearLine));
  }

  /** A player was let into the game. */
  playerJoined(player: PlayerInfo): void {
    this.names.set(player.id, player.name);
    if (this.session?.isHost) this.referee.joined(player.id);
    this.hooks.changed();
  }

  /** A player left the game. */
  playerLeft(id: PlayerId): void {
    this.state.forget(id);
    if (this.session?.isHost) this.decide(this.referee.left(id, this.round.seconds));
    this.hooks.changed();
  }

  /** Host: tell every guest what was decided, and carry it out here. */
  private decide(events: RoundEvent[]): void {
    if (events.length === 0) return;
    this.session?.fromHost({ type: 'events', events });
    for (const event of events) this.apply(event);
  }

  private apply(event: RoundEvent): void {
    this.state.apply(event);
    const you = this.session?.you;
    switch (event.type) {
      case 'key-found':
        this.round.removeKeyObject();
        this.round.openExit(event.wall);
        if (event.by === you) this.round.takeKey();
        else this.hooks.notice(TEXT.keyFound.replace('{name}', this.nameOf(event.by)));
        break;
      case 'key-copied':
        // Both hear the key change hands: the one given it, and the one giving it.
        if (event.to === you) {
          this.round.takeKey();
          this.hooks.notice(TEXT.keyCopied.replace('{name}', this.nameOf(event.from)));
        } else if (event.from === you) {
          this.round.keyGiven();
        }
        break;
      case 'key-passed':
        if (event.to === you) {
          this.round.takeKey();
          const text = event.why === 'caught' ? TEXT.keyPassedCaught : TEXT.keyPassed;
          this.hooks.notice(text.replace('{name}', this.nameOf(event.from)));
        }
        break;
      case 'caught':
        if (event.who === you) this.caughtHere = true;
        else this.hooks.notice(TEXT.caught.replace('{name}', this.nameOf(event.who)));
        break;
      case 'escaped':
        if (event.who !== you) {
          this.hooks.notice(TEXT.gotOut.replace('{name}', this.nameOf(event.who)));
        }
        break;
      case 'level-over':
        this.hooks.levelOver();
        break;
      case 'round-over':
        this.hooks.over(event.ending);
        break;
    }
    this.hooks.changed();
  }

  /** A player's name (still known for a while after they have left). */
  nameOf(id: PlayerId): string {
    return this.names.get(id) ?? TEXT.someone;
  }
}
