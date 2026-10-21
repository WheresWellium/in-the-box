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
  strikeS: number;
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
  strikeS: number;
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

/**
 * A fixed ring of the last few seconds. Capture copies into slots that
 * already exist, so remembering a kick does not allocate.
 */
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
  const slots: ReplaySample[] = [];
  let count = 0;
  let head = 0;
  let playing = false;
  let cursor = 0;

  return {
    capture(bodies, ball, shot, keeper): void {
      if (playing) {
        return;
      }
      const slot = slotAt(bodies.length);
      writeSample(slot, bodies, ball, shot, keeper);
      head = (head + 1) % limit;
      if (count < limit) {
        count += 1;
      }
    },
    start(): void {
      playing = count > 0;
      cursor = 0;
    },
    playing(): boolean {
      return playing;
    },
    length(): number {
      return count;
    },
    frame(step: number): ReplaySample | null {
      if (!playing || count === 0) {
        return null;
      }
      cursor = Math.min(count - 1, cursor + Math.max(0, step));
      const oldest = (head - count + limit) % limit;
      const index = (oldest + Math.floor(cursor)) % limit;
      return slots[index] ?? null;
    },
    stop(): void {
      playing = false;
      cursor = 0;
      count = 0;
      head = 0;
    },
  };

  function slotAt(bodyCount: number): ReplaySample {
    const existing = slots[head];
    if (existing) {
      return existing;
    }
    const created = blankSample(bodyCount);
    slots[head] = created;
    return created;
  }
}

function writeSample(
  slot: ReplaySample,
  bodies: readonly BodySnapshot[],
  ball: BallView,
  shot: ReplayShot,
  keeper: ReplayKeeper,
): void {
  for (let index = 0; index < bodies.length; index += 1) {
    const from = bodies[index];
    const into = slot.bodies[index];
    if (from && into) {
      copyBody(from, into);
    }
  }
  slot.ballX = ball.x;
  slot.ballY = ball.y;
  slot.ballZ = ball.z;
  slot.state = ball.state;
  slot.curve = ball.curve;
  slot.aimX = shot.aimX;
  slot.aimY = shot.aimY;
  slot.previewX = shot.previewX;
  slot.previewY = shot.previewY;
  slot.visible = shot.visible;
  slot.committed = shot.committed;
  slot.runUp = shot.runUp;
  slot.power = shot.power;
  slot.shotCurve = shot.curve;
  slot.strikeS = shot.strikeS;
  slot.leftX = keeper.leftX;
  slot.leftY = keeper.leftY;
  slot.leftZ = keeper.leftZ;
  slot.rightX = keeper.rightX;
  slot.rightY = keeper.rightY;
  slot.rightZ = keeper.rightZ;
  slot.zone = keeper.zone;
  slot.progress = keeper.progress;
  slot.caught = keeper.caught;
  slot.tell = keeper.tell;
  slot.timing = keeper.timing;
}

function blankSample(bodyCount: number): ReplaySample {
  const bodies: BodySnapshot[] = [];
  for (let index = 0; index < bodyCount; index += 1) {
    bodies.push(emptyBody());
  }
  return {
    bodies,
    ballX: 0,
    ballY: 0,
    ballZ: 0,
    state: 'idle',
    curve: 0,
    aimX: 0,
    aimY: 0,
    previewX: 0,
    previewY: 0,
    visible: false,
    committed: false,
    runUp: 0,
    power: 0,
    shotCurve: 0,
    strikeS: 0,
    leftX: 0,
    leftY: 0,
    leftZ: 0,
    rightX: 0,
    rightY: 0,
    rightZ: 0,
    zone: null,
    progress: 0,
    caught: false,
    tell: null,
    timing: null,
  };
}
