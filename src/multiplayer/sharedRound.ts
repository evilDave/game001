import type { PlayerId, PlayerInfo } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { RoundActions, RoundRules } from '../roundRules';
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
}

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

  constructor(
    private readonly round: RoundActions,
    private readonly hooks: SharedRoundHooks,
  ) {}

  /**
   * A round has started in `session`, already built: a fresh one, or one under way that this
   * player joins, as `snapshot` describes it.
   */
  start(session: Session<RoundMessage>, snapshot?: RoundSnapshot): void {
    this.session = session;
    this.state.reset(snapshot);
    for (const player of session.players.values()) this.names.set(player.id, player.name);
    if (session.isHost) this.referee.newRound(session.players.keys());
    const wall = this.state.exitWall;
    if (wall !== undefined) {
      this.round.removeKeyObject();
      this.round.openExit(wall);
    }
    this.hooks.changed();
  }

  /** The round's state as one message, for a player joining it. */
  snapshot(): RoundSnapshot {
    return this.state.snapshot();
  }

  /** Whether this player is out of the round (through the crack). */
  get isOut(): boolean {
    const you = this.session?.you;
    return you !== undefined && this.state.escaped.has(you);
  }

  lookedAtKey(): void {
    const session = this.session;
    if (!session || session.you === undefined) return;
    if (session.isHost) this.decide(this.referee.takeKey(session.you, this.round.wallCount));
    else session.toHost({ type: 'take-key' });
  }

  reachedExit(): void {
    const session = this.session;
    if (!session || session.you === undefined) return;
    if (!this.round.holdsKey) {
      this.hooks.notice(TEXT.needKey);
      return;
    }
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
    }
  }

  /** Guest: the host's decisions. */
  fromHost(message: RoundMessage): void {
    if (message.type === 'events') for (const event of message.events) this.apply(event);
  }

  /**
   * Host, every frame: where the players inside stand now, for passing keys on by touch;
   * `clearLine` says whether there is no wall between two points.
   */
  update(
    positions: ReadonlyMap<PlayerId, FloorPoint>,
    clearLine: (a: FloorPoint, b: FloorPoint) => boolean,
  ): void {
    if (this.session?.isHost) this.decide(this.referee.touches(positions, clearLine));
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
        if (event.to === you) {
          this.round.takeKey();
          this.hooks.notice(TEXT.keyCopied.replace('{name}', this.nameOf(event.from)));
        }
        break;
      case 'key-passed':
        if (event.to === you) {
          this.round.takeKey();
          this.hooks.notice(TEXT.keyPassed.replace('{name}', this.nameOf(event.from)));
        }
        break;
      case 'escaped':
        if (event.who !== you) {
          this.hooks.notice(TEXT.gotOut.replace('{name}', this.nameOf(event.who)));
        }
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
