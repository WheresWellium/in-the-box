import type { FixedStepper, FrameAdvance } from '@/core';

export interface LoopHandlers {
  step: () => void;
  render: (advance: FrameAdvance, frameSeconds: number) => void;
}

/**
 * Display loop. Wall-clock reads stay here, never in the simulation (TDD A.7).
 * A hidden tab pauses the stepper and drops the gap so the match does not fast-forward.
 */
export class BrowserLoop {
  private frameHandle = 0;
  private lastStamp = 0;
  private dropNextDelta = true;
  private running = false;
  private userPaused = false;
  private hidden = false;
  private suspended = false;

  constructor(
    private readonly stepper: FixedStepper,
    private readonly handlers: LoopHandlers,
  ) {}

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.dropNextDelta = true;
    this.frameHandle = requestAnimationFrame(this.onFrame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameHandle);
  }

  setUserPaused(paused: boolean): void {
    this.userPaused = paused;
    this.syncPause();
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.dropNextDelta = true;
    this.syncPause();
  }

  /** Graphics context loss. Same pause path as a hidden tab: no ticks, no catch-up. */
  setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    this.dropNextDelta = true;
    this.syncPause();
  }

  private syncPause(): void {
    this.stepper.setPaused(this.userPaused || this.hidden || this.suspended);
  }

  private readonly onFrame = (stamp: number): void => {
    if (!this.running) {
      return;
    }
    const frameSeconds = this.dropNextDelta ? 0 : Math.max(0, (stamp - this.lastStamp) / 1000);
    this.dropNextDelta = false;
    this.lastStamp = stamp;
    const advance = this.stepper.advance(frameSeconds, this.handlers.step);
    this.handlers.render(advance, frameSeconds);
    this.frameHandle = requestAnimationFrame(this.onFrame);
  };
}
