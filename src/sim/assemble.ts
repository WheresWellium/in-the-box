import type { ShotActions } from '@/core';
import type { TuningConfig } from '@/data';
import { createKickResolver, createShootout, type Shootout } from '@/logic';

import { createBallFlightSystem } from './ball-flight';
import { createCpuBrain, type CpuBrain } from './cpu-brain';
import { createGoalCollisionSystem } from './goal-collision';
import { createKeeperController, type KeeperController } from './keeper-controller';
import { createShotModel, type ShotModel } from './shot-model';
import type { Simulation } from './simulation';

/** The player match: shot, keeper, flight, frame, and the kick result. */
export function assembleSlice(
  simulation: Simulation,
  tuning: TuningConfig,
  actions?: ShotActions,
): {
  shot: ShotModel;
  actions: ShotActions;
  keeper: KeeperController;
  cpu: CpuBrain;
  shootout: Shootout;
} {
  const shot = actions ? createShotModel(tuning, actions) : createShotModel(tuning);
  const keeper = createKeeperController(tuning, shot, simulation.keeperRecord());
  const cpu = createCpuBrain(
    tuning,
    {
      contactTick: () => shot.contactTick(),
      aimX: () => shot.view().aimX,
      power: () => shot.view().power,
      curve: () => shot.view().curve,
    },
    simulation.keeperRecord(),
    (zone, reaction) => {
      keeper.commit(zone, reaction);
    },
    shot.actions,
  );
  simulation.register(shot);
  simulation.register(cpu);
  simulation.register(keeper);
  simulation.register(createBallFlightSystem(tuning));
  simulation.register(createGoalCollisionSystem(tuning));
  const shootout = createShootout(
    tuning,
    {
      parkBall(): void {
        simulation.parkBall();
      },
      prepare(role, pressure): void {
        cpu.prepare(role, pressure);
        keeper.standDown();
        shot.setActive(role !== 'idle');
        shot.actions.aimX = null;
        shot.actions.aimY = null;
        shot.actions.nudgeX = 0;
        shot.actions.nudgeY = 0;
        shot.actions.powerHeld = false;
        shot.actions.curveAxis = 0;
        shot.actions.release = false;
        shot.actions.settleSkip = false;
        shot.actions.replayHold = false;
        shot.actions.coverHold = false;
      },
    },
    shot.actions,
  );
  simulation.register(createKickResolver({ current: () => shootout.decisiveKick() }));
  simulation.register(shootout);
  return { shot, actions: shot.actions, keeper, cpu, shootout };
}
