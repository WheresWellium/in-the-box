import type { PersonalityId } from '@/data';
import { PERSONALITY_IDS } from '@/data';

import type { KickMark } from './shootout-rules';

/**
 * One daily challenge for every machine. The date is a UTC `YYYY-MM-DD`
 * string from the shell. This function does not read a clock.
 */
export function dailySeed(utcDate: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < utcDate.length; index += 1) {
    hash ^= utcDate.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function dailyPersonality(utcDate: string): PersonalityId {
  const index = dailySeed(utcDate) % PERSONALITY_IDS.length;
  return PERSONALITY_IDS[index] ?? 'rookie';
}

/**
 * A missed day does not wipe the streak. Playing again counts.
 * Playing twice on the same date does not.
 */
export function nextDailyStreak(previous: number, lastDate: string | null, today: string): number {
  if (lastDate === today) {
    return previous;
  }
  return previous + 1;
}

/** A second run on the same UTC date is practice. It does not score. */
export function dailyIsRepeat(lastDate: string | null, today: string): boolean {
  return lastDate === today;
}

/** A line the player can paste. Goals are a ball. Misses are a cross. */
export function dailyShare(marks: readonly KickMark[]): string {
  return marks.map((mark) => markGlyph(mark)).join('');
}

function markGlyph(mark: KickMark): string {
  switch (mark) {
    case 'goal':
      return '⚽';
    case 'miss':
      return '❌';
    default: {
      const never: never = mark;
      return never;
    }
  }
}
