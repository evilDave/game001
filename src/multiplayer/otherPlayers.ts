import type { Scene } from '@babylonjs/core/scene';
import type { PlayerId, PlayerInfo } from '../../shared/protocol';
import { MULTIPLAYER_CONFIG } from '../config/multiplayer';
import type { BakedLighting } from '../level/lighting';
import { PlayerFigure } from './playerFigure';
import type { OtherPoses } from './poses';

/**
 * The figures of the other players in a multiplayer game, one for each player heard from, drawn a
 * little in the past and eased between the positions they sent.
 */
export class OtherPlayers {
  private readonly figures = new Map<PlayerId, PlayerFigure>();

  constructor(
    private readonly scene: Scene,
    private readonly poses: OtherPoses,
  ) {}

  /**
   * Place every other player's figure for this frame, as seen from (viewX, viewZ). `players` is
   * everyone in the game; a figure is made the first time a player's position arrives, and taken
   * away once they have gone.
   */
  update(
    now: number,
    players: ReadonlyMap<PlayerId, PlayerInfo>,
    lighting: BakedLighting | undefined,
    viewX: number,
    viewZ: number,
  ): void {
    const time = now - MULTIPLAYER_CONFIG.drawDelaySeconds;
    for (const [id, figure] of this.figures) {
      if (!this.poses.all.has(id) || !players.has(id)) {
        figure.dispose();
        this.figures.delete(id);
      }
    }
    for (const id of this.poses.all.keys()) {
      const info = players.get(id);
      const pose = this.poses.poseAt(id, time);
      if (!info || !pose) continue;
      let figure = this.figures.get(id);
      if (!figure) {
        const { colors } = MULTIPLAYER_CONFIG.figure;
        figure = new PlayerFigure(this.scene, info.name, colors[(id - 1) % colors.length]);
        this.figures.set(id, figure);
      }
      figure.place(pose, lighting, viewX, viewZ);
    }
  }

  /** Take every figure away. */
  clear(): void {
    for (const figure of this.figures.values()) figure.dispose();
    this.figures.clear();
  }
}
