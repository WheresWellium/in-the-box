import { describe, expect, it } from 'vitest';

import { opponentChoices } from '@/shell';

describe('opponent picker', () => {
  it('lists the five personalities by their display names', () => {
    const names = opponentChoices().map((choice) => choice.name);
    expect(names).toEqual(['The Cannon', 'The Artist', 'Ice Cold', 'The Gambler', 'The Rookie']);
  });
});
