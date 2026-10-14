import {
  copyBody,
  emptyBody,
  type BallView,
  type BodySnapshot,
  type DiveZone,
  type KeeperTiming,
} from '@/core';

export interface ReplaySample {
  bodies: BodySnapshot[];
  ballX: number;
  ballY: number;
  ballZ: number;
  state: BallView['state'];
  curve: number;
  aimX: number;
  aimY: number;
  previewX: number;
  previewY: number;
  visible: boolean;
  committed: boolean;
  runUp: number;
  power: number;
  shotCurve: number;
  leftX: number;
  leftY: number;
  leftZ: number;
  rightX: number;
  rightY: number;
  rightZ: number;
  zone: DiveZone | null;
  progress: number;
  caught: boolean;
  tell: 'left' | 'centre' | 'right' | null;
  timing: KeeperTiming | null;
}

export interface ReplayShot {
  aimX: number;
  aimY: number;
  previewX: number;
  previewY: number;
  visible: boolean;
  committed: boolean;
  runUp: number;
  power: number;
  curve: number;
}

export interface ReplayKeeper {
  leftX: number;
  leftY: number;
  leftZ: number;
  rightX: number;
  rightY: number;
  rightZ: number;
  zone: DiveZone | null;
  progress: number;
  caught: boolean;
  tell: 'left' | 'centre' | 'right' | null;
  timing: KeeperTiming | null;
}

/** The last few seconds of the live match, played back from the shoulder camera. */
export function createReplayBuffer(limit = 600): {
  capture(
    bodies: readonly BodySnapshot[],
    ball: BallView,
    shot: ReplayShot,
    keeper: ReplayKeeper,
  ): void;
  start(): void;
  playing(): boolean;
  length(): number;
  frame(step: number): ReplaySample | null;
  stop(): void;
} {
  const frames: ReplaySample[] = [];
  let playing = false;
  let cursor = 0;

  return {
    capture(bodies, ball, shot, keeper): void {
      if (playing) {
        return;
      }
      frames.push({
        bodies: bodies.map((body) => {
          const copy = emptyBody();
          copyBody(body, copy);
          return copy;
        }),
        ballX: ball.x,
        ballY: ball.y,
        ballZ: ball.z,
        state: ball.state,
        curve: ball.curve,
        aimX: shot.aimX,
        aimY: shot.aimY,
        previewX: shot.previewX,
        previewY: shot.previewY,
        visible: shot.visible,
        committed: shot.committed,
        runUp: shot.runUp,
        power: shot.power,
        shotCurve: shot.curve,
        leftX: keeper.leftX,
        leftY: keeper.leftY,
        leftZ: keeper.leftZ,
        rightX: keeper.rightX,
        rightY: keeper.rightY,
        rightZ: keeper.rightZ,
        zone: keeper.zone,
        progress: keeper.progress,
        caught: keeper.caught,
        tell: keeper.tell,
        timing: keeper.timing,
      });
      if (frames.length > limit) {
        frames.shift();
      }
    },
    start(): void {
      playing = frames.length > 0;
      cursor = 0;
    },
    playing(): boolean {
      return playing;
    },
    length(): number {
      return frames.length;
    },
    frame(step: number): ReplaySample | null {
      if (!playing || frames.length === 0) {
        return null;
      }
      cursor = Math.min(frames.length - 1, cursor + Math.max(0, step));
      return frames[Math.floor(cursor)] ?? null;
    },
    stop(): void {
      playing = false;
      cursor = 0;
      frames.length = 0;
    },
  };
}
