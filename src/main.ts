import {
  copyBody,
  emptyBody,
  FixedStepper,
  ticksForMilliseconds,
  type BallPhase,
  type BodySnapshot,
  type DiveZone,
  type FrameAdvance,
  type KickOutcome,
  type ShootoutMode,
} from '@/core';
import { createDefaultSave, createDefaultTuning, migrateToLessonSeen, strings } from '@/data';
import { dailyIsRepeat, dailyPersonality, dailySeed, dailyShare, nextDailyStreak } from '@/logic';
import {
  aimOnGoalPlane,
  bindWebglContext,
  createFlightDressing,
  createFrameMeter,
  createMatchScene,
  createRenderer,
  loadFoxCaptain,
  createReplayBuffer,
  createStingers,
  fillInterpolatedBodies,
  type Stingers,
} from '@/presentation';
import {
  BrowserLoop,
  browserKeyValueStore,
  createTelemetryLog,
  detectUnmaskedRenderer,
  pixelRatioFor,
  qualityOverrideFromSearch,
  resolveQualityTier,
  SAVE_STORAGE_KEY,
  SaveStore,
  supportsWebGL2,
} from '@/platform';
import {
  bannerCopy,
  bindCoach,
  bindDivePad,
  bindLesson,
  bindMatchInput,
  bindResult,
  bindScoreboard,
  bindShotControls,
  bindShotMeter,
  chooseMode,
  chooseOpponent,
  classifyHotSeatRelease,
  coachCopy,
  bindSettings,
  feedbackCopy,
  handoffCopy,
  hideGate,
  showGate,
} from '@/shell';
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

  const watching = new URLSearchParams(window.location.search).get('watch') === '1';
  const modesDialog = document.querySelector('#modes');
  const modeChoice: Promise<ShootoutMode> =
    !watching && modesDialog instanceof HTMLDialogElement
      ? chooseMode(modesDialog)
      : Promise.resolve('quick-cpu');

  const tuning = createDefaultTuning();
  const saveStore = new SaveStore(browserKeyValueStore(localStorage), SAVE_STORAGE_KEY, [
    migrateToLessonSeen,
  ]);
  const record = saveStore.load() ?? createDefaultSave();
  let applySettings = (): void => {};
  const settingsDialog = document.querySelector('#settings');
  const settingsScreen =
    settingsDialog instanceof HTMLDialogElement
      ? bindSettings(settingsDialog, record, (next) => {
          record.settings = next.settings;
          record.profile = next.profile;
          saveStore.save(record);
          applySettings();
        })
      : null;
  document.querySelector('#mode-settings')?.addEventListener('click', (event) => {
    event.preventDefault();
    settingsScreen?.open();
  });
  const tier = resolveQualityTier({
    url: qualityOverrideFromSearch(window.location.search),
    saved: record.settings.quality,
    unmaskedRenderer: detectUnmaskedRenderer(),
  });
  const detailed = tier === 'high';
  const renderer = createRenderer(canvas, {
    antialias: detailed,
    shadows: detailed,
    pixelRatio: pixelRatioFor(tier, window.devicePixelRatio),
  });
  await loadFoxCaptain();
  const playMode = await modeChoice;
  const today = new Date().toISOString().slice(0, 10);
  const opponentDialog = document.querySelector('#opponents');
  const chosenPersonality =
    !watching &&
    (playMode === 'quick-cpu' || playMode === 'practice') &&
    opponentDialog instanceof HTMLDialogElement
      ? await chooseOpponent(opponentDialog)
      : playMode === 'daily'
        ? dailyPersonality(today)
        : 'rookie';
  const quickSeed = new Uint32Array(1);
  crypto.getRandomValues(quickSeed);
  const matchSeed = watching ? 1 : playMode === 'daily' ? dailySeed(today) : quickSeed[0] || 1;
  const match = createMatchScene(tuning, detailed, {
    shooter: record.profile.kitPrimary,
    keeper: record.profile.kitSecondary,
  });
  const simulation = new Simulation(matchSeed);
  simulation.stage(tuning);
  const { shot, actions, keeper, cpu, shootout } = assembleSlice(simulation, tuning);
  const hotSeat = playMode === 'hot-seat';
  const repeatDaily = playMode === 'daily' && dailyIsRepeat(record.daily.lastAttemptDate, today);
  const practice = playMode === 'practice' || repeatDaily;
  if (watching) {
    shootout.setEngaged(false);
  } else {
    shot.setRitual(true);
  }
  if (practice) {
    shootout.setPractice(true);
  }
  const sweepWatch = createSweepWatch();
  if (hotSeat) {
    cpu.pinIdle(true);
  } else if (!watching) {
    cpu.assign({
      role: 'keep',
      personality: chosenPersonality,
      difficulty: 'normal',
    });
  }
  simulation.sealMatch();
  const dressing = createFlightDressing(
    match.scene,
    match.camera,
    tuning.ball.radiusM,
    tuning.shot.spotDistanceM,
  );
  let reducedMotion =
    record.settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  simulation.events.on('BallContact', (event) => {
    const milliseconds =
      event.contactQuality === 'perfect'
        ? tuning.juice.hitStopPerfectMs
        : tuning.juice.hitStopNormalMs;
    stepper.holdTicks(ticksForMilliseconds(milliseconds));
    stingers.strike(event.contactQuality === 'perfect');
    flash = reducedMotion ? 0.16 : 0.45;
    buzz(reducedMotion, event.contactQuality === 'perfect' ? [10, 16, 14] : 12);
  });
  simulation.events.on('BallHitFrame', () => {
    match.pulseFrame();
    match.pulseShake();
    stingers.frame();
  });
  simulation.events.on('KickResolved', (event) => {
    match.react(event.result.outcome);
    match.pulseShake();
    answerKick(event.result.outcome, reducedMotion, stingers, (seconds) => {
      roarLeft = seconds;
    });
    if (practice && !watching) {
      const feedback = document.querySelector('#feedback');
      if (feedback instanceof HTMLElement) {
        feedback.hidden = false;
        feedback.textContent = feedbackCopy({
          grade: shot.view().timingGrade,
          power: shot.view().power,
          curve: shot.view().curve,
          outcome: event.result.outcome,
        });
      }
    }
    telemetry.record({ name: 'kick', tick: simulation.tick }, record.consent.telemetry);
    if (watching || practice) {
      return;
    }
    const human = shootout.view().humanShoots;
    record.stats.kicks += 1;
    if (event.result.outcome === 'goal' && human) {
      record.stats.goals += 1;
    }
    if (event.result.outcome === 'save' && !human) {
      record.stats.saves += 1;
    }
    if (shot.view().timingGrade === 'perfect' && human) {
      record.stats.perfectStrikes += 1;
    }
    saveStore.save(record);
  });
  simulation.events.on('ReplayRequested', () => {
    if (!record.settings.replays) {
      shootout.finishReplay();
      return;
    }
    replay.start();
    replayLeft = tuning.juice.replayMinS;
  });
  simulation.events.on('ShootoutDecided', (event) => {
    stingers.whistle();
    let dirty = false;
    if (!watching && !practice) {
      const key = `${chosenPersonality}:normal`;
      const prior = record.records[key] ?? { bestGoals: 0, wins: 0 };
      record.records[key] = {
        bestGoals: Math.max(prior.bestGoals, event.scoreA),
        wins: prior.wins + (event.winner === 'A' ? 1 : 0),
      };
      dirty = true;
    }
    if (playMode === 'daily' && record.daily.lastAttemptDate !== today) {
      record.daily.streak = nextDailyStreak(
        record.daily.streak,
        record.daily.lastAttemptDate,
        today,
      );
      record.daily.lastAttemptDate = today;
      record.daily.history.push({ date: today, goals: event.scoreA });
      dirty = true;
    }
    if (dirty) {
      saveStore.save(record);
    }
    telemetry.record({ name: 'decided', tick: simulation.tick }, record.consent.telemetry);
  });
  const inputGate = { humanShoots: true, live: true, replaying: false };
  const stingers = createStingers();
  const telemetry = createTelemetryLog(64);
  telemetry.record({ name: 'session-start', tick: simulation.tick }, record.consent.telemetry);
  applySettings = (): void => {
    reducedMotion =
      record.settings.reducedMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stingers.setVolumes(
      record.settings.volumes.master,
      record.settings.volumes.sfx,
      record.settings.volumes.crowd,
    );
    if (record.settings.colourblind === 'off') {
      delete document.documentElement.dataset['palette'];
    } else {
      document.documentElement.dataset['palette'] = record.settings.colourblind;
    }
    document.documentElement.style.setProperty('--text-scale', String(record.settings.textScale));
    const pad = document.querySelector('#dive-pad');
    if (pad instanceof HTMLElement) {
      pad.classList.toggle('pad-left', record.settings.leftHanded);
    }
  };
  applySettings();
  const replay = createReplayBuffer();
  let replayLeft = 0;
  let roarLeft = 0;
  let whistled = false;
  let flash = 0;
  let paused = false;
  const banner = document.querySelector('#banner');
  const keeperCard = document.querySelector('#keeper-card');
  const vignette = document.querySelector('#vignette');
  const flashEl = document.querySelector('#flash');
  const pauseEl = document.querySelector('#pause');
  const scoreHost = document.querySelector('#scoreboard');
  const coachHost = document.querySelector('#coach');
  const coach = coachHost instanceof HTMLElement ? bindCoach(coachHost) : null;
  const lessonDialog = document.querySelector('#lesson');
  const helpButton = document.querySelector('#help');
  let lessonHold = false;
  let diveChosen = false;
  let handoff: 'hide' | 'keeper' | null = null;
  let handoffPad = false;
  let finishingHandoff = false;
  let syncPause = (): void => {};
  let holdForLesson = (hold: boolean): void => {
    lessonHold = hold;
  };
  const resultHost = document.querySelector('#result');
  const again = (): void => {
    replay.stop();
    replayLeft = 0;
    shootout.rematch();
    stingers.whistle();
    telemetry.record({ name: 'rematch', tick: simulation.tick }, record.consent.telemetry);
  };
  const scoreboard =
    !watching && scoreHost instanceof HTMLElement ? bindScoreboard(scoreHost) : null;
  const shareDaily =
    playMode === 'daily' && !repeatDaily
      ? (): void => {
          const line = dailyShare(shootout.view().marksA);
          const button = document.querySelector('#share-daily');
          void navigator.clipboard.writeText(line).catch(() => {
            if (button instanceof HTMLButtonElement) {
              button.textContent = line;
            }
          });
        }
      : null;
  const result =
    !watching && resultHost instanceof HTMLElement
      ? bindResult(resultHost, again, shareDaily)
      : null;
  if (hotSeat && scoreHost instanceof HTMLElement) {
    const names = scoreHost.querySelectorAll('.side-name');
    names.item(0).textContent = 'P1';
    names.item(1).textContent = 'P2';
  }
  if (watching && scoreHost instanceof HTMLElement) {
    scoreHost.hidden = true;
  }
  if (watching && helpButton instanceof HTMLElement) {
    helpButton.hidden = true;
  }
  const lesson =
    !watching &&
    lessonDialog instanceof HTMLDialogElement &&
    helpButton instanceof HTMLButtonElement
      ? bindLesson(lessonDialog, helpButton, () => {
          holdForLesson(true);
        })
      : null;
  lessonDialog?.addEventListener('close', () => {
    holdForLesson(false);
    if (!record.settings.lessonSeen) {
      record.settings.lessonSeen = true;
      saveStore.save(record);
    }
  });
  const unlockAudio = (): void => {
    stingers.unlock();
  };
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);
  const commitDive = (zone: DiveZone): void => {
    if (handoffPad && actions.coverHold) {
      diveChosen = true;
      keeper.commit(zone, 0);
      actions.coverHold = false;
      actions.release = true;
      finishingHandoff = true;
      handoff = null;
      handoffPad = false;
      return;
    }
    if (inputGate.humanShoots || !inputGate.live || inputGate.replaying) {
      return;
    }
    diveChosen = true;
    keeper.commit(zone, 0);
  };
  const handoffEl = document.querySelector('#handoff');
  const handoffTitle = document.querySelector('#handoff-title');
  const handoffText = document.querySelector('#handoff-copy');
  const handoffReady = document.querySelector('#handoff-ready');
  const handoffEarly = document.querySelector('#handoff-early');
  const handoffWait = document.querySelector('#handoff-wait');
  if (handoffReady instanceof HTMLButtonElement) {
    handoffReady.addEventListener('click', () => {
      handoff = 'keeper';
    });
  }
  if (handoffEarly instanceof HTMLButtonElement) {
    handoffEarly.addEventListener('click', () => {
      handoffPad = true;
    });
  }
  if (handoffWait instanceof HTMLButtonElement) {
    handoffWait.addEventListener('click', () => {
      actions.coverHold = false;
      actions.release = true;
      finishingHandoff = true;
      handoff = null;
      handoffPad = false;
    });
  }
  const diveHost = document.querySelector('#dive-pad');
  const divePad =
    diveHost instanceof HTMLElement
      ? bindDivePad(diveHost, (zone) => {
          stingers.unlock();
          commitDive(zone);
        })
      : null;
  const matchInput = bindMatchInput(actions, inputGate, commitDive, () => {
    replayLeft = 0;
  });
  const shotControls = !watching
    ? bindShotControls(
        canvas,
        actions,
        (localX, localY, viewWidth, viewHeight, touch) => {
          const hit = aimOnGoalPlane(match.camera, localX, localY, viewWidth, viewHeight);
          if (!hit) {
            return null;
          }
          if (!touch) {
            return hit;
          }
          return { x: hit.x, y: hit.y + tuning.shot.aimTouchOffsetM };
        },
        () => inputGate.humanShoots && inputGate.live,
      )
    : null;
  const stepper = new FixedStepper();
  const interpolated = snapshotSlots(simulation.currentBodies());
  const frames = createFrameMeter();
  let syncPanel = (): void => {};
  let setUserPaused: (paused: boolean) => void = () => {};

  if (import.meta.env.DEV && !watching) {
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
      shotControls?.poll();
      matchInput.poll();
      if (replay.playing()) {
        return;
      }
      const hotSeatRelease = classifyHotSeatRelease({
        hotSeat,
        release: actions.release,
        aiming: shot.view().phase === 'aiming',
        live: shootout.view().live,
        coverHold: actions.coverHold,
        finishing: finishingHandoff,
      });
      finishingHandoff = false;
      if (hotSeatRelease === 'open-card') {
        actions.release = false;
        actions.coverHold = true;
        handoff = 'hide';
        handoffPad = false;
      }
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
      if (!watching) {
        const picture = shot.view();
        const hands = keeper.view();
        replay.capture(
          simulation.currentBodies(),
          simulation.ballView(),
          {
            aimX: picture.aimX,
            aimY: picture.aimY,
            previewX: picture.previewX,
            previewY: picture.previewY,
            visible: picture.phase !== 'struck',
            committed: picture.phase === 'run-up',
            runUp: picture.runUpProgress,
            power: picture.power,
            curve: picture.curve,
            strikeS:
              picture.contactTick === null
                ? 0
                : Math.max(0, (simulation.tick - picture.contactTick) / 60),
          },
          {
            leftX: hands.leftX,
            leftY: hands.leftY,
            leftZ: hands.leftZ,
            rightX: hands.rightX,
            rightY: hands.rightY,
            rightZ: hands.rightZ,
            zone: hands.zone,
            progress: hands.progress,
            caught: hands.caught,
            tell: cpu.view().tell,
            timing: hands.timing,
          },
        );
      }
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
      const board = shootout.view();
      if (aim.phase === 'aiming' && !actions.coverHold) {
        diveChosen = false;
      }
      const keeperWindow =
        hotSeat && board.live && aim.phase === 'run-up' && !diveChosen && !replay.playing();
      const concealShot = hotSeat && aim.phase === 'run-up';
      const showAim = hotSeat
        ? board.live && aim.phase === 'aiming' && !actions.coverHold && !replay.playing()
        : watching || board.humanShoots;
      match.setShot({
        aimX: concealShot ? 0 : aim.aimX,
        aimY: concealShot ? tuning.pitch.goalHeightM / 2 : aim.aimY,
        previewX: concealShot ? 0 : aim.previewX,
        previewY: concealShot ? tuning.pitch.goalHeightM / 2 : aim.previewY,
        visible: aim.phase !== 'struck',
        showAim,
        committed: aim.phase === 'run-up',
        runUp: aim.runUpProgress,
        reducedMotion,
        power: aim.power,
        curve: aim.curve,
        strikeS:
          aim.contactTick === null ? 0 : Math.max(0, (simulation.tick - aim.contactTick) / 60),
        grade: aim.timingGrade,
      });
      const hands = keeper.view();
      match.setKeeper({
        leftX: hands.leftX,
        leftY: hands.leftY,
        leftZ: hands.leftZ,
        rightX: hands.rightX,
        rightY: hands.rightY,
        rightZ: hands.rightZ,
        zone: hands.zone,
        progress: hands.progress,
        caught: hands.caught,
      });
      const mind = cpu.view();
      match.setTell(mind.tell);
      if (opponent instanceof HTMLElement) {
        opponent.hidden = hotSeat || mind.role === 'idle';
        opponent.textContent = mind.name;
      }
      const humanStrikes = hotSeat ? aim.phase === 'aiming' && board.live : board.humanShoots;
      inputGate.humanShoots = !watching && humanStrikes && !actions.coverHold;
      inputGate.live = !watching && board.live;
      inputGate.replaying = replay.playing();
      const keeping = hotSeat
        ? keeperWindow || handoffPad
        : !watching && board.live && !board.humanShoots && !replay.playing();
      let prompt: string | undefined;
      if (!watching && board.live && !board.settling && board.winner === null) {
        if (repeatDaily) {
          prompt = 'Practice · today is already in';
        } else if (playMode === 'practice') {
          prompt = 'Practice';
        } else if (playMode === 'daily') {
          prompt = board.humanShoots ? 'Daily · your kick' : 'Daily · keep';
        } else if (hotSeat) {
          const striker = board.next === 'B' ? 'Player 2' : 'Player 1';
          const partner = board.next === 'B' ? 'Player 1' : 'Player 2';
          prompt = keeperWindow ? `${partner} keeps` : `${striker} shoots`;
        }
      }
      const feedback = document.querySelector('#feedback');
      if (feedback instanceof HTMLElement && aim.phase === 'aiming') {
        feedback.hidden = true;
      }
      scoreboard?.render(prompt === undefined ? board : { ...board, prompt });
      result?.render(board.winner);
      if (handoffEl instanceof HTMLElement) {
        handoffEl.hidden = handoff === null;
        if (handoff) {
          if (handoffTitle) {
            handoffTitle.textContent = handoff === 'hide' ? 'Pass the controller' : 'Keeper';
          }
          if (handoffText) {
            handoffText.textContent = handoffCopy(handoff);
          }
          if (handoffReady instanceof HTMLButtonElement) {
            handoffReady.hidden = handoff !== 'hide';
          }
          if (handoffEarly instanceof HTMLButtonElement) {
            handoffEarly.hidden = handoff !== 'keeper' || handoffPad;
          }
          if (handoffWait instanceof HTMLButtonElement) {
            handoffWait.hidden = handoff !== 'keeper' || handoffPad;
          }
        }
      }
      const coachLine = handoff
        ? handoffCopy(handoff)
        : coachCopy({
            placing: aim.placing,
            phase: aim.phase,
            power: aim.power,
            keeper: keeping,
            cover: keeperWindow,
            privateAim: hotSeat && aim.phase === 'aiming' && board.live,
            live: !watching && board.live && !replay.playing(),
            winner: board.winner !== null,
            replaying: replay.playing(),
          });
      const told =
        !handoff && record.settings.assistArrows && mind.tell
          ? `${coachLine} Tell: ${mind.tell}.`.trim()
          : coachLine;
      coach?.render(told);
      const placed = board.live && aim.phase === 'aiming';
      if (placed) {
        if (!whistled) {
          whistled = stingers.whistle();
          if (whistled) {
            stingers.place();
          }
        }
      } else {
        whistled = false;
      }
      const roaring = roarLeft > 0;
      if (roaring) {
        roarLeft = Math.max(0, roarLeft - frameSeconds);
      }
      stingers.bed(board.pressure, crowdMoment(roaring, aim.phase, simulation.ballView().state));
      match.setCrowd(roaring ? Math.min(1, roarLeft) : 0);
      stingers.heartbeat(board.pressure >= 2 && board.live && !replay.playing());
      const matchOver = !watching && board.winner !== null;
      if (keeperCard instanceof HTMLElement) {
        keeperCard.hidden = !keeping;
      }
      divePad?.render(keeping ? hands.zone : null);
      if (banner instanceof HTMLElement) {
        const line = bannerCopy(board);
        banner.hidden = line.length === 0;
        banner.textContent = line;
      }
      if (vignette instanceof HTMLElement) {
        vignette.hidden = reducedMotion || board.pressure < 2 || board.winner !== null;
      }
      match.setMood(board.suddenDeath && board.winner === null);
      if (flashEl instanceof HTMLElement) {
        flash = Math.max(0, flash - frameSeconds * 2.8);
        flashEl.style.opacity = String(flash);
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
        perfectWindowMs: record.settings.timingAssist
          ? tuning.assist.perfectWindowMs
          : tuning.shot.perfectWindowMs,
        goodWindowMs: record.settings.timingAssist
          ? tuning.assist.goodWindowMs
          : tuning.shot.goodWindowMs,
        overPowerStart: tuning.shot.overPowerStart,
        grade: aim.timingGrade,
        timerRemainingS: aim.timerRemainingS,
        stutter: aim.stutter,
        keeper: keeping || matchOver || handoff !== null,
        placing: aim.placing && !matchOver,
      });
      const ball = findBall(interpolated);
      if (ball) {
        const view = simulation.ballView();
        if (view.scored && !sawGoal) {
          match.rippleNet();
        }
        sawGoal = view.scored;
        const pathX = (index: number): number => view.pathX(index);
        const pathY = (index: number): number => view.pathY(index);
        const pathZ = (index: number): number => view.pathZ(index);
        const played = replay.playing()
          ? replay.frame((replay.length() / tuning.juice.replayMinS) * frameSeconds)
          : null;
        if (played && replayLeft > 0) {
          replayLeft -= frameSeconds;
          match.sync(played.bodies);
          match.setShot({
            aimX: played.aimX,
            aimY: played.aimY,
            previewX: played.previewX,
            previewY: played.previewY,
            visible: played.visible,
            showAim: true,
            committed: played.committed,
            runUp: played.runUp,
            reducedMotion,
            power: played.power,
            curve: played.shotCurve,
            strikeS: played.strikeS,
            grade: null,
          });
          match.setKeeper({
            leftX: played.leftX,
            leftY: played.leftY,
            leftZ: played.leftZ,
            rightX: played.rightX,
            rightY: played.rightY,
            rightZ: played.rightZ,
            zone: played.zone,
            progress: played.progress,
            caught: played.caught,
          });
          match.setTell(played.tell);
        } else if (replay.playing()) {
          replay.stop();
          shootout.finishReplay();
          replayLeft = 0;
        }
        const spot = tuning.shot.spotDistanceM;
        const progress = spot <= 0 ? 1 : (spot - view.z) / spot;
        const decisiveFlight = board.decisive && view.state === 'in-flight';
        if (reducedMotion) {
          stepper.setPlaybackScale(decisiveFlight && progress > 0.85 ? 0.7 : 1);
        } else if (decisiveFlight && progress > 0.62) {
          stepper.setPlaybackScale(tuning.juice.slowMotionScale);
        } else {
          stepper.setPlaybackScale(1);
        }
        const pictureHeld = advance.frozen && !replay.playing();
        match.present(pictureHeld ? 0 : frameSeconds);
        const phase = played
          ? played.committed
            ? 'run-up'
            : played.visible
              ? 'aiming'
              : 'struck'
          : aim.phase;
        dressing.update({
          ballX: played ? played.ballX : ball.xMm / 1000,
          ballY: played ? played.ballY : ball.yMm / 1000,
          ballZ: played ? played.ballZ : ball.zMm / 1000,
          state: played ? played.state : view.state,
          phase,
          runUp: played ? played.runUp : aim.runUpProgress,
          power: played ? played.power : aim.power,
          pressure: board.pressure,
          curve: played ? played.curve : view.curve,
          frameSeconds: pictureHeld ? 0 : frameSeconds,
          held: pictureHeld,
          reducedMotion,
          pathCount: view.pathCount,
          pathX,
          pathY,
          pathZ,
        });
        match.shake(match.camera);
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
  setUserPaused = (next) => {
    loop.setUserPaused(next || lessonHold);
  };
  syncPause = (): void => {
    loop.setUserPaused(paused || lessonHold);
  };
  holdForLesson = (hold: boolean): void => {
    lessonHold = hold;
    syncPause();
  };
  if (lesson && !record.settings.lessonSeen) {
    lesson.show();
  }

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
  const setPaused = (next: boolean): void => {
    paused = next;
    syncPause();
    if (pauseEl instanceof HTMLElement) {
      pauseEl.hidden = !paused;
    }
  };
  document.querySelector('#pause-resume')?.addEventListener('click', () => {
    setPaused(false);
  });
  document.querySelector('#pause-settings')?.addEventListener('click', () => {
    settingsScreen?.open();
  });
  document.querySelector('#pause-rematch')?.addEventListener('click', () => {
    setPaused(false);
    again();
  });
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || watching || !inputGate.live || lesson?.open) {
      return;
    }
    setPaused(!paused);
    event.preventDefault();
  });
  loop.start();
}

function answerKick(
  outcome: KickOutcome,
  reducedMotion: boolean,
  stingers: Stingers,
  roar: (seconds: number) => void,
): void {
  switch (outcome) {
    case 'goal':
      roar(1.6);
      stingers.net();
      buzz(reducedMotion, [18, 30, 24]);
      return;
    case 'save':
      roar(1.1);
      stingers.glove();
      buzz(reducedMotion, 16);
      return;
    case 'post':
      roar(0.7);
      return;
    case 'miss':
      stingers.miss();
      return;
    default: {
      const never: never = outcome;
      throw new Error(`Unknown kick outcome ${String(never)}`);
    }
  }
}

function buzz(reducedMotion: boolean, pattern: number | number[]): void {
  if (reducedMotion || typeof navigator.vibrate !== 'function') {
    return;
  }
  navigator.vibrate(pattern);
}

function crowdMoment(
  roaring: boolean,
  phase: 'aiming' | 'run-up' | 'struck',
  ball: BallPhase,
): 'wait' | 'hush' | 'flight' | 'roar' {
  if (roaring) {
    return 'roar';
  }
  if (phase === 'run-up') {
    return 'hush';
  }
  if (ball === 'in-flight') {
    return 'flight';
  }
  return 'wait';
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
