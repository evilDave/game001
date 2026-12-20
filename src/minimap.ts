import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MINIMAP_CONFIG } from './config/minimap';
import { mapColors, type MapColors } from './mapColors';
import { GENERATION_CONFIG } from './config/generation';
import { CONTROLS_CONFIG } from './config/controls';
import { CREATURE_CONFIG } from './config/creature';
import { MULTIPLAYER_CONFIG } from './config/multiplayer';
import type { OtherOnMap } from './multiplayer/otherPlayers';
import { DEV_CONFIG } from './config/dev';
import { cellCenter, isFloor, type Level } from './level/level';
import { hasLineOfSight } from './level/sight';
import type { PlayerController } from './player';
import { isForFormControl } from './formControl';

function element<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el as T;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas drawing is not available');
  return ctx;
}

/** Cells of border drawn around the grid, since cells outside it count as walls. */
const BORDER_CELLS = 1;

/**
 * The map of what the player has seen. A floor cell is revealed the first time some of it is
 * actually on screen with nothing in the way, at any distance; it and the walls next to it are
 * then painted once onto a stored image of the whole level (the cell the player stands on counts
 * straight away); each frame that image is drawn
 * turned and centred on the player, so the way they face is always up. A small round map sits in
 * the top-left corner; a large one opens over the view with M (or by tapping the small map when
 * playing by touch). Office objects already looked at are marked, and so is the exit once the
 * player has the key. The creature shows as a dot, but only while it stands on a cell already seen.
 */
export class Minimap {
  private readonly corner = element<HTMLCanvasElement>('minimap');
  private readonly large = element<HTMLCanvasElement>('minimap-large');
  private readonly cornerCtx = context(this.corner);
  private readonly largeCtx = context(this.large);
  /** The whole level as explored so far, imagePixelsPerCell pixels per cell. */
  private readonly image = document.createElement('canvas');
  private readonly imageCtx = context(this.image);
  private level: Level | undefined;
  /** seen[row * cols + col] is 1 once the player has seen that floor cell. */
  private seen = new Uint8Array(0);
  /** Where the player stood when the map last looked around, metres. */
  private lookedFrom: { x: number; z: number } | undefined;
  /** Cells not yet seen that are in clear line of sight from lookedFrom: revealed once on screen. */
  private inSight: number[] = [];
  /** Points of each of those cells to try on screen, world space, metres. */
  private readonly samplePoints = new Map<number, Vector3[]>();
  private checkedObjects: { x: number; z: number }[] = [];
  private exit: { x: number; z: number } | undefined;
  /** Where the key's object is, when it is to be marked (a dev menu aid). */
  private key: { x: number; z: number } | undefined;
  /** Whether every cell has been revealed (a dev menu aid). */
  private allRevealed = false;
  /** The other players in a multiplayer game, set each frame. */
  private others: readonly OtherOnMap[] = [];
  private largeOpen = false;
  /** This level's floor and wall colours, made from its coverings. */
  private colors: MapColors = { floor: '', wall: '' };

  constructor(
    private readonly player: PlayerController,
    private readonly camera: Camera,
  ) {
    const { corner } = MINIMAP_CONFIG;
    document.documentElement.style.setProperty('--minimap-margin', `${corner.marginPx}px`);

    window.addEventListener('keydown', (e) => {
      if (CONTROLS_CONFIG.map.includes(e.code) && !e.repeat && !isForFormControl(e)) {
        this.toggleLarge();
      }
    });
    // Only reachable by touch: the small map lets taps through to it only in touch mode.
    this.corner.addEventListener('click', () => this.toggleLarge());
  }

  /** Forget the last round's map and start an empty one for `level`. */
  start(level: Level) {
    this.level = level;
    this.colors = mapColors(level.theme);
    this.seen = new Uint8Array(level.cols * level.rows);
    this.lookedFrom = undefined;
    this.inSight = [];
    this.samplePoints.clear();
    this.checkedObjects = [];
    this.exit = undefined;
    this.allRevealed = false;
    this.setLargeOpen(false);
    const ppc = MINIMAP_CONFIG.imagePixelsPerCell;
    this.image.width = (level.cols + 2 * BORDER_CELLS) * ppc;
    this.image.height = (level.rows + 2 * BORDER_CELLS) * ppc;
    this.imageCtx.clearRect(0, 0, this.image.width, this.image.height);
  }

