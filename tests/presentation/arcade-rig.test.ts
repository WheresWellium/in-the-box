import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';

import {
  CLIP_MARKERS,
  createMatchPlayer,
  loadFoxCaptain,
  strikeContactGap,
} from '@/presentation/players';

const foxPath = fileURLToPath(new URL('../../assets/characters/fox-captain.glb', import.meta.url));

describe('arcade rig', () => {
  beforeAll(async () => {
    const file = readFileSync(foxPath);
    const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
    await loadFoxCaptain(bytes);
  });

  it('shifts the keeper hips toward a tell and keeps them in the centimetre range', () => {
    const keeper = figure('field');
    keeper.update(0);
    const hips = keeper.group.getObjectByName('mixamorigHips');
    if (!hips) {
      throw new Error('Fox captain is missing its hips');
    }
    const home = hips.position.x;
    keeper.tell('left');
    keeper.update(0);
    expect(hips.position.x).toBeGreaterThan(home + 1.5);
    expect(Math.abs(hips.position.x - home)).toBeLessThan(4);
    keeper.dive('low-left', 1, false);
    keeper.update(0);
    const diving = hips.position.x;
    keeper.tell('right');
    keeper.update(0);
    expect(hips.position.x).toBeCloseTo(diving, 3);
  });

  it('meets the strike on the same pose the run-up ends on', () => {
    figure('goal');
    expect(strikeContactGap()).toBeLessThan(0.02);
  });

  it('holds the contact pose until the strike clock moves', () => {
    const player = figure('goal');
    player.stride(1);
    player.update(0);
    player.followThrough(0);
    player.update(0);
    const foot = new Vector3();
    player.footWorld(foot);
    const held = foot.clone();
    player.followThrough(0);
    player.update(1 / 60);
    player.footWorld(foot);
    expect(foot.distanceTo(held)).toBeLessThan(0.001);
    player.followThrough(0.05);
    player.update(0);
    player.footWorld(foot);
    expect(foot.distanceTo(held)).toBeGreaterThan(0.002);
  });

  it('folds a mistimed strike without leaving the plant', () => {
    const placed = figure('goal');
    const poor = figure('goal');
    placed.aim(0, 1.2, 0.8, 0, 'perfect');
    poor.aim(0, 1.2, 0.8, 0, 'poor');
    placed.stride(1);
    poor.stride(1);
    placed.followThrough(0.2);
    poor.followThrough(0.2);
    placed.update(0);
    poor.update(0);
    const placedChest = placed.group.getObjectByName('mixamorigSpine2');
    const poorChest = poor.group.getObjectByName('mixamorigSpine2');
    if (!placedChest || !poorChest) {
      throw new Error('Fox captain is missing its chest');
    }
    const gap = quaternionAngle(placedChest.quaternion, poorChest.quaternion);
    expect(gap).toBeGreaterThan(0.05);
    expect(gap).toBeLessThan(0.45);
    const foot = new Vector3();
    poor.group.updateMatrixWorld(true);
    poor.footWorld(foot);
    const hips = new Vector3().setFromMatrixPosition(poor.group.matrixWorld);
    expect(foot.z).toBeLessThan(hips.z);
  });

  it('puts the strike on the contact tick and the dive at full stretch', () => {
    expect(CLIP_MARKERS.strikeContact * 60).toBe(42);
    expect(CLIP_MARKERS.fullStretch).toBe(0.45);
    expect(CLIP_MARKERS.diveCommit).toBe(0);
    expect(CLIP_MARKERS.tellStart).toBe(0);
    expect(CLIP_MARKERS.catchAttach).toBe(0.2);
  });

  it('reaches each dive zone with the hands', () => {
    const player = figure('field');
    const hand = new Vector3();
    const zones = [
      'low-left',
      'high-left',
      'low-centre',
      'high-centre',
      'low-right',
      'high-right',
    ] as const;
    for (const zone of zones) {
      const centre = point(zone);
      const sign = centre.x === 0 ? 0 : centre.x > 0 ? 1 : -1;
      player.group.position.set(sign * 0.7, 0, 0);
      player.dive(zone, 1, false);
      player.update(0);
      const target = new Vector3(centre.x, centre.y, 0.3);
      player.handWorld('L', hand);
      const left = hand.distanceTo(target);
      player.handWorld('R', hand);
      const right = hand.distanceTo(target);
      expect(Math.min(left, right), zone).toBeLessThan(0.35);
    }
  });

  it('shifts its weight while a stutter run-up holds, then still plants', () => {
    const player = figure('goal');
    const pause = Math.floor(42 * 0.45) / 42;
    player.stride(pause);
    player.update(0);
    const hips = player.group.getObjectByName('mixamorigHips');
    if (!hips) {
      throw new Error('Fox captain is missing its hips');
    }
    const dropped = hips.position.y;
    player.stride(pause);
    player.update(0.12);
    expect(hips.position.y).toBeLessThan(dropped - 1);
    player.stride(1);
    player.update(0);
    const foot = new Vector3();
    player.group.updateMatrixWorld(true);
    player.footWorld(foot);
    const group = new Vector3().setFromMatrixPosition(player.group.matrixWorld);
    expect(foot.z).toBeLessThan(group.z);
  });

  it('opens the keeper arms while waiting on the line', () => {
    const player = figure('field');
    player.update(0);
    const arm = player.group.getObjectByName('mixamorigLeftArm');
    if (!arm) {
      throw new Error('Fox captain is missing its left arm');
    }
    const resting = arm.quaternion.w;
    player.update(0.4);
    expect(arm.quaternion.w).not.toBeCloseTo(resting, 3);
  });

  it('plants the kicking foot toward the ball at contact', () => {
    const player = figure('goal');
    player.stride(1);
    player.update(0);
    const foot = new Vector3();
    const hips = new Vector3();
    player.group.updateMatrixWorld(true);
    player.footWorld(foot);
    hips.setFromMatrixPosition(player.group.matrixWorld);
    hips.y = 1;
    expect(foot.z).toBeLessThan(hips.z);
  });

  it('keeps the rig upright and bounded across repeated dives, goals, and turn resets', () => {
    const shooter = figure('goal');
    const keeper = figure('field');
    const spot = new Vector3();
    for (let turn = 0; turn < 10; turn += 1) {
      shooter.stride(0.5);
      shooter.update(1 / 60);
      shooter.stride(1);
      shooter.update(1 / 60);
      shooter.followThrough(0.1);
      keeper.dive(turn % 2 === 0 ? 'high-left' : 'low-right', 1, false);
      keeper.update(1 / 60);
      shooter.react(turn % 2 === 0 ? 'goal' : 'miss');
      keeper.react(turn % 2 === 0 ? 'miss' : 'goal');
      for (let tick = 0; tick < 45; tick += 1) {
        shooter.update(1 / 60);
        keeper.update(1 / 60);
      }
      shooter.stride(0);
      keeper.dive(null, 0, false);
      for (let tick = 0; tick < 30; tick += 1) {
        shooter.update(1 / 60);
        keeper.update(1 / 60);
      }
      shooter.group.updateMatrixWorld(true);
      keeper.group.updateMatrixWorld(true);
      shooter.handWorld('L', spot);
      expect(Number.isFinite(spot.x)).toBe(true);
      expect(Math.hypot(spot.x, spot.y, spot.z)).toBeLessThan(4);
      keeper.handWorld('L', spot);
      expect(Number.isFinite(spot.x)).toBe(true);
      expect(Math.hypot(spot.x, spot.y, spot.z)).toBeLessThan(4);
      keeper.footWorld(spot);
      expect(Math.hypot(spot.x, spot.y, spot.z)).toBeLessThan(4);
      const shooterHead = shooter.group.getObjectByName('mixamorigHead');
      const keeperHead = keeper.group.getObjectByName('mixamorigHead');
      expect(shooterHead).toBeDefined();
      expect(keeperHead).toBeDefined();
      shooterHead?.getWorldPosition(spot);
      expect(spot.y).toBeGreaterThan(1.3);
      keeperHead?.getWorldPosition(spot);
      expect(spot.y).toBeGreaterThan(1.3);
    }
    keeper.dive('low-right', 1, false);
    keeper.update(0);
    const hips = keeper.group.getObjectByName('mixamorigHips');
    const head = keeper.group.getObjectByName('mixamorigHead');
    expect(hips).toBeDefined();
    expect(head).toBeDefined();
    keeper.group.updateMatrixWorld(true);
    hips?.getWorldPosition(spot);
    expect(spot.y).toBeGreaterThan(0.45);
    expect(spot.y).toBeLessThan(1.7);
    head?.getWorldPosition(spot);
    expect(spot.y).toBeGreaterThan(0.7);
    expect(spot.y).toBeLessThan(2.3);
  });
});

