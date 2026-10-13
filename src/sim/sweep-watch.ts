import type { BallPhase, KickOutcome, ShotActions } from '@/core';
import { personalityName, type PersonalityId } from '@/data';
import type { TuningConfig } from '@/data';

import { sampleAt } from './conversion-sweep';
import { zoneCentre } from './keeper-zones';
import type { ShotPhase } from './shot-model';

export interface SweepWatch {
  index: number;
  mode: 'arm' | 'charge' | 'live' | 'hold';
  hold: number;
  taken: number;
  goals: number;
  outcome: KickOutcome | null;
  power: number;
  curve: number;
  caption: string;
}

export function createSweepWatch(): SweepWatch {
  return {
    index: 0,
    mode: 'arm',
    hold: 0,
    taken: 0,
    goals: 0,
    outcome: null,
    power: 0,
    curve: 0,
    caption: '',
  };
}

/**
 * Plays the sweep's samples on the live pitch. One kick at a time, then a
 * short hold so the picture can be read before the next one.
 */
export function stepSweepWatch(
  watch: SweepWatch,
  tuning: TuningConfig,
  world: {
    phase: ShotPhase;
    ball: BallPhase;
    power: number;
    curve: number;
    actions: ShotActions;
    assign: (personality: PersonalityId) => void;
  },
): void {
  if (watch.mode === 'hold') {
    world.actions.powerHeld = false;
    world.actions.release = false;
    world.actions.curveAxis = 0;
    watch.hold -= 1;
    if (watch.hold <= 0) {
      watch.mode = 'arm';
    }
    return;
  }
  if (watch.mode === 'arm') {
    if (world.phase !== 'aiming' || world.ball === 'in-flight') {
      return;
    }
    const sample = sampleAt(watch.index);
    const aim = zoneCentre(sample.zone, tuning);
    watch.power = sample.power;
    watch.curve = sample.curve;
    watch.caption = `${personalityName(sample.personality)} · ${zoneLabel(sample.zone)}`;
    world.assign(sample.personality);
    world.actions.aimX = aim.x;
    world.actions.aimY = aim.y;
    world.actions.powerHeld = true;
    world.actions.release = false;
    world.actions.curveAxis = axisToward(0, sample.curve);
    watch.mode = 'charge';
    return;
  }
  if (watch.mode === 'charge') {
    const sample = sampleAt(watch.index);
    const aim = zoneCentre(sample.zone, tuning);
    world.actions.aimX = aim.x;
    world.actions.aimY = aim.y;
    world.actions.curveAxis = axisToward(world.curve, watch.curve);
    const full = watch.power >= 0.99 && world.power >= 0.99;
    if (full || world.power + 0.02 >= watch.power) {
      world.actions.powerHeld = false;
      world.actions.curveAxis = 0;
      world.actions.release = true;
      watch.mode = 'live';
    }
    return;
  }
  if (world.ball === 'dead' && world.phase === 'aiming') {
    watch.taken += 1;
    if (watch.outcome === 'goal') {
      watch.goals += 1;
    }
    watch.outcome = null;
    watch.index += 1;
    watch.hold = 75;
    watch.mode = 'hold';
  }
}

export function watchLine(watch: SweepWatch): string {
  if (watch.taken === 0) {
    return watch.caption;
  }
  const rate = Math.round((watch.goals / watch.taken) * 100);
  return `${watch.caption} · ${String(watch.goals)}/${String(watch.taken)} · ${String(rate)}%`;
}

function axisToward(current: number, target: number): number {
  if (current < target - 0.04) {
    return 1;
  }
  if (current > target + 0.04) {
    return -1;
  }
  return 0;
}

function zoneLabel(zone: string): string {
  switch (zone) {
    case 'low-left':
      return 'Low left';
    case 'high-left':
      return 'High left';
    case 'low-centre':
      return 'Low centre';
    case 'high-centre':
      return 'High centre';
    case 'low-right':
      return 'Low right';
    case 'high-right':
      return 'High right';
    default:
      return zone;
  }
}
