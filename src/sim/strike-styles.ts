/** The run-up holds this long, then finishes. Contact is the tuned run-up plus this. */
export const STUTTER_DELAY_S = 0.18;

/**
 * Plays the first 45% of the run-up, holds, then finishes.
 * With no delay this is just elapsed / runUpTicks.
 */
export function stutterProgress(elapsed: number, runUpTicks: number, delayTicks: number): number {
  if (runUpTicks <= 0) {
    return 1;
  }
  if (delayTicks <= 0) {
    const plain = elapsed / runUpTicks;
    return plain < 0 ? 0 : plain > 1 ? 1 : plain;
  }
  const pauseAt = Math.floor(runUpTicks * 0.45);
  if (elapsed <= pauseAt) {
    return elapsed / runUpTicks;
  }
  if (elapsed <= pauseAt + delayTicks) {
    return pauseAt / runUpTicks;
  }
  const after = (elapsed - delayTicks) / runUpTicks;
  return after < 0 ? 0 : after > 1 ? 1 : after;
}

/** Clip time of the hold, so the picture can recognise the pause. */
export function stutterHoldTime(runUpTicks: number, contactS: number): number {
  if (runUpTicks <= 0) {
    return 0;
  }
  return (Math.floor(runUpTicks * 0.45) / runUpTicks) * contactS;
}
