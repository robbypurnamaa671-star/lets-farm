import { db } from './db';
import { CONTENT_VERSION, CROPS } from '../content/crops';

/**
 * Opens the database (running any pending schema migrations) and seeds or
 * refreshes the bundled crop and lesson library. User data and custom crops
 * are never touched by a content refresh.
 */
export async function initDatabase(): Promise<void> {
  await db.open();
  const meta = await db.meta.get('contentVersion');
  const lessonCount = await db.lessons.count();
  if (meta && Number(meta.value) >= CONTENT_VERSION && lessonCount > 0) return;

  const { LESSONS } = await import('../content/lessons');
  await db.transaction('rw', [db.crops, db.lessons, db.meta], async () => {
    const bundledIds = (await db.crops.filter((c) => !c.isCustom).primaryKeys()) as string[];
    await db.crops.bulkDelete(bundledIds);
    await db.crops.bulkPut(CROPS);
    await db.lessons.clear();
    await db.lessons.bulkPut(LESSONS);
    await db.meta.put({ key: 'contentVersion', value: CONTENT_VERSION });
  });
}

/**
 * Removes photos that are no longer referenced by any record (for example a
 * photo picked in a form that was then cancelled). Recent photos are kept in
 * case a form is still open.
 */
export async function cleanupOrphanPhotos(): Promise<number> {
  const [projects, growth, journal] = await Promise.all([db.projects.toArray(), db.growth.toArray(), db.journal.toArray()]);
  const used = new Set<string>();
  projects.forEach((p) => p.coverPhotoId && used.add(p.coverPhotoId));
  growth.forEach((g) => g.photoIds.forEach((id) => used.add(id)));
  journal.forEach((j) => j.photoIds.forEach((id) => used.add(id)));
  const cutoff = Date.now() - 60 * 60 * 1000;
  const orphans = (await db.photos.filter((p) => !used.has(p.id) && p.createdAt < cutoff).primaryKeys()) as string[];
  if (orphans.length) await db.photos.bulkDelete(orphans);
  return orphans.length;
}