  /** Mark an office object, at x, z metres, as looked at. */
  markChecked(x: number, z: number) {
    this.checkedObjects.push({ x, z });
  }

  /** Mark the exit, standing at x, z metres. */
  showExit(x: number, z: number) {
    this.exit = { x, z };
  }

  setLargeOpen(open: boolean) {
    this.largeOpen = open;
    this.large.hidden = !open;
  }

  /** Mark the key's object at x, z metres on the map, or stop marking it (a dev menu aid). */
  showKey(at: { x: number; z: number } | undefined) {
    this.key = at;
  }

  /** Reveal the whole map at once (a dev menu aid). */
  revealAll() {
    const level = this.level;
    if (!level || this.allRevealed) return;
    this.allRevealed = true;
    for (let row = 0; row < level.rows; row++) {
      for (let col = 0; col < level.cols; col++) {
        if (isFloor(level, col, row) && !this.seen[row * level.cols + col]) {
          this.markSeen(level, col, row);
        }
      }
    }
  }

  /**
   * Where the other players in a multiplayer game stand now: each shows as a dot in their colour,
   * but only while they stand on a cell already seen.
   */
  setOthers(others: readonly OtherOnMap[]) {
    this.others = others;
  }

  /**
   * Record where the player stands and redraw the maps, with the creature at `creature` (not
   * shown if undefined).
   */
  update(creature: { x: number; z: number } | undefined) {
    const level = this.level;
    if (!level) return;
    const player = this.player.position;
    const moved = this.lookedFrom
      ? Math.hypot(player.x - this.lookedFrom.x, player.z - this.lookedFrom.z)
      : Infinity;
    if (moved >= MINIMAP_CONFIG.reveal.everyMetres) {
      this.lookedFrom = player;
      this.lookAround(level, player);
    }
    this.revealOnScreen(level);
    const shownCreature = creature && this.isSeenAt(level, creature) ? creature : undefined;
    const shownOthers = this.others.filter((other) => this.isSeenAt(level, other));

    const { corner, large } = MINIMAP_CONFIG;
    this.draw(
      this.corner,
      this.cornerCtx,
      corner.diameterPx,
      corner.viewRadiusMetres,
      shownCreature,
      shownOthers,
    );
    if (this.largeOpen) {
      const diameter = Math.min(window.innerWidth, window.innerHeight) * large.screenShare;
      this.draw(
        this.large,
        this.largeCtx,
        diameter,
        large.viewRadiusMetres,
        shownCreature,
        shownOthers,
      );
    }
  }

  /** Whether the floor cell at x, z metres has been seen. */
  private isSeenAt(level: Level, at: { x: number; z: number }): boolean {
    const col = Math.floor(at.x / level.cellSize);
    const row = level.rows - 1 - Math.floor(at.z / level.cellSize);
    return isFloor(level, col, row) && this.seen[row * level.cols + col] === 1;
  }

  private toggleLarge() {
    if (this.level && this.player.isActive) this.setLargeOpen(!this.largeOpen);
  }

