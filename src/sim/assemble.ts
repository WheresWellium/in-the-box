import type { ShotActions } from '@/core';
import type { TuningConfig } from '@/data';
import { createKickResolver } from '@/logic';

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
): { shot: ShotModel; actions: ShotActions; keeper: KeeperController; cpu: CpuBrain } {
  const shot = actions ? createShotModel(tuning, actions) : createShotModel(tuning);
  const keeper = createKeeperController(tuning, shot, simulation.keeperRecord());
  const cpu = createCpuBrain(
    tuning,
    {
      contactTick: () => shot.contactTick(),
      aimX: () => shot.view().aimX,
    },
    simulation.keeperRecord(),
    (zone, reaction) => {
      keeper.commit(zone, reaction);
    },
  );
  simulation.register(shot);
  simulation.register(cpu);
  simulation.register(keeper);
  simulation.register(createBallFlightSystem(tuning));
  simulation.register(createGoalCollisionSystem(tuning));
  simulation.register(createKickResolver());
  return { shot, actions: shot.actions, keeper, cpu };
}
