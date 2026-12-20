import type { Pose } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import { PLAYER_CONFIG } from '../config/player';
import { isFloor, type Level } from '../level/level';
import { hasLineOfSight } from '../level/sight';
import { chairRowFootprint, isNear } from '../level/chairs';

/**
 * Where a newly accepted player should appear: on open floor a short way from `host`, in sight of
 * them, clear of walls, chairs and where `others` stand, facing the way the host faces. Directions are
 * tried in the configured order; if none fits, the new player stands where the host stands (a
 * player inside another's hitbox can walk out of it). No rendering here.
 */
export function standBeside(
  level: Level,
  host: Pose,
  others: readonly { x: number; z: number }[] = [],
): Pose {
  const { distanceMetres, anglesDegrees, clearOfOthersMetres } = MULTIPLAYER_CONFIG.joinBeside;
  for (const degrees of anglesDegrees) {
    const angle = host.yaw + (degrees * Math.PI) / 180;
    const spot = {
      x: host.x + Math.sin(angle) * distanceMetres,
      z: host.z + Math.cos(angle) * distanceMetres,
    };
    const crowded = others.some(
      (other) => Math.hypot(other.x - spot.x, other.z - spot.z) < clearOfOthersMetres,
    );
    if (!crowded && clearOfWalls(level, spot) && hasLineOfSight(level, host, spot)) {
      return { ...spot, yaw: host.yaw };
    }
  }
  return { ...host };
}

/** Whether a player's body standing at `spot` touches only open floor cells, and no chairs. */
function clearOfWalls(level: Level, spot: { x: number; z: number }): boolean {
  const r = PLAYER_CONFIG.bodyRadius;
  const inChairs = level.chairRows.some((row) =>
    isNear(chairRowFootprint(level, row, level.theme.chairs), spot.x, spot.z, r),
  );
  if (inChairs) return false;
  return [-r, r].every((dx) =>
    [-r, r].every((dz) => {
      const col = Math.floor((spot.x + dx) / level.cellSize);
      const row = level.rows - 1 - Math.floor((spot.z + dz) / level.cellSize);
      return isFloor(level, col, row);
    }),
  );
}
