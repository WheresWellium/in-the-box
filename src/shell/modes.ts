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

export function modeDetail(mode: ShootoutMode): string {
  switch (mode) {
    case 'quick-cpu':
      return 'Best of five against The Rookie.';
    case 'daily':
      return 'Same keeper for everyone today. One scored attempt.';
    case 'hot-seat':
      return 'Two players, one screen. Lock the kick, then the dive.';
    case 'practice':
      return 'Keep shooting. The score stays put.';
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
