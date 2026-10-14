import { MAX_TICKS_PER_FRAME, SIM_DT_SECONDS } from './math';

const TICK_EPSILON = 1e-8;

export interface FrameAdvance {
  /** Simulation steps that ran. Hit-stop holds are not included. */
  simTicks: number;
  /** Leftover fraction of a tick, in [0, 1). Frozen frames report 1. */
  alpha: number;
  frozen: boolean;
}

/**
 * Fixed-step accumulator (TDD A.7).
 * Time is counted in ticks, not by reading a clock. The caller passes the frame
 * delta. At most five ticks run per frame; leftover whole ticks are discarded.
 * `presentationScale` is for the renderer and never changes how many live ticks run.
 * Debug slow-motion is the only scale that stretches this accumulator.
 */
export class FixedStepper {
  private accumulatorTicks = 0;
  private paused = false;
  private hitStopTicks = 0;
  private debugTimeScale = 1;
  private playbackScale = 1;
  presentationScale = 1;

  get isPaused(): boolean {
    return this.paused;
  }

  get hitStopRemaining(): number {
    return this.hitStopTicks;
  }

  get timeScale(): number {
    return this.debugTimeScale;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  setDebugTimeScale(scale: number): void {
    if (!Number.isFinite(scale) || scale <= 0 || scale > 1) {
      throw new Error(`Debug time scale must be in (0, 1]: ${String(scale)}`);
    }
    this.debugTimeScale = scale;
  }

  /**
   * Slows how fast live ticks are watched. The ticks themselves do not change.
   * Presentation scale stays a renderer hint and does not affect this.
   */
  setPlaybackScale(scale: number): void {
    if (!Number.isFinite(scale) || scale <= 0 || scale > 1) {
      throw new Error(`Playback scale must be in (0, 1]: ${String(scale)}`);
    }
    this.playbackScale = scale;
  }

  /** Hold the simulation for a fixed number of ticks. Same count on every machine. */
  holdTicks(count: number): void {
    if (!Number.isInteger(count) || count < 0) {
      throw new Error(`Hit-stop ticks must be a non-negative integer: ${String(count)}`);
    }
    this.hitStopTicks += count;
  }

  advance(frameSeconds: number, step: () => void): FrameAdvance {
    if (this.paused) {
      return { simTicks: 0, alpha: this.alpha(), frozen: this.hitStopTicks > 0 };
    }
    if (frameSeconds > 0 && Number.isFinite(frameSeconds)) {
      this.accumulatorTicks +=
        (frameSeconds * this.debugTimeScale * this.playbackScale) / SIM_DT_SECONDS;
    }
    let simTicks = 0;
    let consumed = 0;
    let frozen = false;
    while (this.accumulatorTicks + TICK_EPSILON >= 1 && consumed < MAX_TICKS_PER_FRAME) {
      if (this.hitStopTicks > 0) {
        this.hitStopTicks -= 1;
        frozen = true;
      } else {
        step();
        simTicks += 1;
        frozen = false;
      }
      this.accumulatorTicks -= 1;
      consumed += 1;
    }
    if (this.accumulatorTicks < TICK_EPSILON) {
      this.accumulatorTicks = 0;
    }
    if (this.accumulatorTicks >= 1) {
      this.accumulatorTicks %= 1;
    }
    const stillFrozen = frozen || this.hitStopTicks > 0;
    return {
      simTicks,
      alpha: stillFrozen ? 1 : this.alpha(),
      frozen: stillFrozen,
    };
  }

  /** Run one simulation tick even while paused. Does not clear pause. */
  stepOnce(step: () => void): void {
    if (this.hitStopTicks > 0) {
      this.hitStopTicks -= 1;
      return;
    }
    step();
  }

  private alpha(): number {
    if (this.accumulatorTicks <= 0) {
      return 0;
    }
    if (this.accumulatorTicks >= 1) {
      return 0;
    }
    return this.accumulatorTicks;
  }
}
