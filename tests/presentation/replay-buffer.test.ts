import { describe, expect, it } from 'vitest';

import { emptyBody, type BallView } from '@/core';
import {
  createReplayBuffer,
  type ReplayKeeper,
  type ReplayShot,
} from '@/presentation/replay-buffer';

const shot: ReplayShot = {
  aimX: 1,
  aimY: 1,
  previewX: 1,
  previewY: 1,
  visible: false,
  committed: false,
  runUp: 1,
  power: 0.6,
  curve: 0,
  strikeS: 0.25,
};

const keeper: ReplayKeeper = {
  leftX: 0,
  leftY: 1,
  leftZ: 0,
  rightX: 0,
  rightY: 1,
  rightZ: 0,
  zone: 'low-left',
  progress: 1,
  caught: false,
  tell: null,
  timing: 'reactive',
};

const ball: BallView = {
  state: 'in-flight',
  curve: 0,
  scored: false,
  crossed: false,
  crossingX: 0,
  crossingY: 0,
  arrivalSpeed: 0,
  x: 0,
  y: 0.2,
  z: 4,
  pathCount: 0,
  pathX: () => 0,
  pathY: () => 0,
  pathZ: () => 0,
};

describe('replay buffer', () => {
  it('plays back the strike time it captured', () => {
    const replay = createReplayBuffer(4);
    replay.capture([emptyBody()], ball, shot, keeper);
    replay.start();
    const frame = replay.frame(0);
    expect(frame?.strikeS).toBe(0.25);
    expect(frame?.zone).toBe('low-left');
  });
});
