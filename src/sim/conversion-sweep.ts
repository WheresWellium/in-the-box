import {
  DIVE_ZONES,
  quantizeMetres,
  type DiveZone,
  type KickOutcome,
  type System,
  type TimingGrade,
} from '@/core';
import { launchSpeedForPower, type TuningConfig } from '@/data';
import { PERSONALITY_IDS, type PersonalityId } from '@/data/personalities';
import { createKickResolver } from '@/logic';

import { createBallFlightSystem } from './ball-flight';
import { createCpuBrain } from './cpu-brain';
import { createGoalCollisionSystem } from './goal-collision';
import { createKeeperController } from './keeper-controller';
import { zoneCentre } from './keeper-zones';
import { overPowerRiseM, ticksForSeconds, wobbleOffset, wobbleRadiusM } from './shot-grade';
import { Simulation } from './simulation';

/**
 * Headless conversion sweep (TDD B.14 S7.5).
 * One full pass visits every zone, personality, power band, curve band, and
 * timing grade. Seventeen passes is 51,000 kicks, the rough 50,000 asked for.
 * Difficulty is Normal. No renderer.
 */

export const SWEEP_POWERS = [0.5, 0.7, 0.9, 1] as const;
export const SWEEP_CURVES = [-1, -0.5, 0, 0.5, 1] as const;
/** Two perfect, two good, one poor: a matched player, not a coin-flip. */
export const SWEEP_GRADES = ['perfect', 'good', 'perfect', 'good', 'poor'] as const;

const CELLS =
  DIVE_ZONES.length *
  PERSONALITY_IDS.length *
  SWEEP_POWERS.length *
  SWEEP_CURVES.length *
  SWEEP_GRADES.length;

export const SWEEP_KICKS = CELLS * 17;

export interface KickSample {
  zone: DiveZone;
  personality: PersonalityId;
  power: number;
  curve: number;
  grade: TimingGrade;
}

export interface ZoneTally {
  kicks: number;
  goals: number;
  conversion: number;
}

export interface SweepReport {
  kicks: number;
  goals: number;
  conversion: number;
  byZone: Record<DiveZone, ZoneTally>;
  byPersonality: Record<PersonalityId, ZoneTally>;
}

export function sampleAt(index: number): KickSample {
  const zone = DIVE_ZONES[index % DIVE_ZONES.length] ?? 'low-centre';
  const personality =
    PERSONALITY_IDS[Math.floor(index / DIVE_ZONES.length) % PERSONALITY_IDS.length] ?? 'rookie';
  const power =
    SWEEP_POWERS[
      Math.floor(index / (DIVE_ZONES.length * PERSONALITY_IDS.length)) % SWEEP_POWERS.length
    ] ?? 0.7;
  const curve =
    SWEEP_CURVES[
      Math.floor(index / (DIVE_ZONES.length * PERSONALITY_IDS.length * SWEEP_POWERS.length)) %
        SWEEP_CURVES.length
    ] ?? 0;
  const grade =
    SWEEP_GRADES[
      Math.floor(
        index /
          (DIVE_ZONES.length * PERSONALITY_IDS.length * SWEEP_POWERS.length * SWEEP_CURVES.length),
      ) % SWEEP_GRADES.length
    ] ?? 'good';
  return { zone, personality, power, curve, grade };
}

export function runConversionSweep(
  tuning: TuningConfig,
  kicks = SWEEP_KICKS,
  seed = 2026,
): SweepReport {
  const byZone = emptyZones();
  const byPersonality = emptyPersonalities();
  let goals = 0;
  for (let index = 0; index < kicks; index += 1) {
    const sample = sampleAt(index);
    const outcome = runSampledKick(tuning, sample, seed + index);
    const zone = byZone[sample.zone];
    const personality = byPersonality[sample.personality];
    zone.kicks += 1;
    personality.kicks += 1;
    if (outcome === 'goal') {
      goals += 1;
      zone.goals += 1;
      personality.goals += 1;
    }
  }
  finish(byZone);
  finish(byPersonality);
  return {
    kicks,
    goals,
    conversion: kicks === 0 ? 0 : goals / kicks,
    byZone,
    byPersonality,
  };
}

export function runSampledKick(
  tuning: TuningConfig,
  sample: KickSample,
  seed: number,
): KickOutcome {
  const contact = ticksForSeconds(tuning.shot.runUpS);
  const simulation = new Simulation(seed);
  simulation.stage(tuning);
  const striker = createSweepStriker(tuning, sample, contact);
  const keeper = createKeeperController(tuning, striker, simulation.keeperRecord());
  const cpu = createCpuBrain(
    tuning,
    {
      contactTick: () => striker.contactTick(),
      aimX: () => zoneCentre(sample.zone, tuning).x,
      power: () => 0,
      curve: () => 0,
    },
    simulation.keeperRecord(),
    (zone, reaction) => {
      keeper.commit(zone, reaction);
    },
  );
  simulation.register(striker);
  simulation.register(cpu);
  simulation.register(keeper);
  simulation.register(createBallFlightSystem(tuning));
  simulation.register(createGoalCollisionSystem(tuning));
  simulation.register(createKickResolver());
  simulation.sealMatch();
  cpu.assign({ role: 'keep', personality: sample.personality, difficulty: 'normal' });
  const found: { outcome: KickOutcome | null } = { outcome: null };
  simulation.events.on('KickResolved', (event) => {
    found.outcome = event.result.outcome;
  });
  for (let tick = 0; tick < 360 && found.outcome === null; tick += 1) {
    simulation.step();
  }
  if (found.outcome === null) {
    throw new Error(`Kick ${String(seed)} did not resolve`);
  }
  return found.outcome;
}

interface SweepStriker extends System {
  contactTick(): number;
}

function createSweepStriker(
  tuning: TuningConfig,
  sample: KickSample,
  contact: number,
): SweepStriker {
  let launched = false;
  return {
    name: 'shot-model',
    order: 2,
    contactTick(): number {
      return contact;
    },
    update(context): void {
      if (launched || context.tick !== contact) {
        return;
      }
      launched = true;
      const aim = zoneCentre(sample.zone, tuning);
      const wobble = wobbleOffset(context.rng, wobbleRadiusM(tuning, sample.grade));
      const rise = overPowerRiseM(
        sample.power,
        tuning.shot.overPowerStart,
        tuning.shot.overPowerRiseM,
      );
      context.ball.queueLaunch(
        {
          speedMps: launchSpeedForPower(tuning, sample.power),
          targetX: quantizeMetres(aim.x + wobble.x),
          targetY: quantizeMetres(aim.y + wobble.y + rise),
          curve: sample.curve,
        },
        2,
      );
    },
  };
}

function emptyZones(): Record<DiveZone, ZoneTally> {
  return {
    'low-left': tally(),
    'high-left': tally(),
    'low-centre': tally(),
    'high-centre': tally(),
    'low-right': tally(),
    'high-right': tally(),
  };
}

function emptyPersonalities(): Record<PersonalityId, ZoneTally> {
  return {
    cannon: tally(),
    artist: tally(),
    ice: tally(),
    gambler: tally(),
    rookie: tally(),
  };
}

function tally(): ZoneTally {
  return { kicks: 0, goals: 0, conversion: 0 };
}

function finish(rows: Record<string, ZoneTally>): void {
  for (const row of Object.values(rows)) {
    row.conversion = row.kicks === 0 ? 0 : row.goals / row.kicks;
  }
}
