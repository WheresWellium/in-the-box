import { copyBody, emptyBody, FixedStepper, type BodySnapshot, type FrameAdvance } from '@/core';
import { createDefaultTuning, launchSpeedForPower, strings } from '@/data';
import {
  bindWebglContext,
  createFlightDressing,
  createFrameMeter,
  createMatchScene,
  createRenderer,
  fillInterpolatedBodies,
} from '@/presentation';
import {
  BrowserLoop,
  browserKeyValueStore,
  detectUnmaskedRenderer,
  pixelRatioFor,
  qualityOverrideFromSearch,
  resolveQualityTier,
  SAVE_STORAGE_KEY,
  SaveStore,
  supportsWebGL2,
} from '@/platform';
import { bindStrikeBar, hideGate, showGate, type StrikeChoice } from '@/shell';
import {
  createBallFlightSystem,
  createGoalCollisionSystem,
  createKickResolver,
  Simulation,
} from '@/sim';

import './shell/shell.css';

/**
 * Composition root. Layers do not import upward; this file wires them.
 */
async function boot(): Promise<void> {
  const canvas = document.querySelector('#pitch');
  const gate = document.querySelector('#gate');
  const readout = document.querySelector('#readout');
  if (!(canvas instanceof HTMLCanvasElement) || !(gate instanceof HTMLElement)) {
    throw new Error('The match page is missing its canvas');
  }
  if (!supportsWebGL2()) {
    showGate(gate, strings.unsupportedTitle, strings.unsupportedBody);
    return;
  }

  const tuning = createDefaultTuning();
  const save = new SaveStore(browserKeyValueStore(localStorage), SAVE_STORAGE_KEY).load();
  const tier = resolveQualityTier({
    url: qualityOverrideFromSearch(window.location.search),
    saved: save?.settings.quality ?? 'auto',
    unmaskedRenderer: detectUnmaskedRenderer(),
  });
  const detailed = tier === 'high';
  const renderer = createRenderer(canvas, {
    antialias: detailed,
    shadows: detailed,
    pixelRatio: pixelRatioFor(tier, window.devicePixelRatio),
  });
  const match = createMatchScene(tuning, detailed);
  const flight = createBallFlightSystem(tuning);
  const simulation = new Simulation(1);
  simulation.stage(tuning);
  simulation.register(flight);
  simulation.register(createGoalCollisionSystem(tuning, flight));
  simulation.register(createKickResolver(flight));
  simulation.setFingerprintSource(() => flight.fingerprintNumbers());
  simulation.seal();
  const dressing = createFlightDressing(
    match.scene,
    match.camera,
    tuning.ball.radiusM,
    tuning.shot.spotDistanceM,
  );
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const strikeHost = document.querySelector('#strike');
  let intro = !reducedMotion;
  let sawGoal = false;
  simulation.events.on('BallHitFrame', () => {
    match.pulseFrame();
  });
  const arm = (choice: StrikeChoice): void => {
    flight.arm({
      speedMps: launchSpeedForPower(tuning, choice.power),
      targetX: 0,
      targetY: tuning.pitch.goalHeightM * 0.78,
      curve: choice.curve,
    });
  };
  const strike =
    strikeHost instanceof HTMLElement
      ? bindStrikeBar(strikeHost, (choice) => {
          intro = false;
          arm(choice);
        })
      : null;
  const pathX = (index: number): number => flight.pathX(index);
  const pathY = (index: number): number => flight.pathY(index);
  const pathZ = (index: number): number => flight.pathZ(index);
  const stepper = new FixedStepper();
  const interpolated = snapshotSlots(simulation.currentBodies());
  const frames = createFrameMeter();
  let syncPanel = (): void => {};
  let setUserPaused: (paused: boolean) => void = () => {};

  if (import.meta.env.DEV) {
    // Dynamic import keeps lil-gui out of player builds (TDD D.9).
    const { mountDebugPanel } = await import('@/tools/debug-panel');
    const panel = mountDebugPanel({
      stepper,
      simulation,
      tuning,
      setUserPaused: (paused) => {
        setUserPaused(paused);
      },
    });
    syncPanel = () => {
      panel.sync();
    };
    if (readout instanceof HTMLElement) {
      readout.hidden = false;
    }
  }

  const loop = new BrowserLoop(stepper, {
    step: () => {
      if (intro && strike && simulation.tick === 36) {
        intro = false;
        arm(strike.choice());
      }
      simulation.step();
    },
    render: (advance: FrameAdvance, frameSeconds: number) => {
      fillInterpolatedBodies(
        simulation.previousBodies(),
        simulation.currentBodies(),
        advance.alpha,
        interpolated,
      );
      match.sync(interpolated);
      const ball = findBall(interpolated);
      if (ball) {
        const view = flight.view();
        if (view.scored && !sawGoal) {
          match.rippleNet();
        }
        sawGoal = view.scored;
        match.present(frameSeconds);
        dressing.update({
          ballX: ball.xMm / 1000,
          ballY: ball.yMm / 1000,
          ballZ: ball.zMm / 1000,
          state: view.state,
          curve: view.curve,
          frameSeconds,
          reducedMotion,
          pathCount: flight.pathCount(),
          pathX,
          pathY,
          pathZ,
        });
      }
      renderer.render(match.scene, match.camera);
      syncPanel();
      if (readout instanceof HTMLElement && import.meta.env.DEV) {
        const fps = frames.push(frameSeconds);
        if (simulation.tick % 6 === 0) {
          readout.textContent = `${String(simulation.tick)} ticks, ${fps.toFixed(0)} fps, ${__APP_VERSION__}`;
        }
      }
    },
  });
  setUserPaused = (paused) => {
    loop.setUserPaused(paused);
  };

  const resize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    match.resize(width, height);
  };
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    loop.setHidden(document.hidden);
  });
  bindWebglContext(canvas, {
    onLost: () => {
      loop.setSuspended(true);
      showGate(gate, strings.restoringGraphics, strings.restoringBody);
    },
    onRestored: () => {
      hideGate(gate);
      resize();
      loop.setSuspended(false);
    },
  });
  loop.start();
}

function findBall(bodies: readonly BodySnapshot[]): BodySnapshot | undefined {
  for (const body of bodies) {
    if (body.label === 'ball') {
      return body;
    }
  }
  return undefined;
}

function snapshotSlots(bodies: readonly BodySnapshot[]): BodySnapshot[] {
  return bodies.map((body) => {
    const slot = emptyBody();
    copyBody(body, slot);
    return slot;
  });
}

void boot().catch((error: unknown) => {
  const gate = document.querySelector('#gate');
  const message = error instanceof Error ? error.message : 'The match failed to start';
  if (gate instanceof HTMLElement) {
    showGate(gate, strings.unsupportedTitle, message);
  }
});
