/**
 * What the player is doing between ticks.
 * The shell writes this. The shot model reads it. Neither owns the other's objects.
 */

export interface ShotActions {
  /** Metres on the goal plane. Both null means the stick and keys are steering. */
  aimX: number | null;
  aimY: number | null;
  /** -1, 0, or 1. Ignored while an absolute aim is set. */
  nudgeX: number;
  nudgeY: number;
  powerHeld: boolean;
  /** -1 full left, 1 full right, applied only while the hold is down. */
  curveAxis: number;
  /** Rising edge of the release. The shot model clears it. */
  release: boolean;
  /** Armed before the hold. The run-up pauses, then contact is late. */
  stutter: boolean;
  /** Skip the rest of the result hold once it has been readable. */
  settleSkip: boolean;
  /**
   * Hot-seat hand-off. Aim, power, and curve stay put, and release does not
   * start the run-up. The stepper keeps ticking.
   */
  coverHold: boolean;
  /**
   * The shootout is replaying this kick. The shot model stays on the result
   * so the next aim cannot open while the picture is still in the past.
   */
  replayHold: boolean;
}

export function createShotActions(): ShotActions {
  return {
    aimX: null,
    aimY: null,
    nudgeX: 0,
    nudgeY: 0,
    powerHeld: false,
    curveAxis: 0,
    release: false,
    stutter: false,
    settleSkip: false,
    replayHold: false,
    coverHold: false,
  };
}
