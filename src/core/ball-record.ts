import { quantizeMetres, toMicro, toMillimetres } from './math';

export type BallPhase = 'idle' | 'in-flight' | 'dead';

export type FrameHit = 'none' | 'post' | 'bar';

/** A solved strike. Only order 2 may place one on the record. Order 5 consumes it. */
export interface StrikeCommand {
  speedMps: number;
  targetX: number;
  targetY: number;
  curve: number;
}

export interface BallDynamics {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  roll: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  curve: number;
  curveAccel: number;
  state: BallPhase;
  crossed: boolean;
  crossingX: number;
  crossingY: number;
  arrivalSpeed: number;
  startZ: number;
  scored: boolean;
  frameHit: FrameHit;
  ticksAirborne: number;
}

export interface BallSegment {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}

/** What the picture may read. No setters. */
export interface BallView {
  readonly state: BallPhase;
  readonly curve: number;
  readonly scored: boolean;
  readonly crossed: boolean;
  readonly crossingX: number;
  readonly crossingY: number;
  readonly arrivalSpeed: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly pathCount: number;
  pathX(index: number): number;
  pathY(index: number): number;
  pathZ(index: number): number;
}

const PATH_LIMIT = 360;
const LAUNCH_ORDER = 2;

/**
 * The one live ball. Flight, collision, and the kick resolver share this
 * record through the tick. They do not hold each other's systems.
 */
export class BallRecord implements BallDynamics {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  roll = 0;
  qx = 0;
  qy = 0;
  qz = 0;
  qw = 1;
  curve = 0;
  curveAccel = 0;
  state: BallPhase = 'idle';
  crossed = false;
  crossingX = 0;
  crossingY = 0;
  arrivalSpeed = 0;
  startZ = 0;
  scored = false;
  frameHit: FrameHit = 'none';
  ticksAirborne = 0;

  private readonly pathX = new Float64Array(PATH_LIMIT);
  private readonly pathY = new Float64Array(PATH_LIMIT);
  private readonly pathZ = new Float64Array(PATH_LIMIT);
  private samples = 0;
  private pending: StrikeCommand | null = null;
  private pendingVelocity: { vx: number; vy: number; vz: number } | null = null;
  private originX = 0;
  private originY = 0;
  private originZ = 0;

  park(spotZ: number, radius: number): void {
    this.load(idleDynamics(spotZ, radius));
    this.samples = 0;
    this.pending = null;
    this.pendingVelocity = null;
  }

  /** Order 2 only. Flight consumes the command on its next update. */
  queueLaunch(command: StrikeCommand, writerOrder: number): void {
    if (writerOrder !== LAUNCH_ORDER) {
      throw new Error('Only order 2 may queue a launch');
    }
    this.pendingVelocity = null;
    this.pending = command;
  }

  /** Straight velocity for collision trials. Absent from the player build. */
  queueTestVelocity(vx: number, vy: number, vz: number): void {
    if (import.meta.env.PROD) {
      throw new Error('Test launches are not in the player build');
    }
    this.pending = null;
    this.pendingVelocity = { vx, vy, vz };
  }

  takeLaunch(): StrikeCommand | null {
    const command = this.pending;
    this.pending = null;
    return command;
  }

  takeTestVelocity(): { vx: number; vy: number; vz: number } | null {
    const velocity = this.pendingVelocity;
    this.pendingVelocity = null;
    return velocity;
  }

  load(source: BallDynamics): void {
    this.x = source.x;
    this.y = source.y;
    this.z = source.z;
    this.vx = source.vx;
    this.vy = source.vy;
    this.vz = source.vz;
    this.yaw = source.yaw;
    this.roll = source.roll;
    this.qx = source.qx;
    this.qy = source.qy;
    this.qz = source.qz;
    this.qw = source.qw;
    this.curve = source.curve;
    this.curveAccel = source.curveAccel;
    this.state = source.state;
    this.crossed = source.crossed;
    this.crossingX = source.crossingX;
    this.crossingY = source.crossingY;
    this.arrivalSpeed = source.arrivalSpeed;
    this.startZ = source.startZ;
    this.scored = source.scored;
    this.frameHit = source.frameHit;
    this.ticksAirborne = source.ticksAirborne;
  }

  clearPath(): void {
    this.samples = 0;
  }

  beginSegment(): void {
    this.originX = this.x;
    this.originY = this.y;
    this.originZ = this.z;
  }

  segment(): BallSegment {
    return {
      x0: this.originX,
      y0: this.originY,
      z0: this.originZ,
      x1: this.x,
      y1: this.y,
      z1: this.z,
    };
  }

  remember(): void {
    if (this.samples >= PATH_LIMIT) {
      return;
    }
    this.pathX[this.samples] = this.x;
    this.pathY[this.samples] = this.y;
    this.pathZ[this.samples] = this.z;
    this.samples += 1;
  }

  rewriteLastSample(): void {
    if (this.samples <= 0) {
      return;
    }
    const index = this.samples - 1;
    this.pathX[index] = this.x;
    this.pathY[index] = this.y;
    this.pathZ[index] = this.z;
  }

  view(): BallView {
    return {
      state: this.state,
      curve: this.curve,
      scored: this.scored,
      crossed: this.crossed,
      crossingX: this.crossingX,
      crossingY: this.crossingY,
      arrivalSpeed: this.arrivalSpeed,
      x: this.x,
      y: this.y,
      z: this.z,
      pathCount: this.samples,
      pathX: (index) => this.pathX[index] ?? 0,
      pathY: (index) => this.pathY[index] ?? 0,
      pathZ: (index) => this.pathZ[index] ?? 0,
    };
  }

  /**
   * Fixed order: velocity, spin, phase, curve, plane crossing, score, frame.
   * Append fields only with a fingerprint prefix bump.
   */
  fingerprintParts(): number[] {
    return [
      toMillimetres(this.vx),
      toMillimetres(this.vy),
      toMillimetres(this.vz),
      toMicro(this.qx),
      toMicro(this.qy),
      toMicro(this.qz),
      toMicro(this.qw),
      phaseCode(this.state),
      Math.round(this.curve * 1000),
      this.crossed ? 1 : 0,
      toMillimetres(this.crossingX),
      toMillimetres(this.crossingY),
      toMillimetres(this.arrivalSpeed),
      this.scored ? 1 : 0,
      frameCode(this.frameHit),
    ];
  }
}

export function idleDynamics(spotZ: number, radius: number): BallDynamics {
  return {
    x: 0,
    y: quantizeMetres(radius),
    z: quantizeMetres(spotZ),
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    roll: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    curve: 0,
    curveAccel: 0,
    state: 'idle',
    crossed: false,
    crossingX: 0,
    crossingY: 0,
    arrivalSpeed: 0,
    startZ: quantizeMetres(spotZ),
    scored: false,
    frameHit: 'none',
    ticksAirborne: 0,
  };
}

function phaseCode(state: BallPhase): number {
  switch (state) {
    case 'idle':
      return 0;
    case 'in-flight':
      return 1;
    case 'dead':
      return 2;
    default: {
      const never: never = state;
      return never;
    }
  }
}

function frameCode(hit: FrameHit): number {
  switch (hit) {
    case 'none':
      return 0;
    case 'post':
      return 1;
    case 'bar':
      return 2;
    default: {
      const never: never = hit;
      return never;
    }
  }
}
