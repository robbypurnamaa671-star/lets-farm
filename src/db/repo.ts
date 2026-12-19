import { db } from './db';
import type {
  Crop,
  FarmExpense,
  FarmProject,
  FarmRevenue,
  FarmingTask,
  GrowthRecord,
  GrowthStage,
  HarvestRecord,
  JournalEntry,
  PlantedCrop,
  Repeat,
  WateringLog,
} from './types';
import { uid, notificationIdFrom } from '../lib/id';
import { addDays, today } from '../lib/dates';
import { logActivity, scheduleEvaluation } from '../lib/progress';
import { cancelTaskReminder, syncTaskReminder } from '../lib/notifications';
import { harvestRevenue, roundMoney } from '../lib/finance';
import { findCrop } from '../content/crops';
import { STAGE_LABEL } from '../lib/stages';

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

export class ValidationError extends Error {}

function requireText(v: string, field: string, max = 200): string {
  const t = (v ?? '').trim();
  if (!t) throw new ValidationError(`${field} is required.`);
  if (t.length > max) throw new ValidationError(`${field} is too long (max ${max} characters).`);
  return t;
}

function nonNegative(n: number, field: string): number {
  if (!Number.isFinite(n) || n < 0) throw new ValidationError(`${field} must be zero or more.`);
  return n;
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export async function setDisplayName(name: string) {
  const now = Date.now();
  const existing = await db.profile.get('me');
  await db.profile.put({ id: 'me', displayName: name.trim().slice(0, 40), createdAt: existing?.createdAt ?? now, updatedAt: now });
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export const PROJECT_COLORS = ['#2E8B57', '#72B85A', '#8B6848', '#D68910', '#2B7BB9', '#C0392B', '#6C5CE7', '#16A085'];

export type ProjectInput = Pick<FarmProject, 'name' | 'type' | 'location' | 'area' | 'areaUnit' | 'status' | 'startDate' | 'notes' | 'coverPhotoId' | 'color'>;

export async function saveProject(input: ProjectInput, id?: string): Promise<string> {
  const name = requireText(input.name, 'Farm name', 60);
  if (input.area != null) nonNegative(input.area, 'Area');
  const now = Date.now();
  if (id) {
    const existing = await db.projects.get(id);
    if (!existing) throw new ValidationError('This project no longer exists.');
    await db.projects.put({ ...existing, ...input, name, updatedAt: now });
    if (existing.coverPhotoId && existing.coverPhotoId !== input.coverPhotoId) await db.photos.delete(existing.coverPhotoId);
    return id;
  }
  const newId = uid('prj_');
  await db.projects.add({ ...input, name, id: newId, createdAt: now, updatedAt: now });
  await logActivity('project_created', `project:${newId}`, newId, `Started “${name}”`);
  return newId;
}

export async function projectDeletionImpact(projectId: string) {
  const [plantings, tasks, growth, watering, journal, harvests, expenses, revenues] = await Promise.all([
    db.plantings.where('projectId').equals(projectId).count(),
    db.tasks.where('projectId').equals(projectId).count(),
    db.growth.where('projectId').equals(projectId).count(),
    db.watering.where('projectId').equals(projectId).count(),
    db.journal.where('projectId').equals(projectId).count(),
    db.harvests.where('projectId').equals(projectId).count(),
    db.expenses.where('projectId').equals(projectId).count(),
    db.revenues.where('projectId').equals(projectId).count(),
  ]);
  return { plantings, tasks, growth, watering, journal, harvests, expenses, revenues };
}

/**
 * Deletes a project with its crops, growth records, tasks and watering logs.
 * Journal entries, harvests and money records are either deleted too
 * (`deleteRecords`) or kept and unlinked so finances stay complete.
 */
export async function deleteProject(projectId: string, deleteRecords: boolean) {
  const tasks = await db.tasks.where('projectId').equals(projectId).toArray();
  await db.transaction('rw', [db.projects, db.plantings, db.growth, db.tasks, db.watering, db.journal, db.harvests, db.expenses, db.revenues, db.photos], async () => {
    const project = await db.projects.get(projectId);
    const growth = await db.growth.where('projectId').equals(projectId).toArray();
    const photoIds = growth.flatMap((g) => g.photoIds);
    if (project?.coverPhotoId) photoIds.push(project.coverPhotoId);

    await db.plantings.where('projectId').equals(projectId).delete();
    await db.growth.where('projectId').equals(projectId).delete();
    await db.tasks.where('projectId').equals(projectId).delete();
    await db.watering.where('projectId').equals(projectId).delete();

    if (deleteRecords) {
      const journal = await db.journal.where('projectId').equals(projectId).toArray();
      photoIds.push(...journal.flatMap((j) => j.photoIds));
      await db.journal.where('projectId').equals(projectId).delete();
      await db.harvests.where('projectId').equals(projectId).delete();
      await db.expenses.where('projectId').equals(projectId).delete();
      await db.revenues.where('projectId').equals(projectId).delete();
    } else {
      await db.journal.where('projectId').equals(projectId).modify({ projectId: null, plantingId: null });
      await db.harvests.where('projectId').equals(projectId).modify({ projectId: null, plantingId: null });
      await db.expenses.where('projectId').equals(projectId).modify({ projectId: null });
      await db.revenues.where('projectId').equals(projectId).modify({ projectId: null });
    }
    if (photoIds.length) await db.photos.bulkDelete(photoIds);
    await db.projects.delete(projectId);
  });
  await Promise.all(tasks.map((t) => cancelTaskReminder(t)));
}

/* ------------------------------------------------------------------ */
/* Plantings and growth                                                */
/* ------------------------------------------------------------------ */

export type PlantingInput = Pick<PlantedCrop, 'cropId' | 'cropName' | 'variety' | 'plantingDate' | 'quantity' | 'stage' | 'expectedHarvestDate' | 'notes'>;

export function defaultExpectedHarvest(cropId: string | null, plantingDate: string, customCrop?: Crop): string | null {
  const crop = findCrop(cropId) ?? customCrop;
  if (!crop) return null;
  return addDays(plantingDate, Math.round((crop.harvestDays[0] + crop.harvestDays[1]) / 2));
}

export async function addPlanting(projectId: string, input: PlantingInput): Promise<string> {
  const cropName = requireText(input.cropName, 'Crop', 60);
  if (!Number.isInteger(input.quantity) || input.quantity < 1) throw new ValidationError('Number of plants must be at least 1.');
  const project = await db.projects.get(projectId);
  if (!project) throw new ValidationError('Choose a farm project first.');
  const now = Date.now();
  const id = uid('pl_');
  await db.transaction('rw', [db.plantings, db.growth, db.projects], async () => {
    await db.plantings.add({ ...input, cropName, id, projectId, lost: 0, status: 'growing', createdAt: now, updatedAt: now });
    await db.growth.add({
      id: uid('gr_'),
      plantingId: id,
      projectId,
      date: input.plantingDate,
      kind: 'stage',
      stage: input.stage,
      heightCm: null,
      lostCount: null,
      note: `Started at ${STAGE_LABEL[input.stage]} with ${input.quantity} plant${input.quantity === 1 ? '' : 's'}.`,
      photoIds: [],
      createdAt: now,
    });
    if (project.status === 'planning') await db.projects.update(projectId, { status: 'active', updatedAt: now });
  });
  await logActivity('crop_planted', `planting:${id}`, id, `Planted ${cropName}`);
  return id;
}

export async function updatePlanting(id: string, patch: Partial<PlantingInput & Pick<PlantedCrop, 'status'>>) {
  const p = await db.plantings.get(id);
  if (!p) throw new ValidationError('This crop no longer exists.');
  if (patch.cropName !== undefined) patch.cropName = requireText(patch.cropName, 'Crop', 60);
  if (patch.quantity !== undefined && (!Number.isInteger(patch.quantity) || patch.quantity < 1)) {
    throw new ValidationError('Number of plants must be at least 1.');
  }
  if (patch.quantity !== undefined && patch.quantity < p.lost) {
    throw new ValidationError(`You already recorded ${p.lost} lost plants, so the total cannot be lower than that.`);
  }
  await db.plantings.update(id, { ...patch, updatedAt: Date.now() });
}

export type GrowthInput = Pick<GrowthRecord, 'date' | 'kind' | 'stage' | 'heightCm' | 'lostCount' | 'note' | 'photoIds'>;

export async function addGrowthRecord(plantingId: string, input: GrowthInput): Promise<string> {
  const p = await db.plantings.get(plantingId);
  if (!p) throw new ValidationError('This crop no longer exists.');
  if (input.heightCm != null) nonNegative(input.heightCm, 'Height');
  const alive = p.quantity - p.lost;
  if (input.kind === 'loss') {
    const n = input.lostCount ?? 0;
    if (!Number.isInteger(n) || n < 1) throw new ValidationError('Enter how many plants were lost.');
    if (n > alive) throw new ValidationError(`Only ${alive} plant${alive === 1 ? ' is' : 's are'} still growing.`);
  }
  if (input.kind === 'observation' && !input.note.trim() && !input.photoIds.length && input.heightCm == null) {
    throw new ValidationError('Add a note, a height or a photo.');
  }
  const id = uid('gr_');
  const now = Date.now();
  await db.transaction('rw', [db.growth, db.plantings], async () => {
    await db.growth.add({ ...input, note: input.note.trim(), id, plantingId, projectId: p.projectId, createdAt: now });
    const patch: Partial<PlantedCrop> = { updatedAt: now };
    if (input.kind === 'stage' && input.stage) {
      patch.stage = input.stage;
      if (input.stage === 'completed' && p.status === 'growing') patch.status = 'completed';
      if (input.stage !== 'completed' && p.status === 'completed') patch.status = 'growing';
    }
    if (input.kind === 'loss' && input.lostCount) {
      patch.lost = p.lost + input.lostCount;
      if (patch.lost >= p.quantity) patch.status = 'failed';
    }
    await db.plantings.update(plantingId, patch);
  });
  await logActivity('growth_logged', `growth:${id}`, plantingId, `Updated ${p.cropName}`);
  return id;
}

export async function deleteGrowthRecord(id: string) {
  const g = await db.growth.get(id);
  if (!g) return;
  await db.transaction('rw', [db.growth, db.plantings, db.photos], async () => {
    const p = await db.plantings.get(g.plantingId);
    if (p && g.kind === 'loss' && g.lostCount) {
      const lost = Math.max(0, p.lost - g.lostCount);
      await db.plantings.update(p.id, { lost, status: p.status === 'failed' && lost < p.quantity ? 'growing' : p.status, updatedAt: Date.now() });
    }
    if (g.photoIds.length) await db.photos.bulkDelete(g.photoIds);
    await db.growth.delete(id);
    // Keep the planting's current stage in sync with the latest remaining stage record.
    if (p && g.kind === 'stage') {
      const remaining = await db.growth.where('plantingId').equals(p.id).filter((r) => r.kind === 'stage' && !!r.stage).sortBy('date');
      const last = remaining[remaining.length - 1];
      if (last?.stage) await db.plantings.update(p.id, { stage: last.stage });
    }
  });
}

export async function deletePlanting(id: string) {
  const tasks = await db.tasks.where('plantingId').equals(id).toArray();
  await db.transaction('rw', [db.plantings, db.growth, db.tasks, db.watering, db.journal, db.harvests, db.photos], async () => {
    const growth = await db.growth.where('plantingId').equals(id).toArray();
    const photoIds = growth.flatMap((g) => g.photoIds);
    if (photoIds.length) await db.photos.bulkDelete(photoIds);
    await db.growth.where('plantingId').equals(id).delete();
    await db.tasks.where('plantingId').equals(id).delete();
    await db.watering.where('plantingId').equals(id).modify({ plantingId: null });
    await db.journal.where('plantingId').equals(id).modify({ plantingId: null });
    await db.harvests.where('plantingId').equals(id).modify({ plantingId: null });
    await db.plantings.delete(id);
  });
  await Promise.all(tasks.map((t) => cancelTaskReminder(t)));
}

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

export type TaskInput = Pick<FarmingTask, 'title' | 'description' | 'type' | 'projectId' | 'plantingId' | 'dueDate' | 'reminderTime' | 'reminder' | 'priority' | 'repeat'>;

const REPEAT_DAYS: Record<Repeat, number> = { none: 0, daily: 1, every2: 2, every3: 3, weekly: 7 };

export async function saveTask(input: TaskInput, id?: string): Promise<string> {
  const title = requireText(input.title, 'Task title', 80);
  const now = Date.now();
  let task: FarmingTask;
  if (id) {
    const existing = await db.tasks.get(id);
    if (!existing) throw new ValidationError('This task no longer exists.');
    task = { ...existing, ...input, title, updatedAt: now };
  } else {
    const newId = uid('tsk_');
    task = { ...input, title, id: newId, notificationId: notificationIdFrom(newId), completedAt: null, createdAt: now, updatedAt: now };
  }
  await db.tasks.put(task);
  await syncTaskReminder(task);
  return task.id;
}

/** Completes or re-opens a task. Completing a repeating task schedules the next one. */
export async function setTaskDone(id: string, done: boolean): Promise<string | null> {
  const task = await db.tasks.get(id);
  if (!task) return null;
  const now = Date.now();
  let nextId: string | null = null;
  if (done && !task.completedAt) {
    await db.tasks.update(id, { completedAt: now, updatedAt: now });
    await cancelTaskReminder(task);
    await logActivity('task_completed', `task:${id}`, id, `Completed “${task.title}”`);
    if (task.type === 'water') {
      await addWatering({ projectId: task.projectId, plantingId: task.plantingId, date: today(), liters: null, note: `From task: ${task.title}` });
    }
    const step = REPEAT_DAYS[task.repeat];
    if (step > 0) {
      // Next occurrence is based on the later of the due date and today, so overdue repeats don't pile up.
      const base = task.dueDate > today() ? task.dueDate : today();
      const existingNext = await db.tasks
        .where('dueDate')
        .equals(addDays(base, step))
        .filter((t) => !t.completedAt && t.title === task.title && t.projectId === task.projectId && t.plantingId === task.plantingId)
        .first();
      if (!existingNext) {
        nextId = await saveTask({
          title: task.title,
          description: task.description,
          type: task.type,
          projectId: task.projectId,
          plantingId: task.plantingId,
          dueDate: addDays(base, step),
          reminderTime: task.reminderTime,
          reminder: task.reminder,
          priority: task.priority,
          repeat: task.repeat,
        });
      }
    }
  } else if (!done && task.completedAt) {
    const reopened = { ...task, completedAt: null, updatedAt: now };
    await db.tasks.put(reopened);
    await syncTaskReminder(reopened);
  }
  return nextId;
}

export async function deleteTask(id: string) {
  const task = await db.tasks.get(id);
  if (!task) return;
  await db.tasks.delete(id);
  await cancelTaskReminder(task);
}

/* ------------------------------------------------------------------ */
/* Watering                                                            */
/* ------------------------------------------------------------------ */

export async function addWatering(input: Omit<WateringLog, 'id' | 'createdAt'>): Promise<string> {
  if (input.liters != null) nonNegative(input.liters, 'Water amount');
  const id = uid('wat_');
  await db.watering.add({ ...input, note: input.note.trim(), id, createdAt: Date.now() });
  // One watering activity per calendar day: watering three times today still counts as one day of care.
  await logActivity('watered', `watered:${input.date}`, id, 'Watered plants');
  return id;
}

export async function deleteWatering(id: string) {
  await db.watering.delete(id);
}

/* ------------------------------------------------------------------ */
/* Lessons                                                             */
/* ------------------------------------------------------------------ */

export async function setLessonProgress(lessonId: string, progress: number) {
  const existing = await db.lessonProgress.get(lessonId);
  const p = Math.max(existing?.progress ?? 0, Math.min(1, Math.max(0, progress)));
  if (existing && existing.progress >= p) return;
  await db.lessonProgress.put({
    lessonId,
    status: existing?.status === 'completed' ? 'completed' : 'in_progress',
    progress: p,
    bookmarked: existing?.bookmarked ?? false,
    completedAt: existing?.completedAt ?? null,
    updatedAt: Date.now(),
  });
}

export async function completeLesson(lessonId: string, title: string) {
  const existing = await db.lessonProgress.get(lessonId);
  if (existing?.status === 'completed') return;
  const now = Date.now();
  await db.lessonProgress.put({ lessonId, status: 'completed', progress: 1, bookmarked: existing?.bookmarked ?? false, completedAt: now, updatedAt: now });
  await logActivity('lesson_completed', `lesson:${lessonId}`, lessonId, `Finished “${title}”`);
}

export async function toggleBookmark(lessonId: string) {
  const existing = await db.lessonProgress.get(lessonId);
  await db.lessonProgress.put({
    lessonId,
    status: existing?.status ?? 'not_started',
    progress: existing?.progress ?? 0,
    bookmarked: !existing?.bookmarked,
    completedAt: existing?.completedAt ?? null,
    updatedAt: Date.now(),
  });
}

/* ------------------------------------------------------------------ */
/* Crops: favourites, views, custom crops                              */
/* ------------------------------------------------------------------ */

export async function toggleFavorite(cropId: string): Promise<boolean> {
  const existing = await db.favorites.get(cropId);
  if (existing) {
    await db.favorites.delete(cropId);
    return false;
  }
  await db.favorites.put({ cropId, createdAt: Date.now() });
  return true;
}

export async function markCropViewed(cropId: string) {
  if (await db.cropViews.get(cropId)) return;
  await db.cropViews.put({ cropId, firstViewedAt: Date.now() });
  scheduleEvaluation();
}

export async function saveCustomCrop(crop: Crop): Promise<string> {
  requireText(crop.name, 'Crop name', 60);
  if (crop.harvestDays[0] < 1 || crop.harvestDays[1] < crop.harvestDays[0]) {
    throw new ValidationError('Days to harvest: the maximum must be at least the minimum.');
  }
  const id = crop.id || uid('crop_');
  await db.crops.put({ ...crop, id, isCustom: true });
  return id;
}

export async function deleteCustomCrop(id: string) {
  const c = await db.crops.get(id);
  if (!c?.isCustom) return;
  await db.transaction('rw', [db.crops, db.favorites], async () => {
    await db.crops.delete(id);
    await db.favorites.delete(id);
  });
}

/* ------------------------------------------------------------------ */
/* Journal                                                             */
/* ------------------------------------------------------------------ */

export type JournalInput = Pick<JournalEntry, 'date' | 'title' | 'body' | 'kind' | 'weather' | 'projectId' | 'plantingId' | 'photoIds'>;

export async function saveJournal(input: JournalInput, id?: string): Promise<string> {
  const title = requireText(input.title, 'Title', 100);
  const now = Date.now();
  if (id) {
    const existing = await db.journal.get(id);
    if (!existing) throw new ValidationError('This entry no longer exists.');
    const removed = existing.photoIds.filter((p) => !input.photoIds.includes(p));
    await db.transaction('rw', [db.journal, db.photos], async () => {
      await db.journal.put({ ...existing, ...input, title, updatedAt: now });
      if (removed.length) await db.photos.bulkDelete(removed);
    });
    return id;
  }
  const newId = uid('jr_');
  await db.journal.add({ ...input, title, id: newId, createdAt: now, updatedAt: now });
  await logActivity('journal_written', `journal:${newId}`, newId, `Wrote “${title}”`);
  return newId;
}

export async function deleteJournal(id: string) {
  const j = await db.journal.get(id);
  if (!j) return;
  await db.transaction('rw', [db.journal, db.photos], async () => {
    if (j.photoIds.length) await db.photos.bulkDelete(j.photoIds);
    await db.journal.delete(id);
  });
}

/* ------------------------------------------------------------------ */
/* Finance                                                             */
/* ------------------------------------------------------------------ */

export type ExpenseInput = Pick<FarmExpense, 'projectId' | 'date' | 'category' | 'description' | 'amount' | 'isInvestment'>;

export async function saveExpense(input: ExpenseInput, id?: string): Promise<string> {
  const amount = roundMoney(nonNegative(input.amount, 'Amount'));
  if (amount <= 0) throw new ValidationError('Amount must be more than zero.');
  const description = (input.description ?? '').trim().slice(0, 120);
  const now = Date.now();
  if (id) {
    const existing = await db.expenses.get(id);
    if (!existing) throw new ValidationError('This expense no longer exists.');
    await db.expenses.put({ ...existing, ...input, amount, description, updatedAt: now });
    return id;
  }
  const newId = uid('exp_');
  await db.expenses.add({ ...input, amount, description, id: newId, createdAt: now, updatedAt: now });
  await logActivity('expense_recorded', `expense:${newId}`, newId, `Recorded an expense`);
  return newId;
}

export async function deleteExpense(id: string) {
  await db.expenses.delete(id);
}

export type RevenueInput = Pick<FarmRevenue, 'projectId' | 'date' | 'description' | 'amount'>;

export async function saveRevenue(input: RevenueInput, id?: string): Promise<string> {
  const amount = roundMoney(nonNegative(input.amount, 'Amount'));
  if (amount <= 0) throw new ValidationError('Amount must be more than zero.');
  const description = requireText(input.description, 'Description', 120);
  const now = Date.now();
  if (id) {
    const existing = await db.revenues.get(id);
    if (!existing) throw new ValidationError('This record no longer exists.');
    if (existing.harvestId) throw new ValidationError('This income comes from a harvest. Edit the harvest instead.');
    await db.revenues.put({ ...existing, ...input, amount, description, updatedAt: now });
    return id;
  }
  const newId = uid('rev_');
  await db.revenues.add({ ...input, amount, description, harvestId: null, id: newId, createdAt: now, updatedAt: now });
  return newId;
}

export async function deleteRevenue(id: string) {
  const r = await db.revenues.get(id);
  if (r?.harvestId) throw new ValidationError('This income comes from a harvest. Delete or edit the harvest instead.');
  await db.revenues.delete(id);
}

/* ------------------------------------------------------------------ */
/* Harvests (kept in sync with their sale revenue)                     */
/* ------------------------------------------------------------------ */

export type HarvestInput = Pick<HarvestRecord, 'projectId' | 'plantingId' | 'cropName' | 'date' | 'quantity' | 'unit' | 'customUnit' | 'quality' | 'soldQuantity' | 'pricePerUnit' | 'notes'>;

export async function saveHarvest(input: HarvestInput, id?: string, markPlantingHarvested = false): Promise<string> {
  const cropName = requireText(input.cropName, 'Crop name', 60);
  if (!(input.quantity > 0)) throw new ValidationError('Harvest quantity must be more than zero.');
  if (input.unit === 'custom' && !input.customUnit.trim()) throw new ValidationError('Enter your custom unit.');
  if (input.soldQuantity != null) {
    nonNegative(input.soldQuantity, 'Quantity sold');
    if (input.soldQuantity > input.quantity) throw new ValidationError('You cannot sell more than you harvested.');
  }
  if (input.pricePerUnit != null) nonNegative(input.pricePerUnit, 'Price');
  const now = Date.now();
  const harvestId = id ?? uid('hv_');
  const revenueAmount = harvestRevenue(input);

  await db.transaction('rw', [db.harvests, db.revenues, db.plantings, db.growth], async () => {
    const existing = id ? await db.harvests.get(id) : undefined;
    if (id && !existing) throw new ValidationError('This harvest no longer exists.');
    const record: HarvestRecord = {
      ...input,
      cropName,
      id: harvestId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await db.harvests.put(record);

    const linked = await db.revenues.where('harvestId').equals(harvestId).first();
    if (revenueAmount > 0) {
      const unit = input.unit === 'custom' ? input.customUnit.trim() : input.unit;
      const rev: FarmRevenue = {
        id: linked?.id ?? uid('rev_'),
        projectId: input.projectId,
        date: input.date,
        description: `Sold ${input.soldQuantity} ${unit} ${cropName}`,
        amount: revenueAmount,
        harvestId,
        createdAt: linked?.createdAt ?? now,
        updatedAt: now,
      };
      await db.revenues.put(rev);
    } else if (linked) {
      await db.revenues.delete(linked.id);
    }

    if (markPlantingHarvested && input.plantingId) {
      const p = await db.plantings.get(input.plantingId);
      if (p && p.status === 'growing' && p.stage !== 'harvesting' && p.stage !== 'completed') {
        await db.plantings.update(p.id, { stage: 'harvesting', updatedAt: now });
        await db.growth.add({
          id: uid('gr_'),
          plantingId: p.id,
          projectId: p.projectId,
          date: input.date < p.plantingDate ? p.plantingDate : input.date,
          kind: 'stage',
          stage: 'harvesting',
          heightCm: null,
          lostCount: null,
          note: 'Harvest recorded.',
          photoIds: [],
          createdAt: now,
        });
      }
    }
  });
  if (!id) await logActivity('harvest_recorded', `harvest:${harvestId}`, harvestId, `Harvested ${cropName}`);
  return harvestId;
}

export async function deleteHarvest(id: string) {
  await db.transaction('rw', [db.harvests, db.revenues], async () => {
    await db.revenues.where('harvestId').equals(id).delete();
    await db.harvests.delete(id);
  });
}

/* ------------------------------------------------------------------ */
/* Photos                                                              */
/* ------------------------------------------------------------------ */

export async function deletePhotos(ids: string[]) {
  if (ids.length) await db.photos.bulkDelete(ids);
}

export type { GrowthStage };
