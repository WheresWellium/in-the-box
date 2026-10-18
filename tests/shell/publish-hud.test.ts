import { describe, expect, it } from 'vitest';

import { bannerCopy, dotRoles } from '@/shell';

describe('shootout board', () => {
  it('names a deciding kick and leaves an ordinary one quiet', () => {
    expect(
      bannerCopy({
        live: true,
        winner: null,
        suddenDeath: false,
        decisive: true,
        humanShoots: true,
      }),
    ).toBe('Must score');
    expect(
      bannerCopy({
        live: true,
        winner: null,
        suddenDeath: true,
        decisive: true,
        humanShoots: false,
      }),
    ).toBe('Sudden death · must save');
    expect(
      bannerCopy({
        live: false,
        winner: null,
        suddenDeath: true,
        decisive: true,
        humanShoots: true,
      }),
    ).toBe('');
  });

  it('pulses only the kick about to be taken', () => {
    expect(dotRoles(['goal'], true)).toEqual(['goal', 'next', 'pending', 'pending', 'pending']);
    expect(dotRoles(['goal', 'miss'], false)).toEqual([
      'goal',
      'miss',
      'pending',
      'pending',
      'pending',
    ]);
  });
});
