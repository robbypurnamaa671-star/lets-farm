import { db } from '../db/db';
import type { Activity, ActivityType, CropCategoryId } from '../db/types';
import { findCrop } from '../content/crops';
import { uid } from './id';
import { startOfWeek, today, toISODate } from './dates';
import { toast } from './events';

/* ------------------------------------------------------------------ */
/* Experience points and levels                                        */
/* ------------------------------------------------------------------ */

/** Base XP per activity, and how many times per day it can earn XP. */
export const XP_RULES: Record<ActivityType, { xp: number; dailyCap: number }> = {
  project_created: { xp: 30, dailyCap: 3 },
  crop_planted: { xp: 20, dailyCap: 10 },
  growth_logged: { xp: 5, dailyCap: 6 },
  task_completed: { xp: 5, dailyCap: 12 },
  watered: { xp: 5, dailyCap: 1 },
  lesson_completed: { xp: 15, dailyCap: 1000 },
  journal_written: { xp: 10, dailyCap: 3 },
  harvest_recorded: { xp: 25, dailyCap: 5 },
  expense_recorded: { xp: 2, dailyCap: 3 },
  challenge_completed: { xp: 0, dailyCap: 1000 },
  achievement_unlocked: { xp: 20, dailyCap: 1000 },
};

const LEVEL_TITLES = [
  'Seed',
  'Sprout',
  'Seedling',
  'Grower',
  'Gardener',
  'Cultivator',
  'Young Farmer',
  'Skilled Farmer',
  'Harvest Master',
  'Farm Mentor',
  'Agri Pioneer',
];

export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export interface LevelInfo {
  level: number;
  title: string;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
}

export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const cur = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return {
    level,
    title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    xp,
    currentLevelXp: cur,
    nextLevelXp: next,
    progress: (xp - cur) / (next - cur),
  };
}

/**
 * Records a real user action. The unique `key` guarantees the same action is
 * never counted twice (for example completing, un-completing and completing a
 * task again). XP is limited per day so that progress reflects genuine farming
 * rather than repeated tapping.
 */
export async function logActivity(
  type: ActivityType,
  key: string,
  refId: string,
  label: string,
  xpOverride?: number,
): Promise<Activity | null> {
  const existing = await db.activities.where('key').equals(key).first();
  if (existing) return null;
  const day = today();
  const rule = XP_RULES[type];
  let xp = xpOverride ?? rule.xp;
  if (xpOverride === undefined) {
    const todaysOfType = await db.activities.where('day').equals(day).filter((a) => a.type === type && a.xp > 0).count();
    if (todaysOfType >= rule.dailyCap) xp = 0;
  }
  const activity: Activity = { id: uid('act_'), key, type, refId, label, xp, at: Date.now(), day };
  try {
    await db.activities.add(activity);
  } catch {
    return null; // unique key race: already logged
  }
  scheduleEvaluation();
  return activity;
}

export async function totalXp(): Promise<number> {
  let sum = 0;
  await db.activities.each((a) => {
    sum += a.xp;
  });
  return sum;
}

/* ------------------------------------------------------------------ */
/* Progress context                                                    */
/* ------------------------------------------------------------------ */

export interface ProgressContext {
  today: string;
  weekStart: string;
  acts: Activity[];
  count(type: ActivityType, since?: string): number;
  distinctDays(types: ActivityType[], since?: string): number;
  lessonsCompleted: Set<string>;
  lessonsCompletedOn(day: string): number;
  cropsViewed: number;
  cropsViewedSince(since: string): number;
  distinctCropsPlanted: number;
  vegetableHarvests: number;
  maintainedPlant30: boolean;
  revenueCount: number;
  expenseCount: number;
  level: number;
}

const VEG_CATEGORIES: CropCategoryId[] = ['vegetables', 'leafy'];

