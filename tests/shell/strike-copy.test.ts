import { describe, expect, it } from 'vitest';

import { describeStrike } from '@/shell';

describe('strike copy', () => {
  it('names the pace and the bend', () => {
    expect(describeStrike(0.2, 0)).toBe('A soft one, sent straight');
    expect(describeStrike(0.62, 1)).toBe('A driven shot, bending right');
    expect(describeStrike(0.9, -1)).toBe('A blast, bending left');
  });
});
