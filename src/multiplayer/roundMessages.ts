import type { PlayerId, Pose } from '../../shared/protocol';
import type { SeededMap } from '../level/maps';

/**
 * A multiplayer round's own messages, between the host and the guests. The server only forwards
 * them (as `payload`). Raise PROTOCOL_VERSION in shared/protocol.ts when they change in a way an
 * older copy of the game would not understand.
 */
export type RoundMessage =
  /**
   * Host to a newly accepted guest: the round being played, how long it has been running
   * (seconds), and where to stand in it.
   */
  | { type: 'welcome'; map: SeededMap; seconds: number; stand: Pose }
  /** Guest to host: the guest walked into player `into` (the host passes it on to them). */
  | { type: 'bump'; into: PlayerId }
  /** Host to a guest: player `by` walked into them. */
  | { type: 'bumped'; by: PlayerId };
