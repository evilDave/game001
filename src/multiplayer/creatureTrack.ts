import { CREATURE_CONFIG } from '../config/creature';
import type { CreaturePlace } from '../creatureMind';

/** A place of the creature as it arrived from the host, with when (seconds, this browser's clock). */
interface TimedPlace {
  place: CreaturePlace;
  hunting: boolean;
  at: number;
}

/**
 * A guest's record of where the host's creature has been, to draw it eased between the host's
 * messages a little in the past (add-creature-to-multiplayer design.md decision 5). No rendering.
 */
export class CreatureTrack {
  private places: TimedPlace[] = [];

  /** Where the host says the creature is, arriving at `at` seconds. */
  receive(place: CreaturePlace, hunting: boolean, at: number): void {
    const { updatesPerSecond, placesKept } = CREATURE_CONFIG.multiplayer;
    // Places are only sent while it moves. After standing still, it sets off from where it stood
    // one update ago, not from when it stopped, or the first step would be eased over the wait.
    const interval = 1 / updatesPerSecond;
    const last = this.places.at(-1);
    if (last && at - last.at > 2 * interval) {
      this.places.push({ ...last, at: at - interval });
    }
    this.places.push({ place, hunting, at });
    while (this.places.length > placesKept) this.places.shift();
  }

  /** Forget it: a new level, or a new round. */
  clear(): void {
    this.places = [];
  }

  /**
   * Where to draw it at `time` seconds (this browser's clock), drawDelaySeconds in the past: eased
   * between the two places either side, or the newest if that is past it. Undefined until the host
   * has said where it is.
   */
  at(time: number): { place: CreaturePlace; hunting: boolean } | undefined {
    const shown = time - CREATURE_CONFIG.multiplayer.drawDelaySeconds;
    const list = this.places;
    if (list.length === 0) return undefined;
    const after = list.findIndex((p) => p.at > shown);
    if (after === -1 || after === 0) {
      const { place, hunting } = list[after === 0 ? 0 : list.length - 1];
      return { place, hunting };
    }
    const a = list[after - 1];
    const b = list[after];
    const t = (shown - a.at) / (b.at - a.at);
    // Turn the short way round.
    const turn = Math.atan2(
      Math.sin(b.place.yaw - a.place.yaw),
      Math.cos(b.place.yaw - a.place.yaw),
    );
    return {
      place: {
        x: a.place.x + (b.place.x - a.place.x) * t,
        z: a.place.z + (b.place.z - a.place.z) * t,
        yaw: a.place.yaw + turn * t,
        walked: a.place.walked + (b.place.walked - a.place.walked) * t,
      },
      hunting: a.hunting,
    };
  }
}
