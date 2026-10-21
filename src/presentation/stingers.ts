/**
 * Synthesised match sounds. No audio files, so nothing needs a licence.
 * The context starts on the first gesture, which browsers require.
 */
export type CrowdMoment = 'wait' | 'hush' | 'flight' | 'roar';

export interface Stingers {
  unlock(): void;
  /** True once the whistle actually played. False while the context is still locked. */
  whistle(): boolean;
  strike(perfect: boolean): void;
  frame(): void;
  net(): void;
  glove(): void;
  /** The ball is set on the spot. */
  place(): void;
  /** A shot that misses the goal. */
  miss(): void;
  /** A quiet pulse while the kick can decide the shootout. */
  heartbeat(on: boolean): void;
  bed(pressure: number, moment: CrowdMoment): void;
  setVolumes(master: number, sfx: number, crowd: number): void;
}

let sfxScale = 1;
let crowdScale = 1;

function unit(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

export function createStingers(): Stingers {
  let context: AudioContext | null = null;
  let crowdGain: GainNode | null = null;
  let murmur: AudioBufferSourceNode | null = null;
  let nextBeat = 0;

  function audio(): AudioContext {
    if (!context) {
      context = new AudioContext();
    }
    return context;
  }

  return {
    unlock(): void {
      const live = audio();
      void live.resume();
      if (crowdGain) {
        return;
      }
      const buffer = live.createBuffer(1, live.sampleRate * 2, live.sampleRate);
      const data = buffer.getChannelData(0);
      let noise = 0x6d2b79f5;
      for (let index = 0; index < data.length; index += 1) {
        noise = Math.imul(noise ^ (noise >>> 15), 0x2c1b3c6d);
        noise = Math.imul(noise ^ (noise >>> 12), 0x297a2d39);
        data[index] = ((noise >>> 0) / 4294967295) * 2 - 1;
      }
      murmur = live.createBufferSource();
      murmur.buffer = buffer;
      murmur.loop = true;
      const filter = live.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      crowdGain = live.createGain();
      crowdGain.gain.value = 0.02 * crowdScale;
      murmur.connect(filter);
      filter.connect(crowdGain);
      crowdGain.connect(live.destination);
      murmur.start();
    },
    whistle(): boolean {
      if (!context || context.state !== 'running') {
        return false;
      }
      const now = context.currentTime;
      sweep(context, 1380, 1880, now, 0.16, 0.05);
      sweep(context, 1760, 1420, now + 0.14, 0.18, 0.04);
      return true;
    },
    strike(perfect: boolean): void {
      const live = audio();
      if (live.state !== 'running') {
        return;
      }
      const now = live.currentTime;
      tone(live, perfect ? 96 : 78, now, 0.14, 'sine', perfect ? 0.2 : 0.16, 42);
      burst(live, now, 0.045, perfect ? 2200 : 1400, 0.14);
    },
    frame(): void {
      const live = audio();
      if (live.state !== 'running') {
        return;
      }
      const now = live.currentTime;
      tone(live, 980, now, 0.18, 'triangle', 0.07, 420);
      tone(live, 1460, now + 0.02, 0.22, 'sine', 0.04, 700);
      burst(live, now, 0.08, 3400, 0.06);
    },
    place(): void {
      const live = audio();
      if (live.state !== 'running') {
        return;
      }
      tone(live, 90, live.currentTime, 0.08, 'sine', 0.06, 40);
    },
    miss(): void {
      const live = audio();
      if (live.state !== 'running') {
        return;
      }
      burst(live, live.currentTime, 0.28, 500, 0.08);
    },
    heartbeat(on: boolean): void {
      if (!on || !context || context.state !== 'running') {
        return;
      }
      const now = context.currentTime;
      if (now < nextBeat) {
        return;
      }
      nextBeat = now + 0.72;
      tone(context, 54, now, 0.14, 'sine', 0.045, 32);
    },
    net(): void {
      const live = audio();
      if (live.state !== 'running') {
        return;
      }
      burst(live, live.currentTime, 0.22, 900, 0.16);
      tone(live, 110, live.currentTime, 0.2, 'sine', 0.08, 50);
    },
    glove(): void {
      const live = audio();
      if (live.state !== 'running') {
        return;
      }
      burst(live, live.currentTime, 0.07, 1600, 0.18);
      tone(live, 180, live.currentTime, 0.08, 'sine', 0.06, 70);
    },
    bed(pressure: number, moment: CrowdMoment): void {
      if (!crowdGain || !context) {
        return;
      }
      const level = crowdLevel(pressure, moment) * crowdScale;
      crowdGain.gain.setTargetAtTime(level, context.currentTime, 0.12);
    },
    setVolumes(master: number, sfx: number, crowd: number): void {
      sfxScale = unit(master) * unit(sfx);
      crowdScale = unit(master) * unit(crowd);
    },
  };
}

/** The stand holds its breath on the run-up and comes in on the result. */
export function crowdLevel(pressure: number, moment: CrowdMoment): number {
  const weight = pressure < 0 ? 0 : pressure > 3 ? 3 : pressure;
  switch (moment) {
    case 'wait':
      return 0.016 + weight * 0.012;
    case 'hush':
      return 0.005 + weight * 0.003;
    case 'flight':
      return 0.028 + weight * 0.016;
    case 'roar':
      return 0.06 + weight * 0.02;
    default: {
      const never: never = moment;
      return never;
    }
  }
}

function sweep(
  context: AudioContext,
  from: number,
  to: number,
  when: number,
  seconds: number,
  volume: number,
): void {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(from, when);
  oscillator.frequency.exponentialRampToValueAtTime(to, when + seconds);
  gain.gain.setValueAtTime(volume * sfxScale, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + seconds);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(when);
  oscillator.stop(when + seconds + 0.02);
}

function tone(
  context: AudioContext,
  frequency: number,
  when: number,
  seconds: number,
  type: OscillatorType,
  volume: number,
  endFrequency: number,
): void {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, when);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), when + seconds);
  gain.gain.setValueAtTime(volume * sfxScale, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + seconds);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(when);
  oscillator.stop(when + seconds + 0.02);
}

function burst(
  context: AudioContext,
  when: number,
  seconds: number,
  frequency: number,
  volume: number,
): void {
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let noise = 0x6d2b79f5;
  for (let index = 0; index < data.length; index += 1) {
    noise = Math.imul(noise ^ (noise >>> 15), 0x2c1b3c6d);
    noise = Math.imul(noise ^ (noise >>> 12), 0x297a2d39);
    data[index] = ((noise >>> 0) / 4294967295) * 2 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = frequency;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume * sfxScale, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + seconds);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start(when);
  source.stop(when + seconds + 0.02);
}
