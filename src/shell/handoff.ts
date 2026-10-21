export type HandoffStep = 'hide' | 'keeper';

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
