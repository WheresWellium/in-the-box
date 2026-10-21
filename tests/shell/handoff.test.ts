import { describe, expect, it } from 'vitest';

import { classifyHotSeatRelease, handoffCopy } from '@/shell';

describe('hot-seat hand-off', () => {
  it('hides the kick, then offers an early dive or a wait', () => {
    expect(handoffCopy('hide')).toBe('Keeper, look away. The kick is locked.');
    expect(handoffCopy('keeper')).toBe('Dive now, or wait for the run-up.');
  });

  it('opens the card once, then lets the closing release start the run-up', () => {
    const aiming = {
      hotSeat: true,
      release: true,
      aiming: true,
      live: true,
      coverHold: false,
      finishing: false,
    };
    expect(classifyHotSeatRelease(aiming)).toBe('open-card');
    expect(classifyHotSeatRelease({ ...aiming, coverHold: true })).toBe('ignore');
    expect(classifyHotSeatRelease({ ...aiming, finishing: true })).toBe('start-run-up');
    expect(classifyHotSeatRelease({ ...aiming, hotSeat: false })).toBe('ignore');
  });
});
