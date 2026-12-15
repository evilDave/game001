import type { PlayerId } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { RoundMessage } from './roundMessages';
import type { Session } from './session';

/**
 * Players bumping into each other: both of them hear a grunt. The one who walks into the other
 * notices it, and tells the other through the host (guests only talk to the host). Every move
 * into someone grunts, so pushing on against them keeps grunting, but no more often than
 * MULTIPLAYER_CONFIG.bump.minGapSeconds for the same player.
 */
export class Bumps {
  /** When this player last grunted for bumping each other player, seconds. */
  private readonly lastGrunt = new Map<PlayerId, number>();

  constructor(private readonly grunt: () => void) {}

  /** This player walked into player `other`, at `now` seconds. */
  walkedInto(session: Session<RoundMessage>, other: PlayerId, now: number): void {
    const last = this.lastGrunt.get(other);
    if (last !== undefined && now - last < MULTIPLAYER_CONFIG.bump.minGapSeconds) return;
    this.lastGrunt.set(other, now);
    this.grunt();
    if (!session.isHost) session.toHost({ type: 'bump', into: other });
    else if (session.you !== undefined)
      session.fromHost({ type: 'bumped', by: session.you }, other);
  }

  /** Host: guest `from` says they walked into player `into`: the host, or a guest to tell. */
  guestWalkedInto(session: Session<RoundMessage>, from: PlayerId, into: PlayerId): void {
    if (into === session.you) this.grunt();
    else if (session.players.has(into)) session.fromHost({ type: 'bumped', by: from }, into);
  }

  /** Someone walked into this player. */
  walkedIntoBy(): void {
    this.grunt();
  }

  /** Forget who was bumped: this player has left the game. */
  clear(): void {
    this.lastGrunt.clear();
  }
}
