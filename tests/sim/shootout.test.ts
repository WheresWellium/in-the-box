import { describe, expect, it } from 'vitest';

import type { ShotResult } from '@/core';
import { createDefaultTuning } from '@/data';
import { assembleSlice, RESULT_BEAT_TICKS, SKIP_BEAT_TICKS, Simulation } from '@/sim';

const tuning = createDefaultTuning();

const goal: ShotResult = {
  outcome: 'goal',
  crossingPoint: { x: 1.2, y: 0.8 },
  keeperTouched: false,
  frameTouched: 'neither',
  keeperZone: null,
  keeperTiming: null,
  tellShown: false,
  tellTruthful: false,
  decisive: false,
  spectacular: false,
};

describe('shootout match', () => {
  it('gives the next kick to the CPU after the human scores', () => {
    const simulation = new Simulation(4);
    simulation.stage(tuning);
    const { shootout, cpu } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
    simulation.events.publish({ type: 'KickResolved', result: goal });
    simulation.step();
    simulation.step();
    expect(shootout.view().scoreA).toBe(1);
    expect(shootout.view().marksA).toEqual(['goal']);
    expect(shootout.view().settling).toBe(true);
    expect(shootout.view().replaying).toBe(false);
    expect(shootout.view().live).toBe(false);
    expect(cpu.view().role).toBe('keep');
    for (let tick = 0; tick < RESULT_BEAT_TICKS - 1; tick += 1) {
      simulation.step();
    }
    expect(shootout.view().humanShoots).toBe(false);
    expect(shootout.view().settling).toBe(false);
    expect(cpu.view().role).toBe('shoot');
  });

  it('skips the rest of a result once it has been readable', () => {
    const simulation = new Simulation(4);
    simulation.stage(tuning);
    const { shootout, cpu, actions } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
    simulation.events.publish({ type: 'KickResolved', result: goal });
    simulation.step();
    simulation.step();
    for (let tick = 0; tick < SKIP_BEAT_TICKS - 2; tick += 1) {
      simulation.step();
    }
    expect(shootout.view().settling).toBe(true);
    expect(cpu.view().role).toBe('keep');
    actions.settleSkip = true;
    simulation.step();
    expect(shootout.view().settling).toBe(false);
    expect(cpu.view().role).toBe('shoot');
    expect(actions.settleSkip).toBe(false);
  });

  it('resets the ball, shot model, and score after every goal across all five turns', () => {
    const simulation = new Simulation(19);
    simulation.stage(tuning);
    const { shot, actions, keeper, cpu, shootout } = assembleSlice(simulation, tuning);
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
    simulation.sealMatch();

    for (let round = 0; round < 5; round += 1) {
      expect(shootout.view().humanShoots).toBe(true);
      expect(shootout.view().live).toBe(true);
      expect(shot.view().phase).toBe('aiming');
      expect(simulation.ballView().state).toBe('idle');
      expect(simulation.ballView().z).toBeCloseTo(tuning.shot.spotDistanceM, 3);

      actions.aimX = round % 2 === 0 ? -2.35 : 2.35;
      actions.aimY = 1.85;
      actions.powerHeld = true;
      for (let tick = 0; tick < 36; tick += 1) {
        simulation.step();
      }
      actions.powerHeld = false;
      actions.release = true;
      for (
        let tick = 0;
        tick < 300 && !shootout.view().settling && shootout.view().winner === null;
        tick += 1
      ) {
        simulation.step();
      }
      expect(shootout.view().marksA).toHaveLength(round + 1);
      if (shootout.view().winner !== null) {
        break;
      }
      while (shootout.view().settling) {
        simulation.step();
      }

      expect(shootout.view().humanShoots).toBe(false);
      expect(shootout.view().live).toBe(true);
      expect(shot.view().phase).toBe('aiming');
      expect(simulation.ballView().state).toBe('idle');
      expect(simulation.ballView().z).toBeCloseTo(tuning.shot.spotDistanceM, 3);

      keeper.commit(round % 2 === 0 ? 'low-left' : 'low-right', 0);
      for (
        let tick = 0;
        tick < 300 && !shootout.view().settling && shootout.view().winner === null;
        tick += 1
      ) {
        simulation.step();
      }
      expect(shootout.view().marksB).toHaveLength(round + 1);
      if (shootout.view().winner !== null) {
        break;
      }
      while (shootout.view().settling) {
        simulation.step();
      }
    }

    expect(shootout.view().marksA.length).toBeGreaterThanOrEqual(3);
    expect(shootout.view().scoreA + shootout.view().scoreB).toBeGreaterThan(0);
  });

  it('stops the shot clock and parks both actors once a winner is decided', () => {
    const simulation = new Simulation(4);
    simulation.stage(tuning);
    const { shot, actions, keeper, shootout, cpu } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
    const miss: ShotResult = { ...goal, outcome: 'miss' };
    for (let turn = 0; turn < 6; turn += 1) {
      const human = turn % 2 === 0;
      simulation.events.publish({ type: 'KickResolved', result: human ? miss : goal });
      simulation.step();
      simulation.step();
      if (shootout.view().winner !== null) {
        break;
      }
      actions.settleSkip = true;
      while (shootout.view().settling) {
        simulation.step();
      }
    }
    expect(shootout.view().winner).toBe('B');
    while (shootout.view().settling) {
      simulation.step();
    }
    for (let tick = 0; tick < 700; tick += 1) {
      simulation.step();
    }
    expect(shot.view().phase).toBe('aiming');
    expect(shot.view().autoShot).toBe(false);
    expect(simulation.ballView().state).toBe('idle');
    expect(keeper.view().zone).toBeNull();
    shootout.rematch();
    simulation.step();
    expect(shootout.view().winner).toBeNull();
    expect(shootout.view().live).toBe(true);
    expect(shot.view().phase).toBe('aiming');
  });

  it('lets the human keep shooting in practice without moving the score', () => {
    const simulation = new Simulation(4);
    simulation.stage(tuning);
    const { shootout } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    shootout.setPractice(true);
    simulation.events.publish({ type: 'KickResolved', result: goal });
    simulation.step();
    simulation.step();
    expect(shootout.view().scoreA).toBe(0);
    expect(shootout.view().settling).toBe(true);
    while (shootout.view().settling) {
      simulation.step();
    }
    expect(shootout.view().scoreA).toBe(0);
    expect(shootout.view().marksA).toEqual([]);
    expect(shootout.view().humanShoots).toBe(true);
    expect(shootout.view().winner).toBeNull();
    expect(simulation.ballView().state).toBe('idle');
  });

  it('holds a spectacular goal in replay until the picture skips', () => {
    const simulation = new Simulation(4);
    simulation.stage(tuning);
    const { shootout, cpu, shot, actions } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
    const requested: boolean[] = [];
    let finished = 0;
    simulation.events.on('ReplayRequested', (event) => {
      requested.push(event.decisive);
    });
    simulation.events.on('ReplayFinished', () => {
      finished += 1;
    });
    simulation.events.publish({
      type: 'KickResolved',
      result: { ...goal, spectacular: true },
    });
    simulation.step();
    simulation.step();
    expect(shootout.view().replaying).toBe(true);
    expect(shootout.view().live).toBe(false);
    expect(shootout.view().scoreA).toBe(1);
    expect(requested).toEqual([false]);
    actions.release = true;
    for (let tick = 0; tick < 40; tick += 1) {
      simulation.step();
    }
    expect(shootout.view().replaying).toBe(true);
    expect(shot.view().phase).toBe('aiming');
    expect(actions.replayHold).toBe(true);
    actions.settleSkip = true;
    simulation.step();
    expect(shootout.view().replaying).toBe(false);
    expect(shootout.view().settling).toBe(false);
    expect(shot.view().phase).toBe('aiming');
    expect(cpu.view().role).toBe('shoot');
    expect(actions.replayHold).toBe(false);
    expect(finished).toBe(1);
  });

  it('replays a spectacular practice kick without scoring it', () => {
    const simulation = new Simulation(4);
    simulation.stage(tuning);
    const { shootout, shot, actions } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    shootout.setPractice(true);
    simulation.events.publish({
      type: 'KickResolved',
      result: { ...goal, spectacular: true },
    });
    simulation.step();
    simulation.step();
    expect(shootout.view().scoreA).toBe(0);
    expect(shootout.view().replaying).toBe(true);
    actions.release = true;
    simulation.step();
    expect(shot.view().phase).toBe('aiming');
    actions.settleSkip = true;
    simulation.step();
    expect(shootout.view().scoreA).toBe(0);
    expect(shootout.view().marksA).toEqual([]);
    expect(shootout.view().replaying).toBe(false);
    expect(shootout.view().humanShoots).toBe(true);
    expect(shot.view().phase).toBe('aiming');
  });

  it('keeps the strike posed while a top-corner goal replays', () => {
    const simulation = new Simulation(19);
    simulation.stage(tuning);
    const { shot, actions, cpu, shootout } = assembleSlice(simulation, tuning);
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
    simulation.sealMatch();
    actions.aimX = 2.35;
    actions.aimY = 1.85;
    actions.powerHeld = true;
    for (let tick = 0; tick < 36; tick += 1) {
      simulation.step();
    }
    actions.powerHeld = false;
    actions.release = true;
    for (
      let tick = 0;
      tick < 400 && !shootout.view().replaying && !shootout.view().settling;
      tick += 1
    ) {
      simulation.step();
    }
    expect(shootout.view().replaying).toBe(true);
    expect(shot.view().phase).toBe('struck');
    expect(shootout.view().marksA).toEqual(['goal']);
    actions.release = true;
    simulation.step();
    expect(shot.view().phase).toBe('struck');
    actions.settleSkip = true;
    simulation.step();
    expect(shootout.view().replaying).toBe(false);
    expect(shot.view().phase).toBe('aiming');
  });

  it('replays the kick that can decide the match', () => {
    const simulation = new Simulation(4);
    simulation.stage(tuning);
    const { shootout, actions } = assembleSlice(simulation, tuning);
    simulation.sealMatch();
    let sawReplay = false;
    for (let guard = 0; guard < 12; guard += 1) {
      const decisive = shootout.view().decisive;
      simulation.events.publish({ type: 'KickResolved', result: goal });
      simulation.step();
      simulation.step();
      if (decisive) {
        expect(shootout.view().replaying).toBe(true);
        expect(actions.replayHold).toBe(true);
        sawReplay = true;
        break;
      }
      actions.settleSkip = true;
      while (shootout.view().settling) {
        simulation.step();
      }
    }
    expect(sawReplay).toBe(true);
  });
});
