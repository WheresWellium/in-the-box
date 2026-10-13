import type { BallRecord } from './ball-record';
import type { KeeperRecord } from './keeper-record';
import type { EntityStore } from './entities';
import type { EventBus } from './events';
import type { SeededRng } from './rng';

export interface TickContext {
  readonly tick: number;
  readonly dt: number;
  readonly rng: SeededRng;
  readonly events: EventBus;
  readonly store: EntityStore;
  readonly ball: BallRecord;
  readonly keeper: KeeperRecord;
}

export interface System {
  readonly name: string;
  readonly order: number;
  update(context: TickContext): void;
}

/**
 * Update order for every simulation tick (TDD A.6).
 * Harness systems use an order of 1000 or above and never ship in a sealed run.
 */
export const SYSTEM_ORDER = [
  { order: 1, name: 'input-sampling' },
  { order: 2, name: 'shot-model' },
  { order: 3, name: 'cpu-brain' },
  { order: 4, name: 'keeper-controller' },
  { order: 5, name: 'ball-flight' },
  { order: 6, name: 'goal-collision' },
  { order: 7, name: 'kick-resolver' },
  { order: 8, name: 'shootout-state-machine' },
  { order: 9, name: 'replay-recorder' },
  { order: 10, name: 'event-flush' },
] as const;

export const HARNESS_ORDER = 1000;

export function officialNameForOrder(order: number): string | null {
  const slot = SYSTEM_ORDER.find((item) => item.order === order);
  return slot ? slot.name : null;
}