export async function buildContext(): Promise<ProgressContext> {
  const t = today();
  const weekStart = startOfWeek(t);
  const [acts, lessonProg, views, plantings, harvests, growth, revenueCount, expenseCount, customCrops] = await Promise.all([
    db.activities.toArray(),
    db.lessonProgress.where('status').equals('completed').toArray(),
    db.cropViews.toArray(),
    db.plantings.toArray(),
    db.harvests.toArray(),
    db.growth.toArray(),
    db.revenues.count(),
    db.expenses.count(),
    db.crops.filter((c) => !!c.isCustom).toArray(),
  ]);

  const count = (type: ActivityType, since?: string) =>
    acts.filter((a) => a.type === type && (!since || a.day >= since)).length;
  const distinctDays = (types: ActivityType[], since?: string) =>
    new Set(acts.filter((a) => types.includes(a.type) && (!since || a.day >= since)).map((a) => a.day)).size;

  const plantingById = new Map(plantings.map((p) => [p.id, p]));
  const categoryOf = (cropId: string | null) => {
    const c = findCrop(cropId) ?? customCrops.find((x) => x.id === cropId);
    return c?.category;
  };
  const vegetableHarvests = harvests.filter((h) => {
    const p = h.plantingId ? plantingById.get(h.plantingId) : undefined;
    const cat = p ? categoryOf(p.cropId) : undefined;
    return cat ? VEG_CATEGORIES.includes(cat) : false;
  }).length;

  const DAY = 86400000;
  const maintainedPlant30 = plantings.some((p) => {
    if (p.status === 'failed') return false;
    return growth.some((g) => g.plantingId === p.id && g.createdAt - p.createdAt >= 30 * DAY);
  });

  const xp = acts.reduce((s, a) => s + a.xp, 0);

  return {
    today: t,
    weekStart,
    acts,
    count,
    distinctDays,
    lessonsCompleted: new Set(lessonProg.map((l) => l.lessonId)),
    lessonsCompletedOn: (day) => lessonProg.filter((l) => l.completedAt && toISODate(new Date(l.completedAt)) === day).length,
    cropsViewed: views.length,
    cropsViewedSince: (since) => views.filter((v) => toISODate(new Date(v.firstViewedAt)) >= since).length,
    distinctCropsPlanted: new Set(plantings.map((p) => p.cropId ?? p.cropName.toLowerCase())).size,
    vegetableHarvests,
    maintainedPlant30,
    revenueCount,
    expenseCount,
    level: levelFromXp(xp).level,
  };
}

/* ------------------------------------------------------------------ */
/* Challenges                                                          */
/* ------------------------------------------------------------------ */

export type ChallengePeriod = 'daily' | 'weekly' | 'milestone';

export interface ChallengeDef {
  id: string;
  period: ChallengePeriod;
  title: string;
  description: string;
  xp: number;
  icon: string;
  progress(ctx: ProgressContext): [number, number];
}

export const SUSTAINABLE_LESSONS = ['sustainable-agriculture', 'prevention', 'safe-pest-management'];

