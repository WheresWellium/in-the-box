import { z } from 'zod';

/** Save record (TDD B.13 and D.6). Version 1. Migrations run one step at a time. */

export const SAVE_VERSION = 2;

const volume = z.number().min(0).max(1);

export const saveDataSchema = z.object({
  version: z.literal(SAVE_VERSION),
  profile: z.object({
    displayName: z.string().min(1).max(24),
    kitPrimary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    kitSecondary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }),
  settings: z.object({
    volumes: z.object({
      master: volume,
      music: volume,
      sfx: volume,
      crowd: volume,
      ui: volume,
      commentary: volume,
    }),
    quality: z.enum(['auto', 'high', 'low']),
    reducedMotion: z.boolean(),
    colourblind: z.enum(['off', 'protan', 'deutan', 'tritan']),
    replays: z.boolean(),
    assistArrows: z.boolean(),
    timingAssist: z.boolean(),
    textScale: z.number().min(1).max(1.5),
    leftHanded: z.boolean(),
    /** The opening kick lesson has been dismissed. */
    lessonSeen: z.boolean(),
  }),
  records: z.record(
    z.string(),
    z.object({
      bestGoals: z.number().int().nonnegative(),
      wins: z.number().int().nonnegative(),
    }),
  ),
  daily: z.object({
    streak: z.number().int().nonnegative(),
    lastAttemptDate: z.string().nullable(),
    history: z.array(
      z.object({
        date: z.string(),
        goals: z.number().int().nonnegative(),
      }),
    ),
  }),
  stats: z.object({
    kicks: z.number().int().nonnegative(),
    goals: z.number().int().nonnegative(),
    saves: z.number().int().nonnegative(),
    perfectStrikes: z.number().int().nonnegative(),
  }),
  consent: z.object({
    telemetry: z.boolean(),
    date: z.string().nullable(),
  }),
});

export type SaveData = z.infer<typeof saveDataSchema>;

/** Version 1 had no lesson flag. A missing lesson counts as unseen. */
export function migrateToLessonSeen(data: unknown): unknown {
  if (typeof data !== 'object' || data === null) {
    return data;
  }
  const record = { ...(data as Record<string, unknown>) };
  const settings = record.settings;
  if (typeof settings === 'object' && settings !== null) {
    const next = { ...(settings as Record<string, unknown>) };
    if (!('lessonSeen' in next)) {
      next.lessonSeen = false;
    }
    record.settings = next;
  }
  record.version = SAVE_VERSION;
  return record;
}

export function createDefaultSave(): SaveData {
  return saveDataSchema.parse({
    version: SAVE_VERSION,
    profile: {
      displayName: 'Striker',
      kitPrimary: '#d23a2e',
      kitSecondary: '#f2c14e',
    },
    settings: {
      volumes: { master: 1, music: 0.7, sfx: 1, crowd: 0.85, ui: 0.6, commentary: 0.8 },
      quality: 'auto',
      reducedMotion: false,
      colourblind: 'off',
      replays: true,
      assistArrows: false,
      timingAssist: false,
      textScale: 1,
      leftHanded: false,
      lessonSeen: false,
    },
    records: {},
    daily: { streak: 0, lastAttemptDate: null, history: [] },
    stats: { kicks: 0, goals: 0, saves: 0, perfectStrikes: 0 },
    consent: { telemetry: false, date: null },
  });
}
