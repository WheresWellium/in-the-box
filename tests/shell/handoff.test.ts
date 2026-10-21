import { describe, expect, it } from 'vitest';

import { handoffCopy } from '@/shell';

describe('hot-seat hand-off', () => {
  it('hides the kick, then offers an early dive or a wait', () => {
    expect(handoffCopy('hide')).toBe('Keeper, look away. The kick is locked.');
    expect(handoffCopy('keeper')).toBe('Dive now, or wait for the run-up.');
  });
});
