import type { ShootoutMode } from '@/core';

const MODES: readonly ShootoutMode[] = ['quick-cpu', 'daily', 'hot-seat', 'practice'];

export function modeLabel(mode: ShootoutMode): string {
  switch (mode) {
    case 'quick-cpu':
      return 'Quick shootout';
    case 'daily':
      return 'Daily penalty';
    case 'hot-seat':
      return 'Hot-seat duel';
    case 'practice':
      return 'Practice';
    default: {
      const never: never = mode;
      return never;
    }
  }
}

/** One-line win condition for the title board and mode pickers. */
export function modeGoal(): string {
  return 'Beat the keeper. Best of five wins the shootout.';
}

export function modeDetail(mode: ShootoutMode): string {
  switch (mode) {
    case 'quick-cpu':
      return 'First to three against The Rookie.';
    case 'daily':
      return 'One shared keeper. One scored attempt today.';
    case 'hot-seat':
      return 'Pass the device. You lock the kick; they dive.';
    case 'practice':
      return 'Endless kicks. The scoreboard stays quiet.';
    default: {
      const never: never = mode;
      return never;
    }
  }
}

export function parseMode(value: string): ShootoutMode {
  for (const mode of MODES) {
    if (mode === value) {
      return mode;
    }
  }
  return 'quick-cpu';
}

/** The player picks a mode before the first whistle. Esc starts a quick shootout. */
export function chooseMode(dialog: HTMLDialogElement): Promise<ShootoutMode> {
  if (dialog.open) {
    return Promise.resolve('quick-cpu');
  }
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener(
      'close',
      () => {
        resolve(parseMode(dialog.returnValue));
      },
      { once: true },
    );
  });
}
