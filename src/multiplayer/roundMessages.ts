import type { PlayerId, Pose } from '../../shared/protocol';
import type { CreaturePlace } from '../creatureMind';
import type { SeededMap } from '../level/maps';
import type { RoundEvent, RoundSnapshot } from './roundState';

/**
 * A multiplayer round's own messages, between the host and the guests. The server only forwards
 * them (as `payload`). Raise PROTOCOL_VERSION in shared/protocol.ts when they change in a way an
 * older copy of the game would not understand.
 */
export type RoundMessage =
  /**
   * Host to a guest: the round being played, how long it has been running (seconds), where to
   * stand in it, and its shared state (where the crack is, who holds a key, who is out, and how it
   * ended if it has). Sent to a newly accepted guest, and to every guest when the host starts the
   * next round. With `refresh`, it brings a guest who is already in this round into line with the
   * host's (add-rejoining design.md decision 8): sent to a guest who comes back, and to every guest when the
   * host comes back. A guest with the same map already built keeps their world and where they
   * stand, and takes only the round's shared state.
   */
  | {
      type: 'welcome';
      map: SeededMap;
      seconds: number;
      stand: Pose;
      round: RoundSnapshot;
      refresh?: boolean;
    }
  /** Guest to host: the guest walked into player `into` (the host passes it on to them). */
  | { type: 'bump'; into: PlayerId }
  /** Host to a guest: player `by` walked into them. */
  | { type: 'bumped'; by: PlayerId }
  /** Guest to host: the guest looked closer at the key's object. */
  | { type: 'take-key' }
  /** Guest to host: the guest, holding a key, walked into the crack and is being pulled in. */
  | { type: 'escape' }
  /** Host to a guest: the host moved them here (add-rejoining design.md decision 17). */
  | { type: 'teleport'; to: Pose }
  /** Host to every guest: what the host decided, in order. */
  | { type: 'events'; events: RoundEvent[] }
  /**
   * Host to every guest: where the creature is, whether it hunts, and the player it has just
   * spotted, if any (add-creature-to-multiplayer design.md decision 5).
   */
  | { type: 'creature'; place: CreaturePlace; hunting: boolean; spotted?: PlayerId }
  /** Guest to host: the creature caught the guest, as the guest saw it (decision 6). */
  | { type: 'caught' };
