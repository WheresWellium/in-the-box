import type { KeyValueStore } from '@/platform';

export function memoryStore(): KeyValueStore & { dump(): Map<string, string> } {
  const values = new Map<string, string>();
  return {
    get: (key) => values.get(key) ?? null,
    set: (key, value) => {
      values.set(key, value);
    },
    remove: (key) => {
      values.delete(key);
    },
    dump: () => values,
  };
}
