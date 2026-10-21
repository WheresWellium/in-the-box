import { describe, expect, it } from 'vitest';

import { SeededRng, SIM_HZ, type SimEvent } from '@/core';
import { createDefaultTuning } from '@/data';
import {
  assembleSlice,
  gradeForOffset,
  markerOffsetMs,
  overPowerRiseM,
  PLACE_BEAT_TICKS,
  RESULT_BEAT_TICKS,
  Simulation,
  ticksForSeconds,
  wobbleOffset,
  type ShotView,
} from '@/sim';

const tuning = createDefaultTuning();

describe('shot grades', () => {
  it('treats 120 ms as perfect and 250 ms as good, on both sides of centre', () => {
    const grade = (offset: number) =>
      gradeForOffset(offset, tuning.shot.perfectWindowMs, tuning.shot.goodWindowMs);
    expect(grade(0)).toBe('perfect');
    expect(grade(120)).toBe('perfect');
    expect(grade(-120)).toBe('perfect');
    expect(grade(121)).toBe('good');
    expect(grade(-121)).toBe('good');
    expect(grade(250)).toBe('good');
    expect(grade(-250)).toBe('good');
    expect(grade(251)).toBe('poor');
    expect(grade(-251)).toBe('poor');
  });

  it('lifts the aim only above 90% power, up to 0.6 m at full', () => {
    expect(overPowerRiseM(0.9, tuning.shot.overPowerStart, tuning.shot.overPowerRiseM)).toBe(0);
    expect(
      overPowerRiseM(0.95, tuning.shot.overPowerStart, tuning.shot.overPowerRiseM),
    ).toBeCloseTo(0.3, 5);
    expect(overPowerRiseM(1, tuning.shot.overPowerStart, tuning.shot.overPowerRiseM)).toBe(0.6);
  });

  it('turns the run-up and the shot clock into exact tick counts', () => {
    expect(ticksForSeconds(tuning.shot.runUpS)).toBe(42);
    expect(ticksForSeconds(tuning.shot.shotTimerS)).toBe(600);
  });

  it('starts the timing marker on the left edge', () => {
    expect(markerOffsetMs(0, tuning.shot.timingHalfSpanMs, tuning.shot.timingSweepPeriodMs)).toBe(
      -tuning.shot.timingHalfSpanMs,
    );
    expect(markerOffsetMs(400, tuning.shot.timingHalfSpanMs, tuning.shot.timingSweepPeriodMs)).toBe(
      0,
    );
  });
});