  /**
   * Find every floor cell not yet seen that is in clear line of sight from `from`, in any
   * direction; revealOnScreen then reveals each one once it is on screen. Spreads out from the
   * player's cell (which counts as seen at once) through cells already seen or in sight: a cell
   * counts as in sight if any of a few points in it can be seen.
   */
  private lookAround(level: Level, from: { x: number; z: number }) {
    const { cols } = level;
    const startCol = Math.floor(from.x / level.cellSize);
    const startRow = level.rows - 1 - Math.floor(from.z / level.cellSize);
    this.inSight = [];
    if (!isFloor(level, startCol, startRow)) return;
    const start = startRow * cols + startCol;
    if (!this.seen[start]) this.markSeen(level, startCol, startRow);

    const visited = new Uint8Array(this.seen.length);
    const queue = [start];
    visited[start] = 1;
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head];
      const col = index % cols;
      const row = Math.floor(index / cols);
      if (!this.seen[index]) {
        const points = this.cellPoints(level, index);
        if (!points.some((p) => hasLineOfSight(level, from, { x: p.x, z: p.z }))) continue;
        this.inSight.push(index);
      }
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const c = col + dc;
        const r = row + dr;
        const next = r * cols + c;
        if (!isFloor(level, c, r) || visited[next]) continue;
        visited[next] = 1;
        queue.push(next);
      }
    }
  }

  /** Reveal the cells in sight that are now on screen. */
  private revealOnScreen(level: Level) {
    if (this.inSight.length === 0) return;
    const viewProjection = this.camera.getTransformationMatrix();
    const view = this.camera.getViewMatrix();
    const projected = new Vector3();
    const onScreen = (p: Vector3) => {
      // Behind the eyes: the projection would flip it onto the screen.
      if (Vector3.TransformCoordinates(p, view).z <= this.camera.minZ) return false;
      Vector3.TransformCoordinatesToRef(p, viewProjection, projected);
      return Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1;
    };
    this.inSight = this.inSight.filter((index) => {
      if (this.seen[index]) return false;
      if (!this.cellPoints(level, index).some(onScreen)) return true;
      this.markSeen(level, index % level.cols, Math.floor(index / level.cols));
      return false;
    });
  }

  /**
   * Points of a cell that count for seeing it: its centre and four points around it, on the
   * floor and at each height in MINIMAP_CONFIG.reveal.sampleHeightShares.
   */
  private cellPoints(level: Level, index: number): Vector3[] {
    let points = this.samplePoints.get(index);
    if (points) return points;
    const { reveal } = MINIMAP_CONFIG;
    const centre = cellCenter(level, {
      col: index % level.cols,
      row: Math.floor(index / level.cols),
    });
    const inset = (reveal.samplePointShare * level.cellSize) / 2;
    const offsets = [
      [0, 0],
      [-inset, -inset],
      [inset, -inset],
      [-inset, inset],
      [inset, inset],
    ];
    points = reveal.sampleHeightShares.flatMap((share) =>
      offsets.map(
        ([dx, dz]) =>
          new Vector3(centre.x + dx, share * GENERATION_CONFIG.ceilingHeightMetres, centre.z + dz),
      ),
    );
    this.samplePoints.set(index, points);
    return points;
  }

  /** Paint a newly seen floor cell, and the walls around it, onto the stored image. */
  private markSeen(level: Level, col: number, row: number) {
    this.seen[row * level.cols + col] = 1;

    const { colors } = this;
    this.paintCell(col, row, colors.floor);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!isFloor(level, col + dc, row + dr)) this.paintCell(col + dc, row + dr, colors.wall);
      }
    }
  }

  private paintCell(col: number, row: number, color: string) {
    const ppc = MINIMAP_CONFIG.imagePixelsPerCell;
    const left = (col + BORDER_CELLS) * ppc;
    const top = (row + BORDER_CELLS) * ppc;
    // Cleared first, so painting a cell twice does not stack see-through colours.
    this.imageCtx.clearRect(left, top, ppc, ppc);
    this.imageCtx.fillStyle = color;
    this.imageCtx.fillRect(left, top, ppc, ppc);
  }

  /** Draw a round map, diameterCss across, showing viewRadiusMetres around the player. */
  private draw(
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    diameterCss: number,
    viewRadiusMetres: number,
    creature: { x: number; z: number } | undefined,
    others: readonly OtherOnMap[],
  ) {
    const level = this.level;
    if (!level) return;
    const cfg = MINIMAP_CONFIG;
    const dpr = window.devicePixelRatio || 1;
    const size = Math.round(diameterCss * dpr);
    // Check both sides: a new canvas is 300 by 150, so the width alone can already match.
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = canvas.height = size;
    }
    const cssSize = `${diameterCss}px`;
    if (canvas.style.width !== cssSize) canvas.style.width = canvas.style.height = cssSize;
    const radius = size / 2;
    const border = cfg.borderWidthPx * dpr;
    const pixelsPerMetre = (radius - border) / viewRadiusMetres;
    const { x, z } = this.player.position;
    const yaw = this.player.yawRadians;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(radius, radius, radius - border / 2, 0, Math.PI * 2);
    ctx.fillStyle = cfg.colors.background;
    ctx.fill();
    ctx.clip();

    // The stored image, turned so the player's facing is up. Image y runs south, like rows.
    const ppc = cfg.imagePixelsPerCell;
    const imageX = (x / level.cellSize + BORDER_CELLS) * ppc;
    const imageY = (level.rows - z / level.cellSize + BORDER_CELLS) * ppc;
    const scale = (pixelsPerMetre * level.cellSize) / ppc;
    ctx.save();
    ctx.translate(radius, radius);
    ctx.rotate(-yaw);
    ctx.scale(scale, scale);
    ctx.drawImage(this.image, -imageX, -imageY);
    ctx.restore();

    // World x, z to a point on this map.
    const cos = Math.cos(-yaw);
    const sin = Math.sin(-yaw);
    const toMap = (wx: number, wz: number) => {
      const east = wx - x;
      const south = z - wz;
      return {
        x: radius + (east * cos - south * sin) * pixelsPerMetre,
        y: radius + (east * sin + south * cos) * pixelsPerMetre,
      };
    };
    const dot = (point: { x: number; y: number }, diameterPx: number) => {
      ctx.beginPath();
      ctx.arc(point.x, point.y, (diameterPx * dpr) / 2, 0, Math.PI * 2);
      ctx.fill();
    };

    ctx.fillStyle = cfg.colors.checkedObject;
    for (const object of this.checkedObjects)
      dot(toMap(object.x, object.z), cfg.checkedObjectDiameterPx);

    if (this.exit) {
      ctx.save();
      ctx.shadowColor = cfg.colors.exitGlow;
      ctx.shadowBlur = cfg.exitGlowPx * dpr;
      ctx.fillStyle = cfg.colors.exit;
      dot(toMap(this.exit.x, this.exit.z), cfg.exitDiameterPx);
      ctx.restore();
    }

    if (this.key) {
      ctx.fillStyle = DEV_CONFIG.keyMarker.color;
      dot(toMap(this.key.x, this.key.z), DEV_CONFIG.keyMarker.diameterPx);
    }

    const { mapDot } = MULTIPLAYER_CONFIG;
    ctx.strokeStyle = mapDot.outlineColor;
    ctx.lineWidth = mapDot.outlinePx * dpr;
    for (const other of others) {
      ctx.fillStyle = other.color;
      dot(toMap(other.x, other.z), mapDot.diameterPx);
      ctx.stroke();
    }

    if (creature) {
      ctx.fillStyle = CREATURE_CONFIG.map.color;
      dot(toMap(creature.x, creature.z), CREATURE_CONFIG.map.diameterPx);
    }

    // The player: an arrow in the middle, pointing up.
    const { lengthPx, widthShare, notchShare } = cfg.playerArrow;
    const length = lengthPx * dpr;
    const halfWidth = (length * widthShare) / 2;
    const tail = radius + length / 2;
    ctx.fillStyle = cfg.colors.player;
    ctx.beginPath();
    ctx.moveTo(radius, radius - length / 2);
    ctx.lineTo(radius + halfWidth, tail);
    ctx.lineTo(radius, tail - length * notchShare);
    ctx.lineTo(radius - halfWidth, tail);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(radius, radius, radius - border / 2, 0, Math.PI * 2);
    ctx.strokeStyle = cfg.colors.border;
    ctx.lineWidth = border;
    ctx.stroke();
  }
}
