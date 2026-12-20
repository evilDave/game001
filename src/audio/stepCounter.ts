/** How steps fall as the player walks (the `steps` part of FootstepsTheme). */
export interface StepSettings {
  /** Distance walked for each step, metres. */
  stepLengthMetres: number;
  /** Distance walked from standing still to the first step, metres: short, so it lands at once. */
  firstStepMetres: number;
  /** Slower than this counts as standing still (pushing into a wall, say), metres a second. */
  minSpeed: number;
  /** Time standing still after which the next step is a first step again, seconds. */
  stopSeconds: number;
}

/** Which foot a step is on. */
export type Foot = 0 | 1;

/**
 * Counts the player's steps from the distance they actually walk, so standing still, or pushing
 * into a wall, takes none. Starting off from standing still lands the first step almost at once;
 * after that a step falls every stepLengthMetres, on alternate feet.
 *
 * It reads `settings` on every call, so changes to them show at once.
 */
export class StepCounter {
  /** Distance left to walk until the next step, metres. */
  private untilStep: number;
  /** Time spent standing still, seconds. */
  private stillSeconds = 0;
  private foot: Foot = 0;

  constructor(private readonly settings: StepSettings) {
    this.untilStep = settings.firstStepMetres;
  }

  /** Back to standing still, the next step a first step (for a new round). */
  reset() {
    this.untilStep = this.settings.firstStepMetres;
    this.stillSeconds = 0;
  }

  /**
   * Advance by `dt` seconds, in which the player walked `metres`. Returns the feet of the steps
   * taken in that time, in order (usually none or one).
   */
  advance(dt: number, metres: number): Foot[] {
    const { stepLengthMetres, firstStepMetres, minSpeed, stopSeconds } = this.settings;
    // A step length of zero (from the dev menu) would never stop stepping.
    if (dt <= 0 || stepLengthMetres <= 0) return [];
    if (metres / dt < minSpeed) {
      this.stillSeconds += dt;
      if (this.stillSeconds >= stopSeconds) this.untilStep = firstStepMetres;
      return [];
    }
    this.stillSeconds = 0;
    this.untilStep -= metres;
    const steps: Foot[] = [];
    while (this.untilStep <= 0) {
      steps.push(this.foot);
      this.foot = this.foot === 0 ? 1 : 0;
      this.untilStep += stepLengthMetres;
    }
    return steps;
  }
}