describe('shot model', () => {
  it('opens on the centre of the mouth with the marker at the edge', () => {
    const { shot } = kick(3);
    const view = shot.view();
    expect(view.phase).toBe('aiming');
    expect(view.aimX).toBe(0);
    expect(view.aimY).toBeCloseTo(tuning.pitch.goalHeightM / 2, 5);
    expect(view.markerOffsetMs).toBe(-tuning.shot.timingHalfSpanMs);
    expect(view.timerRemainingS).toBe(tuning.shot.shotTimerS);
  });

  it('grades a live release with the same windows as the pure clock', () => {
    for (const expected of ['perfect', 'good', 'poor'] as const) {
      const step = firstStepWithGrade(expected);
      const view = releaseOnStep(21, step, { x: 0, y: 1.2 });
      const offset = offsetAt(step);
      expect(view.input?.timingOffsetMs).toBeCloseTo(offset, 5);
      expect(view.input?.timingGrade).toBe(expected);
      expect(view.autoShot).toBe(false);
    }
  });

  it('draws the wobble once, from the seeded source, and does not clamp it back inside the mouth', () => {
    const found = findUnclampedWobble();
    expect(found.finalTarget.x).toBeGreaterThan(
      tuning.pitch.goalWidthM / 2 + tuning.shot.aimMarginM,
    );
    expect(found.wobbleApplied).toEqual(found.expected);
  });

  it('adds the full over-power rise at 100% and keeps it in the final target', () => {
    const { simulation, shot, actions } = kick(8);
    actions.aimX = 0;
    actions.aimY = 1;
    actions.powerHeld = true;
    for (let step = 0; step < 60; step += 1) {
      simulation.step();
    }
    expect(shot.view().power).toBe(1);
    actions.powerHeld = false;
    actions.release = true;
    simulation.step();
    const input = shotInput(shot.view());
    expect(input.finalTarget.y).toBeCloseTo(
      input.aimTarget.y + input.wobbleApplied.y + tuning.shot.overPowerRiseM,
      3,
    );
  });

  it('strikes 42 ticks after confirmation, and not on the confirmation tick', () => {
    const { simulation, shot, actions } = kick(9);
    const started: SimEvent[] = [];
    const contact: SimEvent[] = [];
    simulation.events.on('ShotStarted', (event) => {
      started.push(event);
    });
    simulation.events.on('BallContact', (event) => {
      contact.push(event);
    });
    actions.aimX = 0;
    actions.aimY = 1.2;
    actions.release = true;
    simulation.step();
    const lockedAim = { ...shotInput(shot.view()).aimTarget };
    expect(shot.view().confirmTick).toBe(0);
    expect(shot.view().phase).toBe('run-up');
    expect(shot.view().contactTick).toBeNull();
    expect(simulation.ballView().state).toBe('idle');
    expect(started).toEqual([{ type: 'ShotStarted', shooter: 'A', timingGrade: 'poor' }]);
    expect(contact).toEqual([]);
    actions.aimX = 3;
    actions.aimY = 2;
    actions.powerHeld = true;
    actions.curveAxis = 1;
    for (let step = 0; step < 41; step += 1) {
      simulation.step();
    }
    expect(simulation.ballView().state).toBe('idle');
    expect(shot.view().phase).toBe('run-up');
    simulation.step();
    const input = shotInput(shot.view());
    expect(input.contactTick - 0).toBe(42);
    expect(input.aimTarget).toEqual(lockedAim);
    expect(input.curve).toBe(0);
    expect(simulation.ballView().state).toBe('in-flight');
    expect(contact).toEqual([{ type: 'BallContact', contactQuality: 'poor' }]);
  });

  it('auto-shoots at 10 seconds with a poor grade, then waits out the same run-up', () => {
    const { simulation, shot } = kick(10);
    for (let step = 0; step < 599; step += 1) {
      simulation.step();
    }
    expect(shot.view().phase).toBe('aiming');
    expect(shot.view().autoShot).toBe(false);
    simulation.step();
    expect(shot.view().phase).toBe('run-up');
    expect(shot.view().autoShot).toBe(true);
    expect(shot.view().timingGrade).toBe('poor');
    expect(shot.view().confirmTick).toBe(599);
    expect(simulation.ballView().state).toBe('idle');
    for (let step = 0; step < 41; step += 1) {
      simulation.step();
    }
    expect(simulation.ballView().state).toBe('idle');
    simulation.step();
    const input = shotInput(shot.view());
    expect(input.autoShot).toBe(true);
    expect(input.timingGrade).toBe('poor');
    expect(input.contactTick - (shot.view().confirmTick ?? 0)).toBe(42);
    expect(simulation.ballView().state).toBe('in-flight');
  });

  it('keeps a perfect driven shot inside the goal and lands on the final target', () => {
    const { simulation, shot, actions } = kick(11);
    const results: SimEvent[] = [];
    simulation.events.on('KickResolved', (event) => {
      results.push(event);
    });
    actions.aimX = 1.7;
    actions.aimY = 0.7;
    actions.powerHeld = true;
    let released = false;
    for (let guard = 0; guard < 90 && !released; guard += 1) {
      const nextGrade = gradeForOffset(
        offsetAt(guard + 1),
        tuning.shot.perfectWindowMs,
        tuning.shot.goodWindowMs,
      );
      if (
        shot.view().power >= 0.45 &&
        shot.view().power < tuning.shot.overPowerStart &&
        nextGrade === 'perfect'
      ) {
        actions.powerHeld = false;
        actions.release = true;
        released = true;
      }
      simulation.step();
    }
    expect(released).toBe(true);
    const input = shotInput(shot.view());
    expect(input.timingGrade).toBe('perfect');
    expect(input.power).toBeGreaterThanOrEqual(0.45);
    expect(input.power).toBeLessThan(tuning.shot.overPowerStart);
    for (let tick = 0; tick < 400 && simulation.ballView().state !== 'dead'; tick += 1) {
      simulation.step();
    }
    const ball = simulation.ballView();
    expect(ball.state).toBe('dead');
    expect(ball.scored).toBe(true);
    expect(ball.crossed).toBe(true);
    expect(
      Math.hypot(ball.crossingX - input.finalTarget.x, ball.crossingY - input.finalTarget.y),
    ).toBeLessThan(0.05);
    expect(results[0]).toMatchObject({ type: 'KickResolved', result: { outcome: 'goal' } });
    for (let tick = 0; tick < RESULT_BEAT_TICKS - 1; tick += 1) {
      simulation.step();
      expect(shot.view().phase).toBe('struck');
    }
    simulation.step();
    expect(shot.view().phase).toBe('aiming');
    expect(shot.view().power).toBe(0);
    expect(results).toHaveLength(1);
  });

  it('lets the reticle move during the whistle and starts the clock only after it', () => {
    const { simulation, shot, actions } = kick(12);
    shot.setRitual(true);
    actions.aimX = 1.4;
    actions.aimY = 1.1;
    actions.powerHeld = true;
    actions.release = true;
    simulation.step();
    expect(shot.view().placing).toBe(true);
    expect(shot.view().phase).toBe('aiming');
    expect(shot.view().aimX).toBeCloseTo(1.4, 3);
    expect(shot.view().power).toBe(0);
    for (let step = 1; step < PLACE_BEAT_TICKS; step += 1) {
      actions.release = true;
      simulation.step();
      expect(shot.view().phase).toBe('aiming');
      expect(shot.view().power).toBe(0);
    }
    expect(shot.view().placing).toBe(false);
    const timer = ticksForSeconds(tuning.shot.shotTimerS);
    for (let step = 0; step < timer - 1; step += 1) {
      simulation.step();
      expect(shot.view().phase).toBe('aiming');
      expect(shot.view().autoShot).toBe(false);
    }
    simulation.step();
    expect(shot.view().phase).toBe('run-up');
    expect(shot.view().autoShot).toBe(true);
    expect(shot.view().confirmTick).toBe(PLACE_BEAT_TICKS + timer - 1);
  });

  it('holds a locked kick still until the hand-off ends', () => {
    const { simulation, shot, actions } = kick(3);
    actions.aimX = 1.4;
    actions.aimY = 1.1;
    actions.powerHeld = true;
    for (let tick = 0; tick < 20; tick += 1) {
      simulation.step();
    }
    actions.powerHeld = false;
    actions.coverHold = true;
    actions.release = true;
    simulation.step();
    expect(shot.view().phase).toBe('aiming');
    expect(shot.view().aimX).toBeCloseTo(1.4, 3);
    actions.aimX = -2;
    actions.release = true;
    simulation.step();
    expect(shot.view().aimX).toBeCloseTo(1.4, 3);
    expect(shot.view().phase).toBe('aiming');
    actions.coverHold = false;
    actions.release = true;
    simulation.step();
    expect(shot.view().phase).toBe('run-up');
    expect(shot.view().aimX).toBeCloseTo(1.4, 3);
  });
});

