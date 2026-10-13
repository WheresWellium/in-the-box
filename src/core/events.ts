import type { DiveZone, KeeperTiming, ShotResult, Side, TimingGrade } from './models';

/** Named simulation events (TDD A.9). Queued during a tick and flushed at the end. */

export type PressureLevel = 0 | 1 | 2 | 3;

export type SimEvent =
  | { type: 'ShotStarted'; shooter: Side; timingGrade: TimingGrade }
  | { type: 'BallContact'; contactQuality: TimingGrade }
  | { type: 'KeeperCommitted'; zone: DiveZone; timing: KeeperTiming }
  | { type: 'BallHitFrame'; part: 'post' | 'bar'; impactSpeedMps: number }
  | { type: 'KickResolved'; result: ShotResult }
  | {
      type: 'RoundAdvanced';
      round: number;
      scoreA: number;
      scoreB: number;
      kicksRemainingA: number;
      kicksRemainingB: number;
    }
  | { type: 'PressureChanged'; level: PressureLevel }
  | {
      type: 'ShootoutDecided';
      winner: Side | 'draw';
      scoreA: number;
      scoreB: number;
      suddenDeath: boolean;
    }
  | { type: 'ReplayRequested'; decisive: boolean }
  | { type: 'ReplayFinished' };

export type SimEventType = SimEvent['type'];

type Listener<T extends SimEventType> = (event: Extract<SimEvent, { type: T }>) => void;

type StoredListener = (event: SimEvent) => void;

export type EventErrorSink = (error: unknown, event: SimEvent) => void;

export class EventBus {
  private queue: SimEvent[] = [];
  private spare: SimEvent[] = [];
  private readonly listeners = new Map<SimEventType, Set<StoredListener>>();
  listenerErrors = 0;

  constructor(private readonly onListenerError: EventErrorSink = defaultSink) {}

  publish(event: SimEvent): void {
    this.queue.push(event);
  }

  on<T extends SimEventType>(type: T, listener: Listener<T>): () => void {
    const bucket = this.bucket(type);
    const stored: StoredListener = (event) => {
      if (event.type === type) {
        listener(event as Extract<SimEvent, { type: T }>);
      }
    };
    bucket.add(stored);
    return () => {
      bucket.delete(stored);
    };
  }

  /** Deliver queued events. Publishes made from a listener wait for the next flush. */
  flush(): void {
    const batch = this.queue;
    this.queue = this.spare;
    this.spare = batch;
    for (let index = 0; index < batch.length; index += 1) {
      const event = batch[index];
      if (!event) {
        continue;
      }
      const bucket = this.listeners.get(event.type);
      if (!bucket) {
        continue;
      }
      for (const listener of bucket) {
        try {
          listener(event);
        } catch (error) {
          this.listenerErrors += 1;
          this.onListenerError(error, event);
        }
      }
    }
    batch.length = 0;
  }

  get pending(): number {
    return this.queue.length;
  }

  private bucket(type: SimEventType): Set<Listener<SimEventType>> {
    let bucket = this.listeners.get(type);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(type, bucket);
    }
    return bucket;
  }
}

function defaultSink(error: unknown, event: SimEvent): void {
  console.error(`Listener failed for ${event.type}`, error);
}
