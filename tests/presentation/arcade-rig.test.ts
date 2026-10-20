import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';

import { CLIP_MARKERS, createMatchPlayer, loadFoxCaptain } from '@/presentation/players';

const foxPath = fileURLToPath(new URL('../../assets/characters/fox-captain.glb', import.meta.url));

describe('arcade rig', () => {
  beforeAll(async () => {
    const file = readFileSync(foxPath);
    const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
    await loadFoxCaptain(bytes);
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
      shooter.followThrough();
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
