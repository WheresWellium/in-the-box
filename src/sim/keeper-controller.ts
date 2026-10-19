import {
  detCos,
  detSin,
  detSqrt,
  quantizeMetres,
  SIM_DT_SECONDS,
  type DiveZone,
  type KeeperRecord,
  type KeeperTiming,
  type System,
} from '@/core';
import type { TuningConfig } from '@/data';

import type { ShotClock } from './shot-model';
import { ticksForSeconds } from './shot-grade';
import { zoneCentre } from './keeper-zones';

export interface KeeperView {
  readonly zone: DiveZone | null;
  readonly timing: KeeperTiming | null;
  readonly progress: number;
  readonly touched: boolean;
  readonly caught: boolean;
  readonly leftX: number;
  readonly leftY: number;
  readonly leftZ: number;
  readonly rightX: number;
  readonly rightY: number;
  readonly rightZ: number;
}

export interface KeeperController extends System {
  /**
   * Commit a dive. A second call does nothing: a committed dive cannot change direction.
   * `reactionS` waits after contact on a reactive dive. A human passes 0.
   */
  commit(zone: DiveZone, reactionS?: number): void;
  /** Clear any committed dive and return to the centre ready stance. */
  standDown(): void;
  view(): KeeperView;
}

interface PendingDive {
  zone: DiveZone;
  reactionS: number;
}

interface Hand {
  x: number;
  y: number;
  z: number;
}

/**
 * Order 4. Zones, reach, and early versus reactive timing (TDD B.5).
 * Gloves are written onto the keeper record. Order 6 sweeps them.
 */
export function createKeeperController(
  tuning: TuningConfig,
  clock: ShotClock,
  record: KeeperRecord,
): KeeperController {
  let pending: PendingDive | null = null;
  let committed = false;
  let commitTick: number | null = null;
  let diveStart: number | null = null;
  let reactionS = 0;
  let sawShot = false;
  let lastStore: Parameters<System['update']>[0]['store'] | null = null;
  let hands: { left: Hand; right: Hand } = homeHands(tuning);
  parkBody(record, tuning, hands);

  return {
    name: 'keeper-controller',
    order: 4,
    commit(zone: DiveZone, reaction = 0): void {
      if (committed || pending) {
        return;
      }
      pending = { zone, reactionS: reaction };
    },
    standDown(): void {
      pending = null;
      committed = false;
      commitTick = null;
      diveStart = null;
      reactionS = 0;
      sawShot = false;
      record.clearDive();
      hands = homeHands(tuning);
      writeSegment(record, hands, hands);
      if (lastStore) {
        writeHips(lastStore.transform(lastStore.idOf('keeper')), tuning, null, 0);
      }
    },
    update(context): void {
      lastStore = context.store;
      const contact = clock.contactTick();
      if (contact !== null) {
        sawShot = true;
      }
      if (sawShot && contact === null && context.ball.state !== 'in-flight') {
        committed = false;
        commitTick = null;
        diveStart = null;
        reactionS = 0;
        sawShot = false;
        record.clearDive();
        hands = homeHands(tuning);
      }
      if (pending && !committed) {
        committed = true;
        commitTick = context.tick;
        record.zone = pending.zone;
        reactionS = pending.reactionS;
        pending = null;
      }
      if (committed && record.timing === null && contact !== null && commitTick !== null) {
        const leadS = (contact - commitTick) * SIM_DT_SECONDS;
        const timing: KeeperTiming =
          leadS > tuning.keeper.earlyDiveThresholdS ? 'early' : 'reactive';
        record.timing = timing;
        const waited = timing === 'early' ? commitTick : contact + ticksForSeconds(reactionS);
        diveStart = waited < commitTick ? commitTick : waited;
        const zone = record.zone;
        if (zone) {
          context.events.publish({ type: 'KeeperCommitted', zone, timing });
        }
      }
      const duration = Math.max(1, ticksForSeconds(tuning.keeper.diveDurationS));
      let progress = 0;
      if (diveStart !== null && context.tick >= diveStart) {
        progress = (context.tick - diveStart) / duration;
        if (progress > 1) {
          progress = 1;
        }
      }
      record.progress = progress;
      const next = placeHands(tuning, record.zone, progress);
      writeSegment(record, hands, next);
      hands = next;
      writeHips(
        context.store.transform(context.store.idOf('keeper')),
        tuning,
        record.zone,
        progress,
      );
    },
    view(): KeeperView {
      return {
        zone: record.zone,
        timing: record.timing,
        progress: record.progress,
        touched: record.touched,
        caught: record.caught,
        leftX: record.leftX1,
        leftY: record.leftY1,
        leftZ: record.leftZ1,
        rightX: record.rightX1,
        rightY: record.rightY1,
        rightZ: record.rightZ1,
      };
    },
  };
}

