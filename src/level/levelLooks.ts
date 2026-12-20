import type { Scene } from '@babylonjs/core/scene';
import { PropFactory } from '../props';
import { LevelMaterials, type LevelLook } from './buildLevel';
import type { Level } from './level';

/**
 * Each level's look (its materials, textures and objects' factory), made from its theme the first
 * time the level is built and kept for the page's life, so a new map of the same level does not
 * generate them again.
 */
export class LevelLooks {
  private readonly looks = new Map<number, LevelLook>();

  constructor(private readonly scene: Scene) {}

  /** The look of level number `number`, of which `level` is a map. */
  get(number: number, level: Level): LevelLook {
    let look = this.looks.get(number);
    if (!look) {
      look = {
        materials: new LevelMaterials(this.scene, level.theme, level.cellSize, level.ceilingHeight),
        props: new PropFactory(this.scene, level.theme.props),
      };
      this.looks.set(number, look);
    }
    return look;
  }
}
