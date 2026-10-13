import {
  copyBody,
  emptyBody,
  EntityStore,
  EventBus,
  fingerprintOf,
  HARNESS_ORDER,
  officialNameForOrder,
  SeededRng,
  SIM_DT_SECONDS,
  type ActorLabel,
  type BodySnapshot,
  type EntityId,
  type System,
  type TickContext,
} from '@/core';
import type { TuningConfig } from '@/data';

import { stageSlice } from './stage';

/**
 * Headless simulation. Presentation reads the body buffers and must not touch the store.
 * Event flush is the kernel's last act each tick (order 10 in TDD A.6).
 */
export class Simulation {
  readonly events = new EventBus();
  private readonly rng: SeededRng;
  private readonly store = new EntityStore();
  private readonly systems: System[] = [];
  private readonly previous: BodySnapshot[] = [];
  private readonly current: BodySnapshot[] = [];
  private tickIndex = 0;
  private sealed = false;
  private stepping = false;
  private fingerprintExtras: () => readonly number[] = () => [];

  constructor(readonly seed: number) {
    this.rng = new SeededRng(seed);
    this.capture();
    this.copyCurrentToPrevious();
  }

  get tick(): number {
    return this.tickIndex;
  }

  currentBodies(): readonly BodySnapshot[] {
    return this.current;
  }

  previousBodies(): readonly BodySnapshot[] {
    return this.previous;
  }

  spawn(label: ActorLabel): EntityId {
    this.assertMutable();
    const id = this.store.spawn(label);
    this.resizeBuffers();
    this.capture();
    this.copyCurrentToPrevious();
    return id;
  }

  stage(tuning: TuningConfig): void {
    this.assertMutable();
    stageSlice(this.store, tuning);
    this.resizeBuffers();
    this.capture();
    this.copyCurrentToPrevious();
  }

  register(system: System): void {
    if (this.sealed) {
      throw new Error('Simulation is sealed');
    }
    if (system.name === 'event-flush' || system.order === 10) {
      throw new Error('Event flush belongs to Simulation.step');
    }
    if (system.order < HARNESS_ORDER) {
      const expected = officialNameForOrder(system.order);
      if (expected !== system.name) {
        throw new Error(`System ${system.name} does not match order ${String(system.order)}`);
      }
    }
    this.systems.push(system);
    this.systems.sort((left, right) => left.order - right.order);
  }

  /** Extra integers mixed into the fingerprint, in a caller-defined order. */
  setFingerprintSource(source: () => readonly number[]): void {
    this.fingerprintExtras = source;
  }

  seal(): void {
    for (const system of this.systems) {
      if (system.order >= HARNESS_ORDER) {
        throw new Error(`Harness system "${system.name}" cannot ship`);
      }
    }
    this.sealed = true;
  }

  step(): void {
    if (this.stepping) {
      throw new Error('Simulation.step re-entered');
    }
    this.stepping = true;
    try {
      this.copyCurrentToPrevious();
      const context: TickContext = {
        tick: this.tickIndex,
        dt: SIM_DT_SECONDS,
        rng: this.rng,
        events: this.events,
        store: this.store,
      };
      for (const system of this.systems) {
        system.update(context);
      }
      this.store.quantize();
      this.tickIndex += 1;
      this.capture();
      this.events.flush();
    } finally {
      this.stepping = false;
    }
  }

  fingerprint(): string {
    return fingerprintOf({
      tick: this.tickIndex,
      rngState: this.rng.getState(),
      bodies: this.current,
      extras: this.fingerprintExtras(),
    });
  }

  private assertMutable(): void {
    if (this.tickIndex !== 0 || this.stepping) {
      throw new Error('Actors can only be created before the first tick');
    }
  }

  private resizeBuffers(): void {
    while (this.current.length < this.store.size) {
      this.current.push(emptyBody());
      this.previous.push(emptyBody());
    }
  }

  private capture(): void {
    this.store.writeInto(this.current);
  }

  private copyCurrentToPrevious(): void {
    for (let index = 0; index < this.current.length; index += 1) {
      const from = this.current[index];
      const into = this.previous[index];
      if (!from || !into) {
        throw new Error('Snapshot buffers are out of sync');
      }
      copyBody(from, into);
    }
  }
}
