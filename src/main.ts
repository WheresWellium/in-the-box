import { copyBody, emptyBody, FixedStepper, type BodySnapshot, type FrameAdvance } from '@/core';
import { createDefaultTuning, strings } from '@/data';
import {
  aimOnGoalPlane,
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
import { bindShotControls, bindShotMeter, hideGate, showGate } from '@/shell';
import { assembleSlice, createSweepWatch, Simulation, stepSweepWatch, watchLine } from '@/sim';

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
  const simulation = new Simulation(1);
  simulation.stage(tuning);
  const watching = new URLSearchParams(window.location.search).get('watch') === '1';
  const { shot, actions, keeper, cpu } = assembleSlice(simulation, tuning);
  const sweepWatch = createSweepWatch();
  if (!watching) {
    cpu.assign({ role: 'keep', personality: 'rookie', difficulty: 'normal' });
  }
  simulation.sealMatch();
  const dressing = createFlightDressing(
    match.scene,
    match.camera,
    tuning.ball.radiusM,
    tuning.shot.spotDistanceM,
  );
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const meterHost = document.querySelector('#meters');
  const opponent = document.querySelector('#opponent');
  const tally = document.querySelector('#tally');
  if (watching && tally instanceof HTMLElement) {
    tally.hidden = false;
  }
  if (watching) {
    simulation.events.on('KickResolved', (event) => {
      sweepWatch.outcome = event.result.outcome;
    });
  }
  const meter = meterHost instanceof HTMLElement ? bindShotMeter(meterHost) : null;
  let sawGoal = false;
  simulation.events.on('BallHitFrame', () => {
    match.pulseFrame();
  });
  if (!watching) {
    bindShotControls(canvas, actions, (localX, localY, viewWidth, viewHeight, touch) => {
      const hit = aimOnGoalPlane(match.camera, localX, localY, viewWidth, viewHeight);
      if (!hit) {
        return null;
      }
      if (!touch) {
        return hit;
      }
      return { x: hit.x, y: hit.y + tuning.shot.aimTouchOffsetM };
    });
  }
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
      if (watching) {
        const ballNow = simulation.ballView();
        stepSweepWatch(sweepWatch, tuning, {
          phase: shot.view().phase,
          ball: ballNow.state,
          power: shot.view().power,
          curve: shot.view().curve,
          actions,
          assign: (personality) => {
            cpu.assign({ role: 'keep', personality, difficulty: 'normal' });
          },
        });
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
      const aim = shot.view();
      match.setShot({
        aimX: aim.aimX,
        aimY: aim.aimY,
        previewX: aim.previewX,
        previewY: aim.previewY,
        visible: aim.phase !== 'struck',
        committed: aim.phase === 'run-up',
        runUp: aim.runUpProgress,
        reducedMotion,
      });
      const hands = keeper.view();
      match.setKeeper({
        leftX: hands.leftX,
        leftY: hands.leftY,
        leftZ: hands.leftZ,
        rightX: hands.rightX,
        rightY: hands.rightY,
        rightZ: hands.rightZ,
      });
      const mind = cpu.view();
      match.setTell(mind.tell);
      if (opponent instanceof HTMLElement) {
        opponent.hidden = mind.role !== 'keep';
        opponent.textContent = mind.name;
      }
      if (watching && tally instanceof HTMLElement) {
        tally.textContent = watchLine(sweepWatch);
      }
      meter?.render({
        phase: aim.phase,
        power: aim.power,
        curve: aim.curve,
        markerOffsetMs: aim.markerOffsetMs,
        halfSpanMs: tuning.shot.timingHalfSpanMs,
        perfectWindowMs: tuning.shot.perfectWindowMs,
        goodWindowMs: tuning.shot.goodWindowMs,
        overPowerStart: tuning.shot.overPowerStart,
        grade: aim.timingGrade,
        timerRemainingS: aim.timerRemainingS,
      });
      const ball = findBall(interpolated);
      if (ball) {
        const view = simulation.ballView();
        if (view.scored && !sawGoal) {
          match.rippleNet();
        }
        sawGoal = view.scored;
        match.present(frameSeconds);
        const pathX = (index: number): number => view.pathX(index);
        const pathY = (index: number): number => view.pathY(index);
        const pathZ = (index: number): number => view.pathZ(index);
        dressing.update({
          ballX: ball.xMm / 1000,
          ballY: ball.yMm / 1000,
          ballZ: ball.zMm / 1000,
          state: view.state,
          curve: view.curve,
          frameSeconds,
          reducedMotion,
          pathCount: view.pathCount,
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
