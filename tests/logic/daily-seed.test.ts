import { describe, expect, it } from 'vitest';

import { dailyIsRepeat, dailyPersonality, dailySeed, dailyShare, nextDailyStreak } from '@/logic';

describe('daily challenge', () => {
  it('gives every machine the same seed and keeper for a date', () => {
    expect(dailySeed('2026-10-20')).toBe(dailySeed('2026-10-20'));
    expect(dailySeed('2026-10-20')).not.toBe(dailySeed('2026-10-21'));
    expect(dailyPersonality('2026-10-20')).toBe(dailyPersonality('2026-10-20'));
    expect(['cannon', 'artist', 'ice', 'gambler', 'rookie']).toContain(
      dailyPersonality('2026-10-20'),
    );
  });

  it('counts a new day and ignores a second attempt on the same day', () => {
    expect(nextDailyStreak(0, null, '2026-10-20')).toBe(1);
    expect(nextDailyStreak(4, '2026-10-19', '2026-10-20')).toBe(5);
    expect(nextDailyStreak(4, '2026-10-20', '2026-10-20')).toBe(4);
    expect(nextDailyStreak(4, '2026-10-01', '2026-10-20')).toBe(5);
    expect(dailyIsRepeat('2026-10-20', '2026-10-20')).toBe(true);
    expect(dailyIsRepeat('2026-10-19', '2026-10-20')).toBe(false);
    expect(dailyIsRepeat(null, '2026-10-20')).toBe(false);
  });

  it('draws a daily line the player can paste', () => {
    expect(dailyShare(['goal', 'miss', 'goal', 'miss', 'miss'])).toBe('⚽❌⚽❌❌');
    expect(dailyShare([])).toBe('');
  });
});
