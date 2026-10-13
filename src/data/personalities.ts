import { assertNever, type DiveZone } from '@/core';

/**
 * CPU opponents (TDD B.6, B.13). One profile, two jobs: shooting and keeping.
 * Tell rates stay in tuning, by difficulty. These weights are the personalities.
 */

export const PERSONALITY_IDS = ['cannon', 'artist', 'ice', 'gambler', 'rookie'] as const;

export type PersonalityId = (typeof PERSONALITY_IDS)[number];

export type TellSide = 'left' | 'centre' | 'right';

export type ZoneWeights = readonly [number, number, number, number, number, number];

export interface Tendency {
  centre: number;
  spread: number;
}

export interface TimingMix {
  perfect: number;
  good: number;
  poor: number;
}

export interface PersonalityProfile {
  id: PersonalityId;
  name: string;
  /** Order matches DIVE_ZONES: low-left, high-left, low-centre, high-centre, low-right, high-right. */
  shootZoneWeights: ZoneWeights;
  diveZoneWeights: ZoneWeights;
  power: Tendency;
  curve: Tendency;
  timing: TimingMix;
  earlyDiveTendency: number;
  adaptation: number;
  /** Added to the early-dive chance at full pressure. Negative means more patient. */
  pressureResponse: number;
  memoryLength: number;
}

export const PERSONALITIES: readonly PersonalityProfile[] = [
  {
    id: 'cannon',
    name: 'The Cannon',
    shootZoneWeights: [1, 2, 3, 8, 3, 2],
    diveZoneWeights: [1, 2, 4, 6, 4, 2],
    power: { centre: 0.9, spread: 0.08 },
    curve: { centre: 0.08, spread: 0.08 },
    timing: { perfect: 0.3, good: 0.5, poor: 0.2 },
    earlyDiveTendency: 0.72,
    adaptation: 0.35,
    pressureResponse: 0.15,
    memoryLength: 3,
  },
  {
    id: 'artist',
    name: 'The Artist',
    shootZoneWeights: [3, 7, 1, 1, 3, 7],
    diveZoneWeights: [4, 6, 1, 1, 4, 6],
    power: { centre: 0.48, spread: 0.1 },
    curve: { centre: 0.82, spread: 0.12 },
    timing: { perfect: 0.55, good: 0.35, poor: 0.1 },
    earlyDiveTendency: 0.22,
    adaptation: 0.4,
    pressureResponse: -0.12,
    memoryLength: 4,
  },
  {
    id: 'ice',
    name: 'Ice Cold',
    shootZoneWeights: [1, 1, 1, 1, 1, 1],
    diveZoneWeights: [1, 1, 1, 1, 1, 1],
    power: { centre: 0.64, spread: 0.06 },
    curve: { centre: 0.4, spread: 0.15 },
    timing: { perfect: 0.7, good: 0.25, poor: 0.05 },
    earlyDiveTendency: 0.18,
    adaptation: 0.9,
    pressureResponse: 0,
    memoryLength: 5,
  },
  {
    id: 'gambler',
    name: 'The Gambler',
    shootZoneWeights: [2, 8, 0.4, 0.4, 2, 8],
    diveZoneWeights: [7, 2, 1, 1, 7, 2],
    power: { centre: 0.78, spread: 0.2 },
    curve: { centre: 0.55, spread: 0.25 },
    timing: { perfect: 0.15, good: 0.3, poor: 0.55 },
    earlyDiveTendency: 0.9,
    adaptation: 0.15,
    pressureResponse: 0.2,
    memoryLength: 2,
  },
  {
    id: 'rookie',
    name: 'The Rookie',
    shootZoneWeights: [1, 1, 8, 2, 2, 1],
    diveZoneWeights: [2, 1, 2, 1, 7, 1],
    power: { centre: 0.55, spread: 0.12 },
    curve: { centre: 0.12, spread: 0.1 },
    timing: { perfect: 0.1, good: 0.3, poor: 0.6 },
    earlyDiveTendency: 0.84,
    adaptation: 0.1,
    pressureResponse: 0.16,
    memoryLength: 2,
  },
];

export function personalityById(id: PersonalityId): PersonalityProfile {
  const found = PERSONALITIES.find((profile) => profile.id === id);
  if (!found) {
    throw new Error(`Unknown personality ${id}`);
  }
  return found;
}

export function personalityName(id: PersonalityId): string {
  return personalityById(id).name;
}

export function zoneSide(zone: DiveZone): TellSide {
  switch (zone) {
    case 'low-left':
    case 'high-left':
      return 'left';
    case 'low-centre':
    case 'high-centre':
      return 'centre';
    case 'low-right':
    case 'high-right':
      return 'right';
    default:
      return assertNever(zone);
  }
}
