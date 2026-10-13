import { quantizeMetres, quantizeMicro, toMicro, toMillimetres } from './math';
import type { ActorLabel } from './models';

export type EntityId = number;

export interface Transform {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}

/** Integer snapshot of one body. Millimetres for position, micro-units for rotation. */
export interface BodySnapshot {
  id: EntityId;
  label: ActorLabel;
  xMm: number;
  yMm: number;
  zMm: number;
  qxMicro: number;
  qyMicro: number;
  qzMicro: number;
  qwMicro: number;
}

interface ActorRecord {
  id: EntityId;
  label: ActorLabel;
  transform: Transform;
}

/**
 * Lightweight entity store (TDD A.6). The slice has a handful of actors,
 * so a map is easier to read than an archetype table.
 */
export class EntityStore {
  private nextId: EntityId = 1;
  private readonly actors = new Map<EntityId, ActorRecord>();
  private readonly byLabel = new Map<ActorLabel, EntityId>();

  spawn(label: ActorLabel): EntityId {
    if (this.byLabel.has(label)) {
      throw new Error(`Actor "${label}" already exists`);
    }
    const id = this.nextId;
    this.nextId += 1;
    this.actors.set(id, {
      id,
      label,
      transform: { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 },
    });
    this.byLabel.set(label, id);
    return id;
  }

  idOf(label: ActorLabel): EntityId {
    const id = this.byLabel.get(label);
    if (id === undefined) {
      throw new Error(`Missing actor "${label}"`);
    }
    return id;
  }

  transform(id: EntityId): Transform {
    return this.record(id).transform;
  }

  labelOf(id: EntityId): ActorLabel {
    return this.record(id).label;
  }

  quantize(): void {
    for (const actor of this.actors.values()) {
      const transform = actor.transform;
      transform.x = quantizeMetres(transform.x);
      transform.y = quantizeMetres(transform.y);
      transform.z = quantizeMetres(transform.z);
      transform.qx = quantizeMicro(transform.qx);
      transform.qy = quantizeMicro(transform.qy);
      transform.qz = quantizeMicro(transform.qz);
      transform.qw = quantizeMicro(transform.qw);
    }
  }

  writeInto(slots: BodySnapshot[]): void {
    if (slots.length !== this.actors.size) {
      throw new Error('Snapshot slot count does not match the entity store');
    }
    let index = 0;
    for (const actor of this.actors.values()) {
      const slot = slots[index];
      if (!slot) {
        throw new Error('Missing snapshot slot');
      }
      const transform = actor.transform;
      slot.id = actor.id;
      slot.label = actor.label;
      slot.xMm = toMillimetres(transform.x);
      slot.yMm = toMillimetres(transform.y);
      slot.zMm = toMillimetres(transform.z);
      slot.qxMicro = toMicro(transform.qx);
      slot.qyMicro = toMicro(transform.qy);
      slot.qzMicro = toMicro(transform.qz);
      slot.qwMicro = toMicro(transform.qw);
      index += 1;
    }
  }

  get size(): number {
    return this.actors.size;
  }

  private record(id: EntityId): ActorRecord {
    const actor = this.actors.get(id);
    if (!actor) {
      throw new Error(`Unknown entity ${String(id)}`);
    }
    return actor;
  }
}

export function emptyBody(): BodySnapshot {
  return {
    id: 0,
    label: 'ball',
    xMm: 0,
    yMm: 0,
    zMm: 0,
    qxMicro: 0,
    qyMicro: 0,
    qzMicro: 0,
    qwMicro: 1_000_000,
  };
}

export function copyBody(from: BodySnapshot, into: BodySnapshot): void {
  into.id = from.id;
  into.label = from.label;
  into.xMm = from.xMm;
  into.yMm = from.yMm;
  into.zMm = from.zMm;
  into.qxMicro = from.qxMicro;
  into.qyMicro = from.qyMicro;
  into.qzMicro = from.qzMicro;
  into.qwMicro = from.qwMicro;
}
