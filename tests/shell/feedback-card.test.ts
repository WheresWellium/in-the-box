import { describe, expect, it } from 'vitest';

import { feedbackCopy } from '@/shell';

describe('practice feedback', () => {
  it('names the grade, the power, the bend, and the result', () => {
    expect(
      feedbackCopy({
        grade: 'good',
        power: 0.62,
        curve: -0.4,
        outcome: 'goal',
      }),
    ).toBe('Good · power 62 · curve left · goal');
    expect(
      feedbackCopy({
        grade: null,
        power: 0,
        curve: 0,
        outcome: 'miss',
      }),
    ).toBe('No grade · power 0 · curve straight · miss');
  });
});
