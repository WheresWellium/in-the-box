import {
  SIM_HZ,
  type KickOutcome,
  type PressureLevel,
  type ShotActions,
  type ShotResult,
  type Side,
  type System,
  type TickContext,
} from '@/core';
import type { TuningConfig } from '@/data';

import { applyKick, openingLine, type KickMark, type ShootoutLine } from './shootout-rules';

/**
 * How long the net, the dive, and the reaction stay up before the next taker.
 * 150 ticks is two and a half seconds. The ball's flight is already over.
 */
export const RESULT_BEAT_TICKS = 150;

/** The result can be skipped once it has been on screen for a second. */
export const SKIP_BEAT_TICKS = 60;

export interface ShootoutReset {
  parkBall(): void;
  prepare(role: 'idle' | 'keep' | 'shoot', pressure: PressureLevel): void;
}

/** What the scoreboard and the controls may read. */
export interface ShootoutView {
  scoreA: number;
  scoreB: number;
  marksA: readonly KickMark[];
  marksB: readonly KickMark[];
  suddenDeath: boolean;
  suddenRounds: number;
  next: Side | null;
  winner: Side | 'draw' | null;
  pressure: PressureLevel;
  decisive: boolean;
  /** Side A is the human. They shoot when this is true. */
  humanShoots: boolean;
  /** Accept a new shot or a new dive. */
  live: boolean;
  /** The kick is finished and the picture is still holding the result. */
  settling: boolean;
  replaying: boolean;
  call: KickOutcome | null;
}

export interface Shootout extends System {
  view(): ShootoutView;
  /** Ignore kick results. The sweep viewer uses this. */
  setEngaged(engaged: boolean): void;
  /** Endless kicks. The score does not move and the human keeps shooting. */
  setPractice(practice: boolean): void;
  rematch(): void;
  finishReplay(): void;
  /** True when the kick now in flight can end the match. Latched on ShotStarted. */
  decisiveKick(): boolean;
}

/**
 * Order 8. Best of five, early finish, sudden death (TDD B.7).
 * Side A is the human. They shoot, then the CPU shoots back.
 */
export function createShootout(
  tuning: TuningConfig,
  reset: ShootoutReset,
  actions?: ShotActions,
): Shootout {
  const kicksPerSide = tuning.rules.kicksPerSide;
  const suddenDeathCap = tuning.rules.suddenDeathCap;
  const replayTicks = Math.max(1, Math.round(tuning.juice.replayMinS * SIM_HZ));
  let engaged = true;
  let practice = false;
  let listening = false;
  let pending: ShotResult | null = null;
  let replayHold = false;
  let replayDone = false;
  let restart = false;
  let beat = 0;
  let settling = false;
  let line: ShootoutLine = openingLine(kicksPerSide);
  let call: KickOutcome | null = null;
  let kickWasDecisive = false;

  return {
    name: 'shootout-state-machine',
    order: 8,
    setEngaged(value: boolean): void {
      engaged = value;
    },
    setPractice(value: boolean): void {
      practice = value;
    },
    rematch(): void {
      line = openingLine(kicksPerSide);
      call = null;
      pending = null;
      replayHold = false;
      replayDone = false;
      kickWasDecisive = false;
      if (actions) {
        actions.replayHold = false;
      }
      beat = 0;
      settling = false;
      restart = true;
    },
    finishReplay(): void {
      replayDone = true;
    },
    decisiveKick(): boolean {
      return kickWasDecisive;
    },
    view(): ShootoutView {
      const open = line.winner === null && !replayHold && !settling;
      return {
        scoreA: line.scoreA,
        scoreB: line.scoreB,
        marksA: line.marksA,
        marksB: line.marksB,
        suddenDeath: line.suddenDeath,
        suddenRounds: line.suddenRounds,
        next: line.next,
        winner: line.winner,
        pressure: line.pressure,
        decisive: line.decisive,
        humanShoots: line.next === 'A' && open,
        live: engaged && open,
        settling,
        replaying: replayHold,
        call,
      };
    },
    update(context): void {
      if (!listening) {
        listening = true;
        context.events.on('ShotStarted', () => {
          kickWasDecisive = line.decisive;
        });
        context.events.on('KickResolved', (event) => {
          if (engaged) {
            pending = event.result;
          }
        });
      }
      if (!engaged) {
        return;
      }
      if (restart) {
        restart = false;
        beginNext();
        return;
      }
      if (replayHold) {
        beat += 1;
        let skipped = false;
        if (actions?.settleSkip === true) {
          actions.settleSkip = false;
          skipped = true;
        }
        if (!replayDone && !skipped && beat < replayTicks) {
          return;
        }
        replayHold = false;
        replayDone = false;
        beat = 0;
        settling = false;
        if (actions) {
          actions.replayHold = false;
        }
        context.events.publish({ type: 'ReplayFinished' });
        beginNext();
        return;
      }
      if (beat > 0) {
        beat += 1;
        const hurry = actions?.settleSkip === true && beat >= SKIP_BEAT_TICKS;
        if (beat >= RESULT_BEAT_TICKS || hurry) {
          if (actions) {
            actions.settleSkip = false;
          }
          beat = 0;
          settling = false;
          beginNext();
        }
        return;
      }
      if (!pending) {
        return;
      }
      const result = pending;
      pending = null;
      call = result.outcome;
      const decisive = line.decisive;
      if (practice) {
        if (result.spectacular || decisive) {
          startReplay(context, decisive);
          return;
        }
        beat = 1;
        settling = true;
        return;
      }
      const before = line;
      line = applyKick(line, result.outcome === 'goal', kicksPerSide, suddenDeathCap);
      context.events.publish({
        type: 'RoundAdvanced',
        round: line.takenA + line.takenB,
        scoreA: line.scoreA,
        scoreB: line.scoreB,
        kicksRemainingA: Math.max(0, kicksPerSide - line.takenA),
        kicksRemainingB: Math.max(0, kicksPerSide - line.takenB),
      });
      if (before.pressure !== line.pressure) {
        context.events.publish({ type: 'PressureChanged', level: line.pressure });
      }
      if (line.winner) {
        context.events.publish({
          type: 'ShootoutDecided',
          winner: line.winner,
          scoreA: line.scoreA,
          scoreB: line.scoreB,
          suddenDeath: line.suddenDeath,
        });
      }
      if (result.spectacular || decisive) {
        startReplay(context, decisive);
        return;
      }
      beat = 1;
      settling = true;
    },
  };

  function startReplay(context: TickContext, decisiveKick: boolean): void {
    replayHold = true;
    replayDone = false;
    beat = 0;
    settling = true;
    if (actions) {
      actions.replayHold = true;
    }
    context.events.publish({ type: 'ReplayRequested', decisive: decisiveKick });
  }

  function beginNext(): void {
    reset.parkBall();
    if (practice) {
      reset.prepare('keep', 0);
      return;
    }
    if (line.next === 'A') {
      reset.prepare('keep', line.pressure);
      return;
    }
    if (line.next === 'B') {
      reset.prepare('shoot', line.pressure);
      return;
    }
    reset.prepare('idle', line.pressure);
  }
}
