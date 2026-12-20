import type { DoorsTheme, PropKind, PropPart } from '../config/theme';
import { facingToYaw, type Facing, type Level } from './level';

/**
 * A door to nowhere (design decision 45): a closed door flat against the wall along one edge of a
 * floor cell, with solid wall beyond it. It never opens.
 */
export interface WallDoor {
  /** The floor cell the door is seen from. */
  col: number;
  row: number;
  /** The cell edge the door stands on: there is a wall beyond it. */
  side: Facing;
}

/** Where a door stands: the middle of its cell's edge, on the floor, and its yaw (its back, +z, to the wall). */
export function doorPlacement(level: Level, door: WallDoor): { x: number; z: number; yaw: number } {
  const s = level.cellSize;
  const yaw = facingToYaw(door.side);
  const centreX = (door.col + 0.5) * s;
  const centreZ = (level.rows - door.row - 0.5) * s;
  return {
    x: centreX + Math.sin(yaw) * (s / 2),
    z: centreZ + Math.cos(yaw) * (s / 2),
    yaw,
  };
}

/**
 * A door, as the simple shapes office objects are made of: the wall's face is the plane z = 0,
 * with the door standing out from it towards -z, its middle at x = 0 and its foot on the floor.
 */
export function doorKind(theme: DoorsTheme): PropKind {
  const { widthMetres: w, heightMetres: h, thicknessMetres: t, frame, handle, kickPlate } = theme;
  const parts: PropPart[] = [
    // The leaf.
    { shape: 'box', sizeMetres: [w, h, t], positionMetres: [0, h / 2, -t / 2], color: theme.color },
    // The frame: two jambs and the head.
    ...[-1, 1].map((side): PropPart => ({
      shape: 'box',
      sizeMetres: [frame.widthMetres, h + frame.widthMetres, frame.depthMetres],
      positionMetres: [
        side * (w / 2 + frame.widthMetres / 2),
        (h + frame.widthMetres) / 2,
        -frame.depthMetres / 2,
      ],
      color: frame.color,
    })),
    {
      shape: 'box',
      sizeMetres: [w + 2 * frame.widthMetres, frame.widthMetres, frame.depthMetres],
      positionMetres: [0, h + frame.widthMetres / 2, -frame.depthMetres / 2],
      color: frame.color,
    },
    // The kick plate along the bottom of the leaf.
    {
      shape: 'box',
      sizeMetres: [w, kickPlate.heightMetres, kickPlate.thicknessMetres],
      positionMetres: [0, kickPlate.heightMetres / 2, -t - kickPlate.thicknessMetres / 2],
      color: kickPlate.color,
    },
  ];
  // The lever handle: a short spindle out of the leaf, and the lever pointing towards the middle.
  const pivotX = w / 2 - handle.insetMetres;
  parts.push(
    {
      shape: 'box',
      sizeMetres: [handle.thicknessMetres, handle.thicknessMetres, handle.standOffMetres],
      positionMetres: [pivotX, handle.heightMetres, -t - handle.standOffMetres / 2],
      color: handle.color,
    },
    {
      shape: 'box',
      sizeMetres: [handle.lengthMetres, handle.thicknessMetres, handle.thicknessMetres],
      positionMetres: [
        pivotX - handle.lengthMetres / 2 + handle.thicknessMetres / 2,
        handle.heightMetres,
        -t - handle.standOffMetres + handle.thicknessMetres / 2,
      ],
      color: handle.color,
    },
  );
  return { message: theme.message, parts };
}