export const CHALLENGES: ChallengeDef[] = [
  // Daily: small, optional nudges. Nothing is lost if skipped.
  { id: 'd-checkin', period: 'daily', title: 'Check on your plants', description: 'Record one growth update or observation today.', xp: 10, icon: 'eye', progress: (c) => [c.count('growth_logged', c.today), 1] },
  { id: 'd-care', period: 'daily', title: 'A little care', description: 'Complete a farming task or record a watering today.', xp: 10, icon: 'droplets', progress: (c) => [Math.min(1, c.count('task_completed', c.today) + c.count('watered', c.today)), 1] },
  { id: 'd-learn', period: 'daily', title: 'Learn something new', description: 'Finish one lesson in the Learn tab today.', xp: 10, icon: 'book-open', progress: (c) => [c.lessonsCompletedOn(c.today), 1] },
  // Weekly
  { id: 'w-water', period: 'weekly', title: 'Watering routine', description: 'Water your plants on 3 different days this week.', xp: 30, icon: 'droplets', progress: (c) => [c.distinctDays(['watered'], c.weekStart), 3] },
  { id: 'w-tasks', period: 'weekly', title: 'Steady grower', description: 'Complete 5 farming tasks this week.', xp: 30, icon: 'check-circle', progress: (c) => [c.count('task_completed', c.weekStart), 5] },
  { id: 'w-journal', period: 'weekly', title: 'Farm notes', description: 'Write 2 journal entries this week.', xp: 25, icon: 'notebook', progress: (c) => [c.count('journal_written', c.weekStart), 2] },
  { id: 'w-explore', period: 'weekly', title: 'Crop explorer', description: 'Discover 3 crops you have not opened before.', xp: 20, icon: 'compass', progress: (c) => [c.cropsViewedSince(c.weekStart), 3] },
  // Milestones
  { id: 'm-first-project', period: 'milestone', title: 'Start Your First Farming Project', description: 'Create a farm project in My Farm.', xp: 30, icon: 'home', progress: (c) => [c.count('project_created'), 1] },
  { id: 'm-first-seed', period: 'milestone', title: 'Plant Your First Seed', description: 'Add a crop to one of your farm projects.', xp: 30, icon: 'sprout', progress: (c) => [c.count('crop_planted'), 1] },
  { id: 'm-water-7', period: 'milestone', title: 'Water Your Plants for 7 Days', description: 'Record watering on 7 different days. They do not need to be in a row.', xp: 50, icon: 'droplets', progress: (c) => [c.distinctDays(['watered']), 7] },
  { id: 'm-explore-10', period: 'milestone', title: 'Explore 10 Different Crops', description: 'Open 10 crop guides in Explore.', xp: 40, icon: 'compass', progress: (c) => [c.cropsViewed, 10] },
  { id: 'm-learn-5', period: 'milestone', title: 'Learn 5 Farming Lessons', description: 'Complete 5 lessons in the Learn tab.', xp: 50, icon: 'graduation-cap', progress: (c) => [c.lessonsCompleted.size, 5] },
  { id: 'm-sustainable', period: 'milestone', title: 'Sustainable Grower', description: 'Complete the Sustainable Agriculture, Preventive Practices and Safe Pest Management lessons.', xp: 50, icon: 'recycle', progress: (c) => [SUSTAINABLE_LESSONS.filter((l) => c.lessonsCompleted.has(l)).length, SUSTAINABLE_LESSONS.length] },
  { id: 'm-maintain-30', period: 'milestone', title: 'Maintain a Plant for 30 Days', description: 'Keep logging growth for a planted crop 30 days after you added it.', xp: 80, icon: 'calendar-heart', progress: (c) => [c.maintainedPlant30 ? 1 : 0, 1] },
  { id: 'm-first-harvest', period: 'milestone', title: 'Complete Your First Harvest', description: 'Record a harvest in the Harvest tracker.', xp: 60, icon: 'wheat', progress: (c) => [c.count('harvest_recorded'), 1] },
  { id: 'm-first-veg', period: 'milestone', title: 'Grow Your First Vegetable', description: 'Record a harvest from a vegetable or leafy green you planted in a project.', xp: 60, icon: 'carrot', progress: (c) => [c.vegetableHarvests, 1] },
];

export function periodKey(def: ChallengeDef, ctx: { today: string; weekStart: string }): string {
  if (def.period === 'daily') return ctx.today;
  if (def.period === 'weekly') return ctx.weekStart;
  return 'once';
}

