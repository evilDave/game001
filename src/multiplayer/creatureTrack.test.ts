import { describe, expect, it } from 'vitest';
import { CREATURE_CONFIG } from '../config/creature';
import { CreatureTrack } from './creatureTrack';

const { drawDelaySeconds, updatesPerSecond, placesKept } = CREATURE_CONFIG.multiplayer;
const gap = 1 / updatesPerSecond;
const place = (x: number, walked = x) => ({ x, z: 0, yaw: 0, walked });

describe('CreatureTrack', () => {
  it('knows nothing until the host has said where it is', () => {
    expect(new CreatureTrack().at(10)).toBeUndefined();
  });

  it('draws it eased between messages, drawDelaySeconds in the past', () => {
    const track = new CreatureTrack();
    track.receive(place(0), false, 10);
    track.receive(place(1), true, 10 + gap);
    const halfway = track.at(10 + gap / 2 + drawDelaySeconds)!;
    expect(halfway.place.x).toBeCloseTo(0.5);
    expect(halfway.place.walked).toBeCloseTo(0.5);
    expect(halfway.hunting).toBe(false);
  });

  it('holds the newest place once time has passed it', () => {
    const track = new CreatureTrack();
    track.receive(place(0), false, 10);
    track.receive(place(1), true, 10 + gap);
    expect(track.at(20)).toEqual({ place: place(1), hunting: true });
  });

  it('sets off from where it stood, not from when it stopped', () => {
    const track = new CreatureTrack();
    track.receive(place(0), false, 10);
    // Stood still for 5 s, then one step on.
    track.receive(place(1), false, 15);
    expect(track.at(15 - gap + drawDelaySeconds)!.place.x).toBeCloseTo(0);
    expect(track.at(15 - gap / 2 + drawDelaySeconds)!.place.x).toBeCloseTo(0.5);
  });

  it('keeps only the latest few places, and forgets them all when cleared', () => {
    const track = new CreatureTrack();
    for (let i = 0; i < placesKept + 3; i++) track.receive(place(i), false, i * gap);
    expect(track.at(0)!.place.x).toBe(3);
    track.clear();
    expect(track.at(100)).toBeUndefined();
  });
});
