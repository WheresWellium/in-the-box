import { describe, expect, it } from 'vitest';

import { isSpectacular } from '@/logic/kick-resolver';

describe('spectacular kicks', () => {
  it('marks a top corner, a post, and a reactive save', () => {
    expect(isSpectacular('goal', 2.4, 0.4, null)).toBe(true);
    expect(isSpectacular('goal', 0.2, 1.8, null)).toBe(true);
    expect(isSpectacular('goal', 0.2, 1.2, null)).toBe(false);
    expect(isSpectacular('post', 0, 0, null)).toBe(true);
    expect(isSpectacular('save', 0, 0, 'reactive')).toBe(true);
    expect(isSpectacular('save', 0, 0, 'early')).toBe(false);
    expect(isSpectacular('miss', 3, 2, null)).toBe(false);
  });
});