/* ------------------------------------------------------------------ */
/* Achievements                                                        */
/* ------------------------------------------------------------------ */

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  progress(ctx: ProgressContext, completedChallenges: Set<string>): [number, number];
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-seed', title: 'First Seed', description: 'Created your first farming project.', icon: 'sprout', color: '#72B85A', progress: (c) => [c.count('project_created'), 1] },
  { id: 'green-beginner', title: 'Green Beginner', description: 'Planted your first crop.', icon: 'leaf', color: '#2E8B57', progress: (c) => [c.count('crop_planted'), 1] },
  { id: 'plant-guardian', title: 'Plant Guardian', description: 'Completed 7 maintenance activities (tasks or waterings).', icon: 'shield', color: '#2B7BB9', progress: (c) => [c.count('task_completed') + c.count('watered'), 7] },
  { id: 'harvest-hero', title: 'Harvest Hero', description: 'Recorded your first harvest.', icon: 'wheat', color: '#D68910', progress: (c) => [c.count('harvest_recorded'), 1] },
  { id: 'young-farmer', title: 'Young Farmer', description: 'Managed 3 farming projects.', icon: 'tractor', color: '#174D32', progress: (c) => [c.count('project_created'), 3] },
  { id: 'farming-explorer', title: 'Farming Explorer', description: 'Completed 10 educational lessons.', icon: 'graduation-cap', color: '#6C5CE7', progress: (c) => [c.lessonsCompleted.size, 10] },
  { id: 'sustainable-grower', title: 'Sustainable Grower', description: 'Completed the Sustainable Grower challenge.', icon: 'recycle', color: '#16A085', progress: (_c, done) => [done.has('m-sustainable') ? 1 : 0, 1] },
  { id: 'curious-mind', title: 'Curious Mind', description: 'Explored 10 different crop guides.', icon: 'compass', color: '#E67E22', progress: (c) => [c.cropsViewed, 10] },
  { id: 'journal-keeper', title: 'Journal Keeper', description: 'Wrote 10 farming journal entries.', icon: 'notebook-pen', color: '#8B6848', progress: (c) => [c.count('journal_written'), 10] },
  { id: 'green-thumb', title: 'Green Thumb', description: 'Planted 5 different crops.', icon: 'flower', color: '#27AE60', progress: (c) => [c.distinctCropsPlanted, 5] },
  { id: 'agripreneur', title: 'Agripreneur', description: 'Recorded both an expense and a revenue.', icon: 'wallet', color: '#C0392B', progress: (c) => [(c.expenseCount > 0 ? 1 : 0) + (c.revenueCount > 0 ? 1 : 0), 2] },
  { id: 'dedicated-grower', title: 'Dedicated Grower', description: 'Kept a plant growing and logged for 30 days.', icon: 'calendar-heart', color: '#9B59B6', progress: (c) => [c.maintainedPlant30 ? 1 : 0, 1] },
  { id: 'rising-star', title: 'Rising Star', description: 'Reached level 5.', icon: 'star', color: '#F1C40F', progress: (c) => [Math.min(c.level, 5), 5] },
];

/* ------------------------------------------------------------------ */
/* Evaluation                                                          */
/* ------------------------------------------------------------------ */

let chain: Promise<unknown> = Promise.resolve();
let pending = false;

/** Debounced, serialized evaluation after any activity. */
export function scheduleEvaluation(): void {
  if (pending) return;
  pending = true;
  chain = chain
    .then(() => new Promise((r) => setTimeout(r, 30)))
    .then(() => {
      pending = false;
      return evaluateProgress();
    })
    .catch(() => {
      pending = false;
    });
}

export async function waitForEvaluation(): Promise<void> {
  await chain;
}

export async function evaluateProgress(silent = false): Promise<{ challenges: string[]; achievements: string[] }> {
  const result = { challenges: [] as string[], achievements: [] as string[] };
  // Loop because unlocking can award XP that unlocks a level-based badge.
  for (let pass = 0; pass < 3; pass++) {
    const ctx = await buildContext();
    let changed = false;

    for (const def of CHALLENGES) {
      const [cur, target] = def.progress(ctx);
      if (cur < target) continue;
      const pk = periodKey(def, ctx);
      const id = `${def.id}:${pk}`;
      if (await db.challengeCompletions.get(id)) continue;
      await db.challengeCompletions.put({ id, challengeId: def.id, periodKey: pk, completedAt: Date.now() });
      await db.activities
        .add({ id: uid('act_'), key: `challenge:${id}`, type: 'challenge_completed', refId: def.id, label: def.title, xp: def.xp, at: Date.now(), day: ctx.today })
        .catch(() => undefined);
      result.challenges.push(def.title);
      if (!silent) toast('Challenge complete!', `${def.title} · +${def.xp} XP`, 'celebrate');
      changed = true;
    }

    const doneChallenges = new Set((await db.challengeCompletions.toArray()).map((c) => c.challengeId));
    const unlocked = new Set((await db.achievements.toArray()).map((a) => a.achievementId));
    for (const def of ACHIEVEMENTS) {
      if (unlocked.has(def.id)) continue;
      const [cur, target] = def.progress(ctx, doneChallenges);
      if (cur < target) continue;
      await db.achievements.put({ achievementId: def.id, unlockedAt: Date.now() });
      await db.activities
        .add({ id: uid('act_'), key: `achievement:${def.id}`, type: 'achievement_unlocked', refId: def.id, label: def.title, xp: XP_RULES.achievement_unlocked.xp, at: Date.now(), day: ctx.today })
        .catch(() => undefined);
      result.achievements.push(def.title);
      if (!silent) toast('Badge earned!', `${def.title}: ${def.description}`, 'celebrate');
      changed = true;
    }
    if (!changed) break;
  }
  return result;
}
