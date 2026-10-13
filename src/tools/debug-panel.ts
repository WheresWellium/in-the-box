import type { FixedStepper } from '@/core';
import {
  readTuningNumber,
  tuningSchema,
  writeTuningNumber,
  TUNING_FIELDS,
  type TuningConfig,
} from '@/data';
import type { Simulation } from '@/sim';
import GUI from 'lil-gui';

export interface DebugPanel {
  sync(): void;
  destroy(): void;
}

/**
 * Development-only tuning and time controls (TDD D.9).
 * Loaded with a dynamic import so player builds do not ship lil-gui.
 */
export function mountDebugPanel(options: {
  stepper: FixedStepper;
  simulation: Simulation;
  tuning: TuningConfig;
  setUserPaused: (paused: boolean) => void;
}): DebugPanel {
  const gui = new GUI({ title: 'Striker Rush' });
  const time = gui.addFolder('Time');
  const actions = {
    pause(): void {
      options.setUserPaused(true);
    },
    resume(): void {
      options.setUserPaused(false);
    },
    step(): void {
      options.setUserPaused(true);
      options.stepper.stepOnce(() => {
        options.simulation.step();
      });
    },
  };
  time.add(actions, 'pause');
  time.add(actions, 'resume');
  time.add(actions, 'step');

  const scales = {
    debugTimeScale: options.stepper.timeScale,
    presentationScale: options.stepper.presentationScale,
  };
  time
    .add(scales, 'debugTimeScale', 0.25, 1, 0.05)
    .name('Debug slow-mo')
    .onChange((value: number) => {
      options.stepper.setDebugTimeScale(value);
    });
  time
    .add(scales, 'presentationScale', 0.25, 1, 0.05)
    .name('Presentation scale')
    .onChange((value: number) => {
      options.stepper.presentationScale = value;
    });

  const status = {
    seed: options.simulation.seed,
    tick: options.simulation.tick,
    fingerprint: options.simulation.fingerprint(),
  };
  const state = gui.addFolder('State');
  state.add(status, 'seed').disable().listen();
  state.add(status, 'tick').disable().listen();
  state.add(status, 'fingerprint').disable().listen();

  const folders = new Map<string, GUI>();
  for (const field of TUNING_FIELDS) {
    const [group, leaf] = field.path.split('.');
    if (!group || !leaf) {
      continue;
    }
    let folder = folders.get(group);
    if (!folder) {
      folder = gui.addFolder(group);
      folders.set(group, folder);
    }
    const holder = { value: readTuningNumber(options.tuning, field.path) };
    const controller = folder.add(holder, 'value', field.min, field.max, field.step).name(leaf);
    if (field.locked) {
      controller.disable();
      continue;
    }
    controller.onChange((value: number) => {
      const previous = readTuningNumber(options.tuning, field.path);
      writeTuningNumber(options.tuning, field.path, value);
      if (!tuningSchema.safeParse(options.tuning).success) {
        writeTuningNumber(options.tuning, field.path, previous);
        holder.value = previous;
        controller.updateDisplay();
      }
    });
  }

  let frame = 0;
  return {
    sync(): void {
      status.tick = options.simulation.tick;
      frame += 1;
      if (frame % 15 === 0) {
        status.fingerprint = options.simulation.fingerprint();
      }
    },
    destroy(): void {
      gui.destroy();
    },
  };
}
