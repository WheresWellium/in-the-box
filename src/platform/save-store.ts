import { SAVE_VERSION, saveDataSchema, type SaveData } from '@/data';

export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export interface SaveEnvelope {
  version: number;
  checksum: string;
  data: unknown;
}

export type SaveMigration = (data: unknown) => unknown;

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK64 = 0xffffffffffffffffn;

/**
 * Versioned local save (TDD D.6).
 * A failed load keeps a backup and returns null. It does not throw into the game.
 */
export class SaveStore {
  constructor(
    private readonly storage: KeyValueStore,
    private readonly key: string,
    private readonly migrations: readonly SaveMigration[] = [],
  ) {}

  load(): SaveData | null {
    const raw = this.storage.get(this.key);
    if (raw === null) {
      return null;
    }
    let envelope: SaveEnvelope;
    try {
      envelope = parseEnvelope(raw);
    } catch {
      this.backup(raw);
      return null;
    }
    if (envelope.version > SAVE_VERSION) {
      this.backup(raw);
      return null;
    }
    let data: unknown = envelope.data;
    try {
      for (let version = envelope.version; version < SAVE_VERSION; version += 1) {
        const migrate = this.migrations[version - 1];
        if (!migrate) {
          throw new Error(`Missing migration from version ${String(version)}`);
        }
        data = migrate(data);
      }
      const parsed = saveDataSchema.parse(data);
      if (checksumOf(parsed) !== envelope.checksum && envelope.version === SAVE_VERSION) {
        this.backup(raw);
        return null;
      }
      return parsed;
    } catch {
      this.backup(raw);
      return null;
    }
  }

  save(data: SaveData): void {
    const parsed = saveDataSchema.parse(data);
    const envelope: SaveEnvelope = {
      version: SAVE_VERSION,
      checksum: checksumOf(parsed),
      data: parsed,
    };
    this.storage.set(this.key, JSON.stringify(envelope));
  }

  private backup(raw: string): void {
    this.storage.set(`${this.key}.backup`, raw);
  }
}

export function checksumOf(data: SaveData): string {
  return fnvHex(stableStringify(data));
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
}

function parseEnvelope(raw: string): SaveEnvelope {
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Save envelope is not an object');
  }
  const record = parsed as Record<string, unknown>;
  if (typeof record.version !== 'number' || typeof record.checksum !== 'string') {
    throw new Error('Save envelope is missing version or checksum');
  }
  return { version: record.version, checksum: record.checksum, data: record.data };
}

function fnvHex(text: string): string {
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= BigInt(text.charCodeAt(index));
    hash = (hash * FNV_PRIME) & MASK64;
  }
  return hash.toString(16).padStart(16, '0');
}

export function browserKeyValueStore(storage: Storage): KeyValueStore {
  return {
    get: (key) => storage.getItem(key),
    set: (key, value) => {
      storage.setItem(key, value);
    },
    remove: (key) => {
      storage.removeItem(key);
    },
  };
}

export const SAVE_STORAGE_KEY = 'striker-rush-save';
