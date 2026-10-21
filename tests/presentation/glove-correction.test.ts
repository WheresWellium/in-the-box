import { describe, expect, it } from 'vitest';

import { gloveCorrection } from '@/presentation/players';

describe('glove correction', () => {
  it('eases onto a near glove and leaves a far one on the dive', () => {
    expect(gloveCorrection(0)).toBe(0);
    expect(gloveCorrection(0.2)).toBe(0.35);
    expect(gloveCorrection(0.41)).toBe(0);
  });
});
