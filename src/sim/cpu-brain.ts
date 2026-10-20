import {
  assertNever,
  DIVE_ZONES,
  type Difficulty,
  type DiveZone,
  type KeeperRecord,
  type PressureLevel,
  type SeededRng,
  type ShotActions,
  type System,
  type TickContext,
  type TimingGrade,
} from '@/core';
import {
  keeperReactionSeconds,
  personalityById,
  tellReliability,
  zoneSide,
  type PersonalityId,
  type PersonalityProfile,
  type TellSide,
  type TuningConfig,
} from '@/data';

import { zoneCentre } from './keeper-zones';
import { ticksForSeconds } from './shot-grade';

export type CpuRole = 'idle' | 'keep' | 'shoot';

export interface CpuAssignment {
  role: CpuRole;
  personality: PersonalityId;
  difficulty: Difficulty;
  pressure?: PressureLevel;
}

export interface DivePlan {
  zone: DiveZone;
  timing: 'early' | 'reactive';
  tell: TellSide;
  tellTruthful: boolean;
}

export interface ShotPlan {
  zone: DiveZone;
  power: number;
  curve: number;
  grade: TimingGrade;
}

export interface CpuView {
  readonly role: CpuRole;
  readonly name: string;
  readonly tell: TellSide | null;
  readonly timing: 'early' | 'reactive' | null;
  readonly zone: DiveZone | null;
}

export interface CpuBrain extends System {
  assign(assignment: CpuAssignment): void;
  /** Next kick. Keeps the personality and the memory of earlier aims. */
  prepare(role: CpuRole, pressure: PressureLevel): void;
  /** Hot-seat. The brain stays idle even when the shootout asks it to play. */
  pinIdle(pinned: boolean): void;
  view(): CpuView;
}

interface PitchView {
  contactTick(): number | null;
  aimX(): number;
  power(): number;
  curve(): number;
}

interface DiveCommit {
  (zone: DiveZone, reactionS: number): void;
}

/**
 * Order 3. One brain, five profiles (TDD B.6).
 * It commits the keeper. It does not touch the ball.
 */
export function createCpuBrain(
  tuning: TuningConfig,
  pitch: PitchView,
  record: KeeperRecord,
  commit: DiveCommit,
  actions?: ShotActions,
): CpuBrain {
  let role: CpuRole = 'idle';
  let personality: PersonalityId = 'rookie';
  let difficulty: Difficulty = 'normal';
  let pressure: PressureLevel = 0;
  let decided = false;
  let wasLocked = false;
  let plan: DivePlan | null = null;
  let tellNow: TellSide | null = null;
  let aimAtLock = 0;
  let shotPlan: ShotPlan | null = null;
  let shotLive = false;
  let pinnedIdle = false;
  const memory: TellSide[] = [];

  function driveShot(context: TickContext): void {
    if (!actions) {
      return;
    }
    if (pitch.contactTick() !== null) {
      shotLive = true;
      actions.powerHeld = false;
      actions.release = false;
      actions.curveAxis = 0;
      return;
    }
    if (shotLive || shotPlan === null) {
      shotPlan = planShot(personalityById(personality), context.rng);
      shotLive = false;
    }
    const planned = shotPlan;
    const centre = zoneCentre(planned.zone, tuning);
    actions.aimX = centre.x;
    actions.aimY = centre.y;
    const powerReady =
      planned.power >= 0.99 ? pitch.power() >= 0.99 : pitch.power() + 0.02 >= planned.power;
    if (powerReady) {
      actions.powerHeld = false;
      actions.curveAxis = 0;
      actions.release = true;
      return;
    }
    actions.powerHeld = true;
    actions.release = false;
    if (pitch.curve() < planned.curve - 0.04) {
      actions.curveAxis = 1;
      return;
    }
    if (pitch.curve() > planned.curve + 0.04) {
      actions.curveAxis = -1;
      return;
    }
    actions.curveAxis = 0;
  }

  return {
    name: 'cpu-brain',
    order: 3,
    assign(assignment: CpuAssignment): void {
      role = assignment.role;
      personality = assignment.personality;
      difficulty = assignment.difficulty;
      pressure = assignment.pressure ?? 0;
      decided = false;
      wasLocked = false;
      plan = null;
      tellNow = null;
      shotPlan = null;
      shotLive = false;
      memory.length = 0;
    },
    prepare(nextRole, nextPressure): void {
      role = pinnedIdle ? 'idle' : nextRole;
      pressure = nextPressure;
      decided = false;
      wasLocked = false;
      plan = null;
      tellNow = null;
      shotPlan = null;
      shotLive = false;
    },
    pinIdle(pinned: boolean): void {
      pinnedIdle = pinned;
      if (pinned) {
        role = 'idle';
        plan = null;
        tellNow = null;
        shotPlan = null;
        shotLive = false;
      }
    },
    update(context): void {
      if (role === 'shoot') {
        driveShot(context);
        return;
      }
      if (role !== 'keep') {
        return;
      }
      const contact = pitch.contactTick();
      if (contact === null) {
        if (wasLocked) {
          remember(memory, sideFromAim(aimAtLock), personalityById(personality).memoryLength);
          wasLocked = false;
          decided = false;
          plan = null;
          tellNow = null;
        }
        return;
      }
      wasLocked = true;
      if (!decided) {
        aimAtLock = pitch.aimX();
        plan = planDive({
          profile: personalityById(personality),
          rng: context.rng,
          tuning,
          difficulty,
          memory,
          pressure,
        });
        decided = true;
        record.tellShown = plan.timing === 'early';
        record.tellTruthful = plan.timing === 'early' && plan.tellTruthful;
      }
      if (!plan) {
        return;
      }
      if (plan.timing === 'early') {
        const lead = ticksForSeconds(tuning.tells.leadS);
        const length = ticksForSeconds(tuning.tells.durationS);
        const tellStart = contact - lead;
        const tellEnd = tellStart + length;
        tellNow = context.tick >= tellStart && context.tick < tellEnd ? plan.tell : null;
        const commitAt = contact - ticksForSeconds(tuning.keeper.earlyDiveThresholdS) - 1;
        if (context.tick >= commitAt) {
          commit(plan.zone, 0);
          tellNow = null;
        }
        return;
      }
      tellNow = null;
      if (context.tick >= contact) {
        commit(plan.zone, keeperReactionSeconds(tuning, difficulty));
      }
    },
    view(): CpuView {
      const profile = personalityById(personality);
      return {
        role,
        name: profile.name,
        tell: tellNow,
        timing: plan?.timing ?? null,
        zone: plan?.zone ?? null,
      };
    },
  };
}

