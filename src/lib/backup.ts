import { db, USER_TABLES, type UserTableName } from '../db/db';
import type { Crop, Photo } from '../db/types';
import { blobToDataUrl, dataUrlToBlob } from './photos';
import { getSettings, updateSettings, CURRENCIES } from './settings';
import { isValidISODate, today } from './dates';

export const BACKUP_APP = 'lets-farm';
export const BACKUP_FORMAT = 1;

interface SerializedPhoto extends Omit<Photo, 'blob'> {
  dataUrl: string;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  schemaVersion: number;
  exportedAt: string;
  settings: { currency: string };
  customCrops: Crop[];
  data: Partial<Record<UserTableName, unknown[]>> & { photos?: SerializedPhoto[] };
}

const PRIMARY_KEY: Record<UserTableName, string> = {
  profile: 'id',
  projects: 'id',
  plantings: 'id',
  growth: 'id',
  tasks: 'id',
  lessonProgress: 'lessonId',
  journal: 'id',
  expenses: 'id',
  revenues: 'id',
  harvests: 'id',
  watering: 'id',
  photos: 'id',
  favorites: 'cropId',
  cropViews: 'cropId',
  activities: 'id',
  achievements: 'achievementId',
  challengeCompletions: 'id',
};

/** Fields that must be present (with the given type) for a row to be accepted. */
const REQUIRED: Partial<Record<UserTableName, Record<string, 'string' | 'number' | 'date'>>> = {
  projects: { id: 'string', name: 'string', startDate: 'date' },
  plantings: { id: 'string', projectId: 'string', cropName: 'string', plantingDate: 'date', quantity: 'number' },
  growth: { id: 'string', plantingId: 'string', date: 'date' },
  tasks: { id: 'string', title: 'string', dueDate: 'date', notificationId: 'number' },
  journal: { id: 'string', title: 'string', date: 'date' },
  expenses: { id: 'string', date: 'date', amount: 'number' },
  revenues: { id: 'string', date: 'date', amount: 'number' },
  harvests: { id: 'string', cropName: 'string', date: 'date', quantity: 'number' },
  watering: { id: 'string', date: 'date' },
  activities: { id: 'string', key: 'string', type: 'string', xp: 'number', day: 'date' },
  photos: { id: 'string', dataUrl: 'string' },
};

export async function createBackup(): Promise<BackupFile> {
  const data: BackupFile['data'] = {};
  for (const t of USER_TABLES) {
    if (t === 'photos') continue;
    data[t] = await db.table(t).toArray();
  }
  const photos: SerializedPhoto[] = [];
  for (const p of await db.photos.toArray()) {
    try {
      photos.push({ id: p.id, width: p.width, height: p.height, createdAt: p.createdAt, dataUrl: await blobToDataUrl(p.blob) });
    } catch {
      /* skip unreadable photo */
    }
  }
  data.photos = photos.filter((p) => p.dataUrl);
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    schemaVersion: db.verno,
    exportedAt: new Date().toISOString(),
    settings: { currency: getSettings().currency },
    customCrops: await db.crops.filter((c) => !!c.isCustom).toArray(),
    data,
  };
}

export function backupFileName(): string {
  return `lets-farm-backup-${today()}.json`;
}

export interface BackupSummary {
  exportedAt: string;
  counts: Record<string, number>;
  total: number;
  warnings: string[];
}

export class BackupError extends Error {}