function quaternionAngle(
  from: { x: number; y: number; z: number; w: number },
  to: { x: number; y: number; z: number; w: number },
): number {
  let dot = from.x * to.x + from.y * to.y + from.z * to.z + from.w * to.w;
  if (dot < 0) {
    dot = -dot;
  }
  if (dot > 1) {
    dot = 1;
  }
  return 2 * Math.acos(dot);
}

function figure(facing: 'goal' | 'field') {
  return createMatchPlayer({
    height: 1.84,
    shirt: '#d23a2e',
    hair: '#2a1c14',
    facing,
    role: facing === 'goal' ? 'shooter' : 'keeper',
    shadows: false,
    goalWidth: 7.32,
    goalHeight: 2.44,
  });
}

function point(
  zone: 'low-left' | 'high-left' | 'low-centre' | 'high-centre' | 'low-right' | 'high-right',
) {
  const column = 7.32 / 3;
  const low = 2.44 * 0.25;
  const high = 2.44 * 0.75;
  switch (zone) {
    case 'low-left':
      return { x: -column, y: low };
    case 'high-left':
      return { x: -column, y: high };
    case 'low-centre':
      return { x: 0, y: low };
    case 'high-centre':
      return { x: 0, y: high };
    case 'low-right':
      return { x: column, y: low };
    case 'high-right':
      return { x: column, y: high };
    default: {
      const never: never = zone;
      return never;
    }
  }
}