function kick(seed: number) {
  const simulation = new Simulation(seed);
  simulation.stage(tuning);
  const assembled = assembleSlice(simulation, tuning);
  simulation.sealMatch();
  return { simulation, ...assembled };
}

function offsetAt(step: number): number {
  return markerOffsetMs(
    (step * 1000) / SIM_HZ,
    tuning.shot.timingHalfSpanMs,
    tuning.shot.timingSweepPeriodMs,
  );
}

function firstStepWithGrade(grade: 'perfect' | 'good' | 'poor'): number {
  for (let step = 1; step < 120; step += 1) {
    const got = gradeForOffset(
      offsetAt(step),
      tuning.shot.perfectWindowMs,
      tuning.shot.goodWindowMs,
    );
    if (got === grade) {
      return step;
    }
  }
  throw new Error(`No ${grade} step in the first two seconds`);
}

function releaseOnStep(seed: number, step: number, aim: { x: number; y: number }): ShotView {
  const { simulation, shot, actions } = kick(seed);
  actions.aimX = aim.x;
  actions.aimY = aim.y;
  actions.powerHeld = true;
  for (let tick = 1; tick < step; tick += 1) {
    simulation.step();
  }
  actions.powerHeld = false;
  actions.release = true;
  simulation.step();
  return shot.view();
}

function shotInput(view: ShotView) {
  if (!view.input) {
    throw new Error('Expected a locked shot');
  }
  return view.input;
}

function findUnclampedWobble(): {
  finalTarget: { x: number; y: number };
  wobbleApplied: { x: number; y: number };
  expected: { x: number; y: number };
} {
  const limit = tuning.pitch.goalWidthM / 2 + tuning.shot.aimMarginM;
  for (let seed = 1; seed < 40; seed += 1) {
    const { shot, actions, simulation } = kick(seed);
    actions.aimX = 100;
    actions.aimY = 1;
    actions.release = true;
    simulation.step();
    const input = shotInput(shot.view());
    const expected = wobbleOffset(new SeededRng(seed), tuning.shot.wobblePoorM);
    if (input.wobbleApplied.x > 0.05) {
      expect(input.aimTarget.x).toBeCloseTo(limit, 5);
      return {
        finalTarget: input.finalTarget,
        wobbleApplied: input.wobbleApplied,
        expected,
      };
    }
  }
  throw new Error('No seed pushed the wobble outside the aim margin');
}
