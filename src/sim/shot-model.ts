import {
  assertNever,
  createShotActions,
  quantizeMetres,
  quantizeMicro,
  SIM_HZ,
  type BallPhase,
  type ShotActions,
  type ShotInput,
  type System,
  type TickContext,
  type TimingGrade,
} from '@/core';
import { launchSpeedForPower, type TuningConfig } from '@/data';
import { RESULT_BEAT_TICKS, SKIP_BEAT_TICKS } from '@/logic';

import {
  gradeForOffset,
  markerOffsetMs,
  overPowerRiseM,
  ticksForSeconds,
  wobbleOffset,
  wobbleRadiusM,
} from './shot-grade';
import { STUTTER_DELAY_S, stutterProgress } from './strike-styles';

export type ShotPhase = 'aiming' | 'run-up' | 'struck';

/** The whistle. Aim can move. Power, release, and the shot clock wait. */
export const PLACE_BEAT_TICKS = 90;

/** What the picture and the meters may read. No setters. */
export interface ShotView {
  readonly phase: ShotPhase;
  readonly aimX: number;
  readonly aimY: number;
  readonly previewX: number;
  readonly previewY: number;
  readonly power: number;
  readonly curve: number;
  readonly markerOffsetMs: number;
  readonly timingGrade: TimingGrade | null;
  readonly autoShot: boolean;
  readonly confirmTick: number | null;
  readonly contactTick: number | null;
  readonly timerRemainingS: number;
  readonly runUpProgress: number;
  readonly stutter: boolean;
  readonly placing: boolean;
  readonly input: ShotInput | null;
}

/** Contact is known as soon as the shot locks. The keeper reads this and nothing else. */
export interface ShotClock {
  contactTick(): number | null;
}

export interface ShotModel extends System, ShotClock {
  readonly actions: ShotActions;
  setActive(active: boolean): void;
  /** Played matches hold a whistle before the shot clock. Watch mode leaves this off. */
  setRitual(ritual: boolean): void;
  view(): ShotView;
}

/**
 * Order 2. Aim, power, curve, and timing lock on release or when the shot
 * timer ends. The ball is struck one run-up later, through the same launch
 * slot flight already consumes.
 */
