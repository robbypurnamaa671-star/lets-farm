import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Crop } from '../db/types';
import { findCrop } from '../content/crops';
import { levelFromXp } from '../lib/progress';

export function useCrops() {
  return useLiveQuery(() => db.crops.orderBy('name').toArray(), []);
}

export function useCropMap() {
  return useLiveQuery(async () => new Map((await db.crops.toArray()).map((c) => [c.id, c])), []);
}

/** Looks up a crop in the database, falling back to the bundled list. */
export function useCrop(id: string | null | undefined): Crop | undefined | null {
  return useLiveQuery(async () => (id ? (await db.crops.get(id)) ?? findCrop(id) ?? null : null), [id]);
}

export function useProjects() {
  return useLiveQuery(() => db.projects.orderBy('createdAt').reverse().toArray(), []);
}

export function useProfile() {
  return useLiveQuery(() => db.profile.get('me'), []);
}

export function useXp() {
  return useLiveQuery(async () => {
    let xp = 0;
    await db.activities.each((a) => {
      xp += a.xp;
    });
    return levelFromXp(xp);
  }, []);
}
