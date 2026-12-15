import type { PlayerId, Pose } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';

/** A pose as it arrived from another player, with when it arrived (seconds, this browser's clock). */
export interface TimedPose {
  pose: Pose;
  at: number;
}

/**
 * Where every other player in the game was last heard to stand. It keeps each one's latest few
 * poses, newest last, so they can be drawn eased between them. No rendering here.
 */
export class OtherPoses {
  private readonly poses = new Map<PlayerId, TimedPose[]>();

  /** A pose from player `id`, arriving at `at` seconds. */
  receive(id: PlayerId, pose: Pose, at: number): void {
    const list = this.poses.get(id) ?? [];
    // Poses are only sent while a player moves. After standing still, they set off from where they
    // stood one update ago, not from when they stopped: otherwise the first step would be eased
    // over the whole time they stood, and look like a jump.
    const interval = 1 / MULTIPLAYER_CONFIG.poseUpdatesPerSecond;
    const last = list.at(-1);
    if (last && at - last.at > 2 * interval) list.push({ pose: last.pose, at: at - interval });
    list.push({ pose, at });
    if (list.length > MULTIPLAYER_CONFIG.posesKept) list.shift();
    this.poses.set(id, list);
  }

  /** Forget player `id`, who has left. */
  remove(id: PlayerId): void {
    this.poses.delete(id);
  }

  /** Forget everyone: this player has left the game. */
  clear(): void {
    this.poses.clear();
  }

  /**
   * Where player `id` is drawn at `time` seconds (this browser's clock): eased between the two
   * poses that arrived either side of it, or the newest if `time` is past it. Undefined if no pose
   * has arrived from them.
   */
  poseAt(id: PlayerId, time: number): Pose | undefined {
    const list = this.poses.get(id);
    if (!list || list.length === 0) return undefined;
    const after = list.findIndex((p) => p.at > time);
    if (after === -1) return list[list.length - 1].pose;
    if (after === 0) return list[0].pose;
    const a = list[after - 1];
    const b = list[after];
    const t = (time - a.at) / (b.at - a.at);
    // Turn the short way round.
    const turn = Math.atan2(Math.sin(b.pose.yaw - a.pose.yaw), Math.cos(b.pose.yaw - a.pose.yaw));
    return {
      x: a.pose.x + (b.pose.x - a.pose.x) * t,
      z: a.pose.z + (b.pose.z - a.pose.z) * t,
      yaw: a.pose.yaw + turn * t,
    };
  }

  /** Each other player's latest poses, newest last. */
  get all(): ReadonlyMap<PlayerId, readonly TimedPose[]> {
    return this.poses;
  }
}

/**
 * Sends this player's pose to the others, at most MULTIPLAYER_CONFIG.poseUpdatesPerSecond times a
 * second, and only when it has changed (a player standing still costs nothing).
 */
export class PoseSender {
  private sinceSent = Infinity;
  private lastSent: Pose | undefined;

  /** Advance by dt seconds; `send` is called with `pose` when it is due. */
  update(dt: number, pose: Pose, send: (pose: Pose) => void): void {
    const interval = 1 / MULTIPLAYER_CONFIG.poseUpdatesPerSecond;
    this.sinceSent += dt;
    if (this.sinceSent < interval) return;
    const last = this.lastSent;
    if (last && last.x === pose.x && last.z === pose.z && last.yaw === pose.yaw) return;
    send(pose);
    this.lastSent = pose;
    // Carry the time past the interval over, so frames falling between sends do not slow the
    // rate; but not after standing still, which would send a burst.
    this.sinceSent = this.sinceSent < 2 * interval ? this.sinceSent - interval : 0;
  }

  /** Send the pose again when next due, even if unchanged (a new player needs to know it). */
  resend(): void {
    this.lastSent = undefined;
  }
}