export function planDive(input: {
  profile: PersonalityProfile;
  rng: SeededRng;
  tuning: TuningConfig;
  difficulty: Difficulty;
  memory: readonly TellSide[];
  pressure: PressureLevel;
}): DivePlan {
  const weights = input.profile.diveZoneWeights.map((weight) => weight);
  for (const side of input.memory) {
    addSide(weights, side, input.profile.adaptation);
  }
  for (let index = 0; index < weights.length; index += 1) {
    const weight = weights[index] ?? 0;
    weights[index] = weight * (0.75 + input.rng.nextUnit() * 0.5);
  }
  const zone = DIVE_ZONES[pickWeighted(input.rng, weights)] ?? 'low-centre';
  const earlyChance = clamp01(
    input.profile.earlyDiveTendency + input.profile.pressureResponse * (input.pressure / 3),
  );
  const early = input.rng.nextUnit() < earlyChance;
  const truthful = input.rng.nextUnit() < tellReliability(input.tuning, input.difficulty);
  const side = zoneSide(zone);
  const tell = truthful ? side : lieSide(side, input.rng);
  return {
    zone,
    timing: early ? 'early' : 'reactive',
    tell,
    tellTruthful: truthful,
  };
}

export function planShot(profile: PersonalityProfile, rng: SeededRng): ShotPlan {
  const weights = profile.shootZoneWeights.map((weight) => weight);
  for (let index = 0; index < weights.length; index += 1) {
    const weight = weights[index] ?? 0;
    weights[index] = weight * (0.75 + rng.nextUnit() * 0.5);
  }
  const zone = DIVE_ZONES[pickWeighted(rng, weights)] ?? 'low-centre';
  const power = clamp01(profile.power.centre + signed(rng) * profile.power.spread);
  const side = zoneSide(zone);
  const magnitude = clamp01(profile.curve.centre + signed(rng) * profile.curve.spread);
  const curve = curveFor(side, magnitude, profile.curve.spread, rng);
  return { zone, power, curve, grade: pickGrade(profile, rng) };
}

function remember(memory: TellSide[], side: TellSide, limit: number): void {
  memory.push(side);
  while (memory.length > limit) {
    memory.shift();
  }
}

function sideFromAim(aimX: number): TellSide {
  if (aimX < -0.5) {
    return 'left';
  }
  if (aimX > 0.5) {
    return 'right';
  }
  return 'centre';
}

function addSide(weights: number[], side: TellSide, amount: number): void {
  switch (side) {
    case 'left':
      weights[0] = (weights[0] ?? 0) + amount;
      weights[1] = (weights[1] ?? 0) + amount;
      return;
    case 'centre':
      weights[2] = (weights[2] ?? 0) + amount;
      weights[3] = (weights[3] ?? 0) + amount;
      return;
    case 'right':
      weights[4] = (weights[4] ?? 0) + amount;
      weights[5] = (weights[5] ?? 0) + amount;
      return;
    default:
      assertNever(side);
  }
}

function lieSide(side: TellSide, rng: SeededRng): TellSide {
  const coin = rng.nextUnit() < 0.5;
  switch (side) {
    case 'left':
      return coin ? 'right' : 'centre';
    case 'right':
      return coin ? 'left' : 'centre';
    case 'centre':
      return coin ? 'left' : 'right';
    default:
      return assertNever(side);
  }
}

function curveFor(side: TellSide, magnitude: number, spread: number, rng: SeededRng): number {
  switch (side) {
    case 'left':
      return -magnitude;
    case 'right':
      return magnitude;
    case 'centre':
      return signed(rng) * spread;
    default:
      return assertNever(side);
  }
}

function pickGrade(profile: PersonalityProfile, rng: SeededRng): TimingGrade {
  const roll = rng.nextUnit();
  if (roll < profile.timing.perfect) {
    return 'perfect';
  }
  if (roll < profile.timing.perfect + profile.timing.good) {
    return 'good';
  }
  return 'poor';
}

function pickWeighted(rng: SeededRng, weights: readonly number[]): number {
  let total = 0;
  for (const weight of weights) {
    total += weight;
  }
  if (total <= 0) {
    return 0;
  }
  let mark = rng.nextUnit() * total;
  for (let index = 0; index < weights.length; index += 1) {
    mark -= weights[index] ?? 0;
    if (mark < 0) {
      return index;
    }
  }
  return weights.length - 1;
}

function signed(rng: SeededRng): number {
  return rng.nextUnit() * 2 - 1;
}

function clamp01(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}
