import { describe, expect, it } from 'vitest';
import { StepCounter, type StepSettings } from './stepCounter';

const SETTINGS: StepSettings = {
  stepLengthMetres: 1.6,
  firstStepMetres: 0.2,
  minSpeed: 0.5,
  stopSeconds: 0.15,
};

/** A frame of a 60 frames-a-second game, seconds. */
const FRAME = 1 / 60;
/** Walking speed, metres a second. */
const SPEED = 6.9;

/** Walk at SPEED for `frames` frames, and return every step taken. */
function walk(counter: StepCounter, frames: number) {
  return Array.from({ length: frames }, () => counter.advance(FRAME, SPEED * FRAME)).flat();
}

/** Stand still for `seconds`. */
function stand(counter: StepCounter, seconds: number) {
  const frames = Math.ceil(seconds / FRAME);
  return Array.from({ length: frames }, () => counter.advance(FRAME, 0)).flat();
}

describe('StepCounter', () => {
  it('takes no steps standing still', () => {
    const counter = new StepCounter(SETTINGS);
    expect(stand(counter, 5)).toEqual([]);
  });

  it('lands the first step almost at once on starting off', () => {
    const counter = new StepCounter(SETTINGS);
    // 0.2 m at 6.9 m/s is about 0.03 s: the second frame.
    expect(walk(counter, 1)).toEqual([]);
    expect(walk(counter, 1)).toEqual([0]);
  });

  it('then takes one step every step length, on alternate feet', () => {
    const counter = new StepCounter(SETTINGS);
    const seconds = 10;
    const steps = walk(counter, Math.round(seconds / FRAME));
    const metres = SPEED * seconds;
    expect(steps).toHaveLength(
      1 + Math.floor((metres - SETTINGS.firstStepMetres) / SETTINGS.stepLengthMetres),
    );
    steps.forEach((foot, i) => expect(foot).toBe(i % 2));
  });

  it('takes no steps while pushing into a wall', () => {
    const counter = new StepCounter(SETTINGS);
    // Moving a millimetre a frame, well under minSpeed.
    const steps = Array.from({ length: 300 }, () => counter.advance(FRAME, 0.001)).flat();
    expect(steps).toEqual([]);
  });

  it('starts afresh after standing still, but not after a moment', () => {
    const counter = new StepCounter(SETTINGS);
    walk(counter, 10); // one step in, 1.15 m since it.
    // A pause shorter than stopSeconds keeps the stride: the next step is still 0.45 m away.
    stand(counter, SETTINGS.stopSeconds / 2);
    expect(walk(counter, 3)).toEqual([]);
    // A real stop: the next step lands at once.
    stand(counter, SETTINGS.stopSeconds * 2);
    expect(walk(counter, 2)).toEqual([1]);
  });

  it('takes several steps in one long frame', () => {
    const counter = new StepCounter(SETTINGS);
    expect(counter.advance(1, 5.1)).toEqual([0, 1, 0, 1]);
  });

  it('starts afresh after reset', () => {
    const counter = new StepCounter(SETTINGS);
    walk(counter, 10);
    counter.reset();
    expect(walk(counter, 2)).toEqual([1]);
  });

  it('reads its settings live', () => {
    const settings = { ...SETTINGS };
    const counter = new StepCounter(settings);
    settings.stepLengthMetres = 0.5;
    expect(counter.advance(1, 5.2)).toHaveLength(11);
  });

  it('takes no steps with a step length of zero', () => {
    const counter = new StepCounter({ ...SETTINGS, stepLengthMetres: 0 });
    expect(counter.advance(1, 5)).toEqual([]);
  });
});