export function createShotModel(
  tuning: TuningConfig,
  actions: ShotActions = createShotActions(),
): ShotModel {
  let active = true;
  let ritual = false;
  let placeTicks = 0;
  let phase: ShotPhase = 'aiming';
  let aimX = 0;
  let aimY = quantizeMetres(tuning.pitch.goalHeightM / 2);
  let power = 0;
  let curve = 0;
  let aimingTicks = 0;
  let runUpElapsed = 0;
  let resultBeat = 0;
  let stuttering = false;
  let grade: TimingGrade | null = null;
  let autoShot = false;
  let confirmTick: number | null = null;
  let contactTick: number | null = null;
  let frozenMarker: number | null = null;
  let locked: ShotInput | null = null;
  let ignoreHold = false;
  let covered = false;

  const model: ShotModel = {
    name: 'shot-model',
    order: 2,
    actions,
    setActive(value: boolean): void {
      active = value;
      if (value && phase !== 'aiming') {
        openAim();
      }
    },
    setRitual(value: boolean): void {
      ritual = value;
    },
    update(context): void {
      if (actions.replayHold) {
        actions.release = false;
        return;
      }
      const release = actions.release;
      actions.release = false;
      if (actions.coverHold) {
        covered = true;
        return;
      }
      if (covered && phase === 'aiming') {
        covered = false;
        if (release && active) {
          lock(context, shownMarker(), false);
        }
        return;
      }
      switch (phase) {
        case 'aiming':
          if (!active) {
            return;
          }
          aim(context, release);
          return;
        case 'run-up':
          windUp(context);
          return;
        case 'struck':
          holdResult(context.ball.state);
          return;
        default:
          return assertNever(phase);
      }
    },
    view(): ShotView {
      const arrival = expectedArrival();
      const timerTicks = ticksForSeconds(tuning.shot.shotTimerS);
      const remainingTicks = Math.max(0, timerTicks - aimingTicks);
      let runUpProgress = 0;
      if (phase === 'run-up') {
        runUpProgress = stutterProgress(runUpElapsed, approachTicks(), delayTicks());
      } else if (phase === 'struck') {
        runUpProgress = 1;
      }
      return {
        phase,
        aimX,
        aimY,
        previewX: arrival.x,
        previewY: arrival.y,
        power,
        curve,
        markerOffsetMs: shownMarker(),
        timingGrade: grade,
        autoShot,
        confirmTick,
        contactTick,
        timerRemainingS: remainingTicks / SIM_HZ,
        runUpProgress,
        stutter: phase === 'aiming' ? actions.stutter : stuttering,
        placing: isPlacing(),
        input: locked,
      };
    },
    contactTick(): number | null {
      if (confirmTick === null) {
        return null;
      }
      return confirmTick + approachTicks() + delayTicks();
    },
  };
  return model;

  function aim(context: TickContext, release: boolean): void {
    let shotRelease = release;
    if (ignoreHold) {
      if (!actions.powerHeld) {
        ignoreHold = false;
      }
      shotRelease = false;
    }
    applyAim(context.dt);
    if (isPlacing()) {
      placeTicks += 1;
      return;
    }
    applyCharge(context.dt);
    aimingTicks += 1;
    const offset = shownMarker();
    const timedOut = aimingTicks >= ticksForSeconds(tuning.shot.shotTimerS);
    if (shotRelease || timedOut) {
      lock(context, offset, timedOut && !shotRelease);
    }
  }

  function windUp(context: TickContext): void {
    runUpElapsed += 1;
    if (runUpElapsed >= approachTicks() + delayTicks() && locked) {
      strike(context, locked);
    }
  }

  function isPlacing(): boolean {
    return ritual && phase === 'aiming' && placeTicks < PLACE_BEAT_TICKS;
  }

  function applyAim(dt: number): void {
    if (actions.aimX !== null && actions.aimY !== null) {
      const placed = clampAim(actions.aimX, actions.aimY);
      aimX = placed.x;
      aimY = placed.y;
      return;
    }
    const placed = clampAim(
      aimX + actions.nudgeX * tuning.shot.aimSpeedMps * dt,
      aimY + actions.nudgeY * tuning.shot.aimSpeedMps * dt,
    );
    aimX = placed.x;
    aimY = placed.y;
  }

  function applyCharge(dt: number): void {
    if (actions.powerHeld && !ignoreHold) {
      power = clampUnit(power + dt / tuning.shot.powerFillS);
      const axis = clampSigned(actions.curveAxis);
      curve = clampSigned(curve + axis * tuning.shot.curveRatePerS * dt);
    }
  }

  function lock(context: TickContext, offsetMs: number, automatic: boolean): void {
    const timingGrade = automatic
      ? 'poor'
      : gradeForOffset(offsetMs, tuning.shot.perfectWindowMs, tuning.shot.goodWindowMs);
    const wobble = wobbleOffset(context.rng, wobbleRadiusM(tuning, timingGrade));
    const rise = overPowerRiseM(power, tuning.shot.overPowerStart, tuning.shot.overPowerRiseM);
    const shot: ShotInput = {
      shooter: 'A',
      aimTarget: { x: aimX, y: aimY },
      power,
      curve,
      timingOffsetMs: offsetMs,
      timingGrade,
      wobbleApplied: wobble,
      finalTarget: {
        x: quantizeMetres(aimX + wobble.x),
        y: quantizeMetres(aimY + wobble.y + rise),
      },
      launchSpeedMps: launchSpeedForPower(tuning, power),
      autoShot: automatic,
      contactTick: -1,
    };
    locked = shot;
    phase = 'run-up';
    grade = timingGrade;
    autoShot = automatic;
    confirmTick = context.tick;
    frozenMarker = offsetMs;
    stuttering = actions.stutter;
    runUpElapsed = 0;
    context.events.publish({ type: 'ShotStarted', shooter: 'A', timingGrade });
  }

  function strike(context: TickContext, shot: ShotInput): void {
    shot.contactTick = context.tick;
    contactTick = context.tick;
    phase = 'struck';
    context.ball.queueLaunch(
      {
        speedMps: shot.launchSpeedMps,
        targetX: shot.finalTarget.x,
        targetY: shot.finalTarget.y,
        curve: shot.curve,
      },
      2,
    );
    context.events.publish({ type: 'BallContact', contactQuality: shot.timingGrade });
  }

  function holdResult(ball: BallPhase): void {
    if (ball === 'idle') {
      openAim();
      return;
    }
    if (ball !== 'dead') {
      return;
    }
    resultBeat += 1;
    const hurry = actions.settleSkip && resultBeat >= SKIP_BEAT_TICKS;
    if (resultBeat >= RESULT_BEAT_TICKS || hurry) {
      openAim();
    }
  }

  function openAim(): void {
    phase = 'aiming';
    power = 0;
    curve = 0;
    aimingTicks = 0;
    placeTicks = 0;
    runUpElapsed = 0;
    resultBeat = 0;
    grade = null;
    autoShot = false;
    covered = false;
    confirmTick = null;
    contactTick = null;
    stuttering = false;
    frozenMarker = null;
    locked = null;
    ignoreHold = actions.powerHeld;
  }

  function shownMarker(): number {
    if (frozenMarker !== null) {
      return frozenMarker;
    }
    return markerOffsetMs(
      (aimingTicks * 1000) / SIM_HZ,
      tuning.shot.timingHalfSpanMs,
      tuning.shot.timingSweepPeriodMs,
    );
  }

  function expectedArrival(): { x: number; y: number } {
    const bend = curve * tuning.shot.maxCurveBendM;
    if (locked && phase !== 'aiming') {
      return {
        x: quantizeMetres(locked.finalTarget.x + bend),
        y: locked.finalTarget.y,
      };
    }
    const rise = overPowerRiseM(power, tuning.shot.overPowerStart, tuning.shot.overPowerRiseM);
    return {
      x: quantizeMetres(aimX + bend),
      y: quantizeMetres(aimY + rise),
    };
  }

  function clampAim(x: number, y: number): { x: number; y: number } {
    const half = tuning.pitch.goalWidthM / 2 + tuning.shot.aimMarginM;
    const minY = -tuning.shot.aimMarginM;
    const maxY = tuning.pitch.goalHeightM + tuning.shot.aimMarginM;
    return {
      x: quantizeMetres(clamp(x, -half, half)),
      y: quantizeMetres(clamp(y, minY, maxY)),
    };
  }

  function approachTicks(): number {
    return Math.max(1, ticksForSeconds(tuning.shot.runUpS));
  }

  function delayTicks(): number {
    return stuttering ? ticksForSeconds(STUTTER_DELAY_S) : 0;
  }
}

function clampUnit(value: number): number {
  return quantizeMicro(clamp(value, 0, 1));
}

function clampSigned(value: number): number {
  return quantizeMicro(clamp(value, -1, 1));
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}
