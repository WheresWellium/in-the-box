/**
 * Synthesised match sounds. No audio files, so nothing needs a licence.
 * The context starts on the first gesture, which browsers require.
 */
export interface Stingers {
  unlock(): void;
  strike(perfect: boolean): void;
  frame(): void;
  net(): void;
  glove(): void;
  whistle(): void;
  crowd(pressure: number): void;
}

export function createStingers(): Stingers {
  let context: AudioContext | null = null;
  let crowdGain: GainNode | null = null;
  let murmur: AudioBufferSourceNode | null = null;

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
      filter.frequency.value = 400;
      crowdGain = live.createGain();
      crowdGain.gain.value = 0.02;
      murmur.connect(filter);
      filter.connect(crowdGain);
      crowdGain.connect(live.destination);
      murmur.start();
    },
    strike(perfect: boolean): void {
      blip(audio(), perfect ? 520 : 340, 0.09, 'square', 0.08);
    },
    frame(): void {
      blip(audio(), 880, 0.12, 'triangle', 0.07);
    },
    net(): void {
      blip(audio(), 180, 0.16, 'sawtooth', 0.05);
    },
    glove(): void {
      blip(audio(), 140, 0.1, 'sine', 0.08);
    },
    whistle(): void {
      blip(audio(), 1320, 0.18, 'sine', 0.06);
    },
    crowd(pressure: number): void {
      if (!crowdGain || !context) {
        return;
      }
      crowdGain.gain.setTargetAtTime(0.015 + pressure * 0.02, context.currentTime, 0.1);
    },
  };
}

function blip(
  context: AudioContext,
  frequency: number,
  seconds: number,
  type: OscillatorType,
  volume: number,
): void {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + seconds);
}
