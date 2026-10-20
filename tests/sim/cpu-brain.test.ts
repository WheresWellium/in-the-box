import { describe, expect, it } from 'vitest';

import { DIVE_ZONES, SeededRng, type Difficulty, type DiveZone } from '@/core';
import {
  createDefaultTuning,
  personalityById,
  tellReliability,
  zoneSide,
  type PersonalityId,
  type PersonalityProfile,
} from '@/data';
import { assembleSlice, planDive, planShot, Simulation } from '@/sim';

const tuning = createDefaultTuning();
const KICKS = 1000;

describe('cpu brain', () => {
  it('tells the truth within 3 points of 95, 80, 70 and 60 percent', () => {
    const rates: Record<Difficulty, number> = {
      rookie: 0.95,
      normal: 0.8,
      hard: 0.7,
      elite: 0.6,
    };
    const forced: PersonalityProfile = { ...personalityById('rookie'), earlyDiveTendency: 1 };
    for (const difficulty of ['rookie', 'normal', 'hard', 'elite'] as const) {
      const rng = new SeededRng(difficulty.length * 100 + 7);
      let truths = 0;
      for (let kick = 0; kick < KICKS; kick += 1) {
        const plan = planDive({
          profile: forced,
          rng,
          tuning,
          difficulty,
          memory: [],
          pressure: 0,
        });
        expect(plan.timing).toBe('early');
        if (plan.tell === zoneSide(plan.zone)) {
          truths += 1;
        }
      }
      const rate = truths / KICKS;
      expect(rate).toBeGreaterThan(rates[difficulty] - 0.03);
      expect(rate).toBeLessThan(rates[difficulty] + 0.03);
      expect(tellReliability(tuning, difficulty)).toBe(rates[difficulty]);
    }
  });

  it('gives the five personalities different shooting habits', () => {
    const shots = Object.fromEntries(
      (['cannon', 'artist', 'ice', 'gambler', 'rookie'] as const).map((id) => [
        id,
        sampleShots(id, 11),
      ]),
    ) as Record<PersonalityId, Map<DiveZone, number>>;
    const cannon = shots.cannon;
    const artist = shots.artist;
    const ice = shots.ice;
    const gambler = shots.gambler;
    const rookie = shots.rookie;
    expect(count(cannon, 'high-centre')).toBeGreaterThan(count(cannon, 'low-left'));
    expect(count(cannon, 'high-centre')).toBeGreaterThan(count(cannon, 'high-left'));
    expect(count(artist, 'high-left') + count(artist, 'high-right')).toBeGreaterThan(
      count(artist, 'high-centre') * 3,
    );
    expect(count(gambler, 'high-left') + count(gambler, 'high-right')).toBeGreaterThan(
      count(cannon, 'high-left') + count(cannon, 'high-right'),
    );
    expect(count(rookie, 'low-centre')).toBeGreaterThan(count(rookie, 'high-left'));
    const iceCounts = DIVE_ZONES.map((zone) => count(ice, zone));
    expect(Math.max(...iceCounts)).toBeLessThan(280);
    expect(Math.min(...iceCounts)).toBeGreaterThan(80);
  });

  it('leans toward the side the shooter has been using', () => {
    const profile: PersonalityProfile = {
      ...personalityById('ice'),
      adaptation: 1.5,
      diveZoneWeights: [1, 1, 1, 1, 1, 1],
    };
    const rng = new SeededRng(5);
    let left = 0;
    let right = 0;
    for (let kick = 0; kick < KICKS; kick += 1) {
      const plan = planDive({
        profile,
        rng,
        tuning,
        difficulty: 'normal',
        memory: ['left', 'left', 'left', 'left', 'left'],
        pressure: 0,
      });
      const side = zoneSide(plan.zone);
      if (side === 'left') {
        left += 1;
      }
      if (side === 'right') {
        right += 1;
      }
    }
    expect(left).toBeGreaterThan(right * 2);
  });

  it('commits a dive, and shows a tell before an early one', () => {
    const simulation = new Simulation(2);
    simulation.stage(tuning);
    const { shot, actions, keeper, cpu } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    cpu.assign({ role: 'keep', personality: 'gambler', difficulty: 'rookie' });
    actions.aimX = 1.4;
    actions.aimY = 1.4;
    actions.release = true;
    let sawTell = false;
    for (let tick = 0; tick < 80 && shot.view().phase !== 'struck'; tick += 1) {
      simulation.step();
      if (cpu.view().tell) {
        sawTell = true;
      }
    }
    expect(keeper.view().zone).not.toBeNull();
    expect(keeper.view().timing === 'early' || keeper.view().timing === 'reactive').toBe(true);
    if (keeper.view().timing === 'early') {
      expect(sawTell).toBe(true);
    }
    const again = new Simulation(2);
    again.stage(tuning);
    const second = assembleSlice(again, tuning);
    again.sealMatch();
    second.cpu.assign({ role: 'keep', personality: 'gambler', difficulty: 'rookie' });
    second.actions.aimX = 1.4;
    second.actions.aimY = 1.4;
    second.actions.release = true;
    for (let tick = 0; tick < 80 && second.shot.view().phase !== 'struck'; tick += 1) {
      again.step();
    }
    expect(second.keeper.view().zone).toBe(keeper.view().zone);
    expect(second.keeper.view().timing).toBe(keeper.view().timing);
  });

  it('stays idle when a hot-seat match asks it to take a turn', () => {
    const simulation = new Simulation(1);
    simulation.stage(tuning);
    const { cpu } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
    cpu.pinIdle(true);
    cpu.prepare('shoot', 3);
    expect(cpu.view().role).toBe('idle');
  });
});

function sampleShots(id: PersonalityId, seed: number): Map<DiveZone, number> {
  const rng = new SeededRng(seed);
  const counts = new Map<DiveZone, number>();
  for (const zone of DIVE_ZONES) {
    counts.set(zone, 0);
  }
  for (let kick = 0; kick < KICKS; kick += 1) {
    const plan = planShot(personalityById(id), rng);
    counts.set(plan.zone, (counts.get(plan.zone) ?? 0) + 1);
  }
  return counts;
}

function count(counts: Map<DiveZone, number>, zone: DiveZone): number {
  return counts.get(zone) ?? 0;
}
