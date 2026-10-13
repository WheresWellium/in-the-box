/** Rolling frame-time meter. The sample buffer is allocated once. */
export function createFrameMeter(capacity = 30): {
  push(frameSeconds: number): number;
} {
  const samples = new Float64Array(capacity);
  let cursor = 0;
  let filled = 0;
  return {
    push(frameSeconds: number): number {
      if (frameSeconds <= 0) {
        return 0;
      }
      samples[cursor] = frameSeconds;
      cursor = (cursor + 1) % capacity;
      if (filled < capacity) {
        filled += 1;
      }
      let sum = 0;
      for (let index = 0; index < filled; index += 1) {
        sum += samples[index] ?? 0;
      }
      return sum === 0 ? 0 : filled / sum;
    },
  };
}