/** Parses and validates a backup. Throws BackupError with a friendly message. */
export function parseBackup(text: string): { backup: BackupFile; summary: BackupSummary } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('This file is not valid JSON. Choose a backup exported from Lets Farm.');
  }
  if (!raw || typeof raw !== 'object') throw new BackupError('This file does not look like a Lets Farm backup.');
  const b = raw as Partial<BackupFile>;
  if (b.app !== BACKUP_APP) throw new BackupError('This file was not created by Lets Farm.');
  if (typeof b.format !== 'number' || b.format > BACKUP_FORMAT) {
    throw new BackupError('This backup was made by a newer version of Lets Farm. Please update the app first.');
  }
  if (!b.data || typeof b.data !== 'object') throw new BackupError('The backup is missing its data section.');

  const warnings: string[] = [];
  const counts: Record<string, number> = {};
  const cleanData: BackupFile['data'] = {};
  for (const t of USER_TABLES) {
    const rows = (b.data as Record<string, unknown>)[t];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) throw new BackupError(`The "${t}" section of the backup is damaged.`);
    const pk = PRIMARY_KEY[t];
    const req = REQUIRED[t] ?? {};
    const seen = new Set<string>();
    const valid: unknown[] = [];
    let skipped = 0;
    for (const row of rows) {
      if (!row || typeof row !== 'object') {
        skipped++;
        continue;
      }
      const r = row as Record<string, unknown>;
      const key = r[pk];
      if (typeof key !== 'string' || !key || seen.has(key)) {
        skipped++;
        continue;
      }
      const ok = Object.entries(req).every(([f, type]) => {
        const v = r[f];
        if (type === 'date') return isValidISODate(v);
        if (type === 'number') return typeof v === 'number' && Number.isFinite(v);
        return typeof v === 'string';
      });
      if (!ok) {
        skipped++;
        continue;
      }
      seen.add(key);
      valid.push(row);
    }
    if (skipped) warnings.push(`${skipped} damaged ${t} record${skipped === 1 ? ' was' : 's were'} skipped.`);
    (cleanData as Record<string, unknown[]>)[t] = valid;
    counts[t] = valid.length;
  }
  const customCrops = Array.isArray(b.customCrops)
    ? b.customCrops.filter((c): c is Crop => !!c && typeof c === 'object' && typeof (c as Crop).id === 'string' && typeof (c as Crop).name === 'string')
    : [];
  counts.customCrops = customCrops.length;
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const backup: BackupFile = {
    app: BACKUP_APP,
    format: b.format,
    schemaVersion: typeof b.schemaVersion === 'number' ? b.schemaVersion : 1,
    exportedAt: typeof b.exportedAt === 'string' ? b.exportedAt : '',
    settings: { currency: typeof b.settings?.currency === 'string' ? b.settings.currency : getSettings().currency },
    customCrops: customCrops.map((c) => ({ ...c, isCustom: true })),
    data: cleanData,
  };
  return { backup, summary: { exportedAt: backup.exportedAt, counts, total, warnings } };
}

export type ImportMode = 'merge' | 'replace';

/**
 * Restores a validated backup in one transaction: if anything fails, nothing
 * changes. `replace` wipes current user data first; `merge` only adds records
 * whose ids are not already on this device.
 */
export async function restoreBackup(backup: BackupFile, mode: ImportMode): Promise<number> {
  const tables = [...USER_TABLES.map((t) => db.table(t)), db.crops];
  let added = 0;
  const photos = ((backup.data.photos ?? []) as SerializedPhoto[]).map((p) => {
    try {
      return { id: p.id, width: p.width ?? 0, height: p.height ?? 0, createdAt: p.createdAt ?? Date.now(), blob: dataUrlToBlob(p.dataUrl) } as Photo;
    } catch {
      return null;
    }
  }).filter((p): p is Photo => !!p);

  await db.transaction('rw', tables, async () => {
    if (mode === 'replace') {
      for (const t of USER_TABLES) await db.table(t).clear();
      const custom = (await db.crops.filter((c) => !!c.isCustom).primaryKeys()) as string[];
      await db.crops.bulkDelete(custom);
    }
    for (const t of USER_TABLES) {
      const rows = t === 'photos' ? photos : ((backup.data[t] ?? []) as Record<string, unknown>[]);
      if (!rows.length) continue;
      const table = db.table(t);
      const pk = PRIMARY_KEY[t];
      let toAdd = rows as Record<string, unknown>[];
      if (mode === 'merge') {
        const existing = new Set((await table.toCollection().primaryKeys()) as string[]);
        toAdd = toAdd.filter((r) => !existing.has(r[pk] as string));
        if (t === 'activities') {
          const keys = new Set((await db.activities.toArray()).map((a) => a.key));
          toAdd = toAdd.filter((r) => !keys.has(r.key as string));
        }
        if (t === 'profile') toAdd = []; // keep this device's display name
      }
      if (toAdd.length) {
        await table.bulkPut(toAdd);
        added += toAdd.length;
      }
    }
    if (backup.customCrops.length) {
      let crops = backup.customCrops;
      if (mode === 'merge') {
        const existing = new Set((await db.crops.toCollection().primaryKeys()) as string[]);
        crops = crops.filter((c) => !existing.has(c.id));
      }
      await db.crops.bulkPut(crops);
      added += crops.length;
    }
  });

  if (mode === 'replace' && CURRENCIES.some((c) => c.code === backup.settings.currency)) {
    updateSettings({ currency: backup.settings.currency });
  }
  return added;
}