function parkBody(
  record: KeeperRecord,
  tuning: TuningConfig,
  hands: { left: Hand; right: Hand },
): void {
  record.collides = true;
  record.bodyX = 0;
  record.bodyY = tuning.keeper.chestHeightM;
  record.bodyZ = tuning.keeper.stanceZM;
  record.bodyRadius = tuning.keeper.bodyRadiusM;
  record.gloveRadius = tuning.keeper.gloveRadiusM;
  writeSegment(record, hands, hands);
}

function homeHands(tuning: TuningConfig): { left: Hand; right: Hand } {
  return placeHands(tuning, null, 0);
}

function placeHands(
  tuning: TuningConfig,
  zone: DiveZone | null,
  progress: number,
): { left: Hand; right: Hand } {
  const anchorY = tuning.keeper.chestHeightM;
  const z = tuning.keeper.stanceZM + tuning.keeper.bodyRadiusM;
  const centre = zone === null ? { x: 0, y: anchorY } : zoneCentre(zone, tuning);
  const dx = centre.x;
  const dy = centre.y - anchorY;
  const dist = detSqrt(dx * dx + dy * dy);
  const reach = (dist < tuning.keeper.reachM ? dist : tuning.keeper.reachM) * progress;
  const scale = dist < 0.000001 ? 0 : reach / dist;
  const hx = dx * scale;
  const hy = anchorY + dy * scale;
  const px = dist < 0.000001 ? 1 : -dy / dist;
  const py = dist < 0.000001 ? 0 : dx / dist;
  const half = tuning.keeper.handSpreadM * 0.5;
  return {
    left: { x: quantizeMetres(hx + px * half), y: quantizeMetres(hy + py * half), z },
    right: { x: quantizeMetres(hx - px * half), y: quantizeMetres(hy - py * half), z },
  };
}

function writeSegment(
  record: KeeperRecord,
  previous: { left: Hand; right: Hand },
  next: { left: Hand; right: Hand },
): void {
  record.leftX0 = previous.left.x;
  record.leftY0 = previous.left.y;
  record.leftZ0 = previous.left.z;
  record.leftX1 = next.left.x;
  record.leftY1 = next.left.y;
  record.leftZ1 = next.left.z;
  record.rightX0 = previous.right.x;
  record.rightY0 = previous.right.y;
  record.rightZ0 = previous.right.z;
  record.rightX1 = next.right.x;
  record.rightY1 = next.right.y;
  record.rightZ1 = next.right.z;
}

function writeHips(
  transform: { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number },
  tuning: TuningConfig,
  zone: DiveZone | null,
  progress: number,
): void {
  const centre = zone === null ? { x: 0, y: tuning.keeper.chestHeightM } : zoneCentre(zone, tuning);
  const sign = centre.x > 0 ? 1 : centre.x < 0 ? -1 : 0;
  const sidestep = sign * progress * 0.7;
  const lean = -sign * progress * 0.45;
  const half = lean * 0.5;
  transform.x = quantizeMetres(sidestep);
  transform.y = 0;
  transform.z = 0;
  transform.qx = 0;
  transform.qy = 0;
  transform.qz = detSin(half);
  transform.qw = detCos(half);
}
