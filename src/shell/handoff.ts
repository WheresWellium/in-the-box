export type HandoffStep = 'hide' | 'keeper';

export type HotSeatRelease = 'open-card' | 'start-run-up' | 'ignore';

/**
 * The shooter's release opens the hand-off card. The release that closes
 * the card starts the run-up. Treating that second release as a new kick
 * puts the card back up forever.
 */
export function classifyHotSeatRelease(input: {
  hotSeat: boolean;
  release: boolean;
  aiming: boolean;
  live: boolean;
  coverHold: boolean;
  finishing: boolean;
}): HotSeatRelease {
  if (!input.hotSeat || !input.release || !input.aiming || !input.live) {
    return 'ignore';
  }
  if (input.finishing) {
    return 'start-run-up';
  }
  if (input.coverHold) {
    return 'ignore';
  }
  return 'open-card';
}

export function handoffCopy(step: HandoffStep): string {
  switch (step) {
    case 'hide':
      return 'Keeper, look away. The kick is locked.';
    case 'keeper':
      return 'Dive now, or wait for the run-up.';
    default: {
      const never: never = step;
      return never;
    }
  }
}
