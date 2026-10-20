import { describe, expect, it } from 'vitest';

import { createDefaultSave, migrateToLessonSeen, SAVE_VERSION } from '@/data';
import { checksumOf, SaveStore, stableStringify } from '@/platform';

import { memoryStore } from '../support/memory-store';

describe('save store', () => {
  it('round-trips a versioned save', () => {
    const storage = memoryStore();
    const store = new SaveStore(storage, 'save');
    const data = createDefaultSave();
    data.profile.displayName = 'Nia';
    store.save(data);
    expect(store.load()?.profile.displayName).toBe('Nia');
    expect(store.load()?.version).toBe(SAVE_VERSION);
  });

  it('keeps a backup and returns null when the checksum fails', () => {
    const storage = memoryStore();
    const store = new SaveStore(storage, 'save');
    store.save(createDefaultSave());
    const raw = storage.get('save');
    if (!raw) {
      throw new Error('Expected a saved envelope');
    }
    const envelope = JSON.parse(raw) as { checksum: string };
    envelope.checksum = 'deadbeef';
    storage.set('save', JSON.stringify(envelope));
    expect(store.load()).toBeNull();
    expect(storage.get('save.backup')).toContain('deadbeef');
  });

  it('rejects a save from a newer version without throwing', () => {
    const storage = memoryStore();
    storage.set('save', JSON.stringify({ version: SAVE_VERSION + 1, checksum: '00', data: {} }));
    expect(new SaveStore(storage, 'save').load()).toBeNull();
    expect(storage.get('save.backup')).toBeTruthy();
  });

  it('migrates a version 1 save and keeps the lesson unseen', () => {
    const storage = memoryStore();
    const legacy = createDefaultSave();
    const versionOne = {
      ...legacy,
      version: 1,
      settings: { ...legacy.settings },
    };
    delete (versionOne.settings as { lessonSeen?: boolean }).lessonSeen;
    const store = new SaveStore(storage, 'save', [migrateToLessonSeen]);
    storage.set('save', JSON.stringify({ version: 1, checksum: 'legacy', data: versionOne }));
    const loaded = store.load();
    expect(loaded?.version).toBe(SAVE_VERSION);
    expect(loaded?.settings.lessonSeen).toBe(false);
    expect(loaded?.profile.displayName).toBe('Striker');
  });

  it('checksums objects independently of key order', () => {
    const data = createDefaultSave();
    expect(checksumOf(data)).toBe(checksumOf(JSON.parse(stableStringify(data)) as typeof data));
  });
});
