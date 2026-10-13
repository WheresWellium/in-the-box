import { describe, expect, it } from 'vitest';

import { detSqrt, type SimEvent, type StrikeCommand, type System } from '@/core';
import { createDefaultTuning } from '@/data';
import {
  createBallFlightSystem,
  createGoalCollisionSystem,
  createKeeperController,
  Simulation,
  zoneCentre,
} from '@/sim';
import { createKickResolver } from '@/logic';

const tuning = createDefaultTuning();

describe('keeper', () => {
  it('saves a full-power corner when the early dive is to that corner', () => {
    const corner = zoneCentre('low-right', tuning);
    const { simulation, keeper } = trial(50, {
      speedMps: tuning.shot.launchSpeedMaxMps,
      targetX: corner.x,
      targetY: corner.y,
      curve: 0,
    });
    keeper.commit('low-right');
    const result = play(simulation);
    expect(keeper.view().timing).toBe('early');
    expect(result).toMatchObject({
      type: 'KickResolved',
      result: {
        outcome: 'save',
        keeperTouched: true,
        keeperZone: 'low-right',
        keeperTiming: 'early',
      },
    });
    expect(simulation.ballView().scored).toBe(false);
    expect(simulation.ballRecord().z).toBeGreaterThan(0);
  });

  it('cannot reach a 30 m/s top corner with a reactive dive', () => {
    const { simulation, keeper } = trial(8, {
      speedMps: 30,
      targetX: 3.4,
      targetY: 2.2,
      curve: 0,
    });
    while (simulation.tick < 8) {
      simulation.step();
    }
    keeper.commit('high-right', tuning.keeper.reactionNormalS);
    const result = play(simulation);
    expect(keeper.view().timing).toBe('reactive');
    expect(keeper.view().touched).toBe(false);
    expect(result).toMatchObject({
      type: 'KickResolved',
      result: { outcome: 'goal', keeperTouched: false, keeperTiming: 'reactive' },
    });
  });

  it('parries a blast at the body and catches a soft one', () => {
    const blast = trial(4, {
      speedMps: 26,
      targetX: 0,
      targetY: tuning.keeper.chestHeightM,
      curve: 0,
    });
    const blastResult = play(blast.simulation);
    expect(blastResult).toMatchObject({ result: { outcome: 'save', keeperTouched: true } });
    expect(blast.keeper.view().caught).toBe(false);
    expect(blast.simulation.ballRecord().z).toBeGreaterThan(0);

    const soft = trial(4, {
      speedMps: 12,
      targetX: 0,
      targetY: tuning.keeper.chestHeightM,
      curve: 0,
    });
    const softResult = play(soft.simulation);
    expect(softResult).toMatchObject({ result: { outcome: 'save', keeperTouched: true } });
    expect(soft.keeper.view().caught).toBe(true);
    const rested = soft.simulation.ballRecord();
    expect(detSqrt(rested.vx * rested.vx + rested.vy * rested.vy + rested.vz * rested.vz)).toBe(0);
  });

  it('does not let a 30 m/s ball tunnel a glove that is already there', () => {
    const corner = zoneCentre('low-right', tuning);
    const { simulation, keeper } = trial(40, {
      speedMps: 30,
      targetX: corner.x,
      targetY: corner.y,
      curve: 0,
    });
    keeper.commit('low-right');
    const result = play(simulation);
    expect(result).toMatchObject({ result: { outcome: 'save', keeperTouched: true } });
    expect(simulation.ballView().scored).toBe(false);
  });

  it('ignores a second dive once the first is committed', () => {
    const simulation = new Simulation(3);
    simulation.stage(tuning);
    const keeper = createKeeperController(
      tuning,
      { contactTick: () => 40 },
      simulation.keeperRecord(),
    );
    simulation.register(keeper);
    keeper.commit('low-left');
    simulation.step();
    keeper.commit('high-right');
    simulation.step();
    expect(keeper.view().zone).toBe('low-left');
    expect(keeper.view().timing).toBe('early');
  });
});

function trial(contactTick: number, command: StrikeCommand) {
  const simulation = new Simulation(4);
  simulation.stage(tuning);
  simulation.register(launchAt(contactTick, command));
  const keeper = createKeeperController(
    tuning,
    { contactTick: () => contactTick },
    simulation.keeperRecord(),
  );
  simulation.register(keeper);
  simulation.register(createBallFlightSystem(tuning));
  simulation.register(createGoalCollisionSystem(tuning));
  simulation.register(createKickResolver());
  simulation.sealMatch();
  return { simulation, keeper };
}

function launchAt(contactTick: number, command: StrikeCommand): System {
  let sent = false;
  return {
    name: 'shot-model',
    order: 2,
    update(context): void {
      if (!sent && context.tick === contactTick) {
        context.ball.queueLaunch(command, 2);
        sent = true;
      }
    },
  };
}

function play(simulation: Simulation): SimEvent {
  const results: SimEvent[] = [];
  simulation.events.on('KickResolved', (event) => {
    results.push(event);
  });
  for (let tick = 0; tick < 400 && results.length === 0; tick += 1) {
    simulation.step();
  }
  const result = results[0];
  if (!result) {
    throw new Error('The kick never resolved');
  }
  return result;
}
