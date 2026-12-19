import { beforeEach, describe, expect, it } from 'vitest';
import { db, resetDbInstance } from '../src/db/db';
import { initDatabase } from '../src/db/init';
import * as repo from '../src/db/repo';
import { evaluateProgress, levelFromXp, totalXp, waitForEvaluation } from '../src/lib/progress';
import { createBackup, parseBackup, restoreBackup, BackupError } from '../src/lib/backup';
import { summarizeFinance } from '../src/lib/finance';
import { today, addDays } from '../src/lib/dates';
import { CROPS } from '../src/content/crops';
import { LESSONS } from '../src/content/lessons';

let n = 0;
beforeEach(async () => {
  resetDbInstance(`test-${++n}-${Math.random()}`);
  await initDatabase();
});

async function newProject(name = 'My Backyard Garden') {
  return repo.saveProject({ name, type: 'backyard', location: 'Back yard', area: 4, areaUnit: 'm2', status: 'planning', startDate: today(), notes: '', coverPhotoId: null, color: '#2E8B57' });
}

async function plant(projectId: string, cropId = 'chili', quantity = 5) {
  const crop = CROPS.find((c) => c.id === cropId)!;
  return repo.addPlanting(projectId, { cropId, cropName: crop.name, variety: '', plantingDate: today(), quantity, stage: 'seed_prep', expectedHarvestDate: repo.defaultExpectedHarvest(cropId, today()), notes: '' });
}

describe('database initialisation', () => {
  it('seeds content once and keeps custom crops on refresh', async () => {
    expect(await db.crops.count()).toBe(CROPS.length);
    expect(await db.lessons.count()).toBe(LESSONS.length);
    await repo.saveCustomCrop({ ...CROPS[0], id: '', name: 'Okra', isCustom: true });
    await db.meta.put({ key: 'contentVersion', value: 0 }); // simulate an app update with new content
    await initDatabase();
    expect(await db.crops.count()).toBe(CROPS.length + 1);
    expect(await db.crops.filter((c) => c.name === 'Okra').count()).toBe(1);
  });
});

describe('projects and plantings', () => {
  it('creates a project, plants a crop and activates the project', async () => {
    const pid = await newProject();
    const plid = await plant(pid);
    const p = await db.projects.get(pid);
    expect(p?.status).toBe('active');
    const pl = await db.plantings.get(plid);
    expect(pl?.stage).toBe('seed_prep');
    expect(pl?.expectedHarvestDate).toBe(addDays(today(), 125)); // midpoint of 100–150
    expect(await db.growth.where('plantingId').equals(plid).count()).toBe(1);
  });

  it('validates input', async () => {
    await expect(newProject('   ')).rejects.toThrow(/required/);
    const pid = await newProject();
    await expect(plant(pid, 'chili', 0)).rejects.toThrow(/at least 1/);
  });

  it('tracks stages and losses consistently', async () => {
    const pid = await newProject();
    const plid = await plant(pid, 'tomato', 4);
    await repo.addGrowthRecord(plid, { date: today(), kind: 'stage', stage: 'germination', heightCm: null, lostCount: null, note: '', photoIds: [] });
    expect((await db.plantings.get(plid))?.stage).toBe('germination');
    await expect(repo.addGrowthRecord(plid, { date: today(), kind: 'loss', stage: null, heightCm: null, lostCount: 5, note: '', photoIds: [] })).rejects.toThrow(/Only 4/);
    const lossId = await repo.addGrowthRecord(plid, { date: today(), kind: 'loss', stage: null, heightCm: null, lostCount: 4, note: 'rain', photoIds: [] });
    expect((await db.plantings.get(plid))?.status).toBe('failed');
    await repo.deleteGrowthRecord(lossId);
    const after = await db.plantings.get(plid);
    expect(after?.lost).toBe(0);
    expect(after?.status).toBe('growing');
    await expect(repo.updatePlanting(plid, { quantity: 0 })).rejects.toThrow();
  });
});

describe('harvests keep revenue in sync', () => {
  it('creates, updates and removes the linked revenue', async () => {
    const pid = await newProject();
    const plid = await plant(pid);
    const base = { projectId: pid, plantingId: plid, cropName: 'Chili', date: today(), quantity: 3, unit: 'kg' as const, customUnit: '', quality: 'good' as const, notes: '' };
    const hid = await repo.saveHarvest({ ...base, soldQuantity: 2, pricePerUnit: 40_000 }, undefined, true);
    let revs = await db.revenues.where('harvestId').equals(hid).toArray();
    expect(revs).toHaveLength(1);
    expect(revs[0].amount).toBe(80_000);
    await repo.saveHarvest({ ...base, soldQuantity: 3, pricePerUnit: 50_000 }, hid);
    revs = await db.revenues.where('harvestId').equals(hid).toArray();
    expect(revs).toHaveLength(1);
    expect(revs[0].amount).toBe(150_000);
    await expect(repo.deleteRevenue(revs[0].id)).rejects.toThrow(/harvest/);
    await expect(repo.saveHarvest({ ...base, soldQuantity: 10, pricePerUnit: 1 }, hid)).rejects.toThrow(/more than you harvested/);
    await repo.saveHarvest({ ...base, soldQuantity: null, pricePerUnit: null }, hid);
    expect(await db.revenues.count()).toBe(0);
    await repo.saveHarvest({ ...base, soldQuantity: 1, pricePerUnit: 10_000 }, hid);
    await repo.deleteHarvest(hid);
    expect(await db.revenues.count()).toBe(0);
    expect((await db.plantings.get(plid))?.stage).toBe('harvesting');
  });

  it('matches the finance example end to end', async () => {
    const pid = await newProject();
    await repo.saveExpense({ projectId: pid, date: today(), category: 'equipment', description: 'Rack', amount: 500_000, isInvestment: true });
    await repo.saveExpense({ projectId: pid, date: today(), category: 'seeds', description: '', amount: 300_000, isInvestment: false });
    await repo.saveRevenue({ projectId: pid, date: today(), description: 'Sales', amount: 1_000_000 });
    const s = summarizeFinance(await db.expenses.toArray(), await db.revenues.toArray());
    expect(s.net).toBe(200_000);
    await expect(repo.saveExpense({ projectId: pid, date: today(), category: 'seeds', description: '', amount: -1, isInvestment: false })).rejects.toThrow();
  });
});

describe('project deletion', () => {
  it('cascades plantings and keeps money records unless asked', async () => {
    const pid = await newProject();
    const plid = await plant(pid);
    await repo.saveTask({ title: 'Water', description: '', type: 'water', projectId: pid, plantingId: plid, dueDate: today(), reminderTime: null, reminder: false, priority: 'normal', repeat: 'none' });
    await repo.saveExpense({ projectId: pid, date: today(), category: 'seeds', description: '', amount: 10_000, isInvestment: false });
    await repo.saveJournal({ date: today(), title: 'Note', body: '', kind: 'observation', weather: '', projectId: pid, plantingId: plid, photoIds: [] });
    await repo.deleteProject(pid, false);
    expect(await db.projects.count()).toBe(0);
    expect(await db.plantings.count()).toBe(0);
    expect(await db.tasks.count()).toBe(0);
    expect(await db.growth.count()).toBe(0);
    const exp = await db.expenses.toArray();
    expect(exp).toHaveLength(1);
    expect(exp[0].projectId).toBeNull();
    expect((await db.journal.toArray())[0].plantingId).toBeNull();

    const pid2 = await newProject('Second');
    await repo.saveExpense({ projectId: pid2, date: today(), category: 'seeds', description: '', amount: 5, isInvestment: false });
    await repo.deleteProject(pid2, true);
    expect(await db.expenses.count()).toBe(1);
  });
});

describe('tasks', () => {
  it('completing a repeating watering task logs watering and schedules the next one once', async () => {
    const id = await repo.saveTask({ title: 'Water chili', description: '', type: 'water', projectId: null, plantingId: null, dueDate: today(), reminderTime: '07:00', reminder: true, priority: 'normal', repeat: 'every2' });
    const next = await repo.setTaskDone(id, true);
    expect(next).toBeTruthy();
    expect((await db.tasks.get(next!))?.dueDate).toBe(addDays(today(), 2));
    expect(await db.watering.count()).toBe(1);
    // Toggling back and forth must not create duplicates or extra XP.
    await repo.setTaskDone(id, false);
    await repo.setTaskDone(id, true);
    expect(await db.tasks.count()).toBe(2);
    expect(await db.activities.where('type').equals('task_completed').count()).toBe(1);
  });
});

describe('gamification is based on real activity', () => {
  it('awards XP once per action and unlocks badges', async () => {
    const pid = await newProject();
    await plant(pid);
    await waitForEvaluation();
    await evaluateProgress(true);
    const ach = (await db.achievements.toArray()).map((a) => a.achievementId);
    expect(ach).toContain('first-seed');
    expect(ach).toContain('green-beginner');
    const xp = await totalXp();
    expect(xp).toBeGreaterThan(0);
    // Re-evaluating does not award anything twice.
    await evaluateProgress(true);
    expect(await totalXp()).toBe(xp);
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
  });

  it('caps daily XP for repeatable actions', async () => {
    for (let i = 0; i < 5; i++) {
      await repo.saveJournal({ date: today(), title: `Entry ${i}`, body: '', kind: 'observation', weather: '', projectId: null, plantingId: null, photoIds: [] });
    }
    const acts = await db.activities.where('type').equals('journal_written').toArray();
    expect(acts).toHaveLength(5);
    expect(acts.filter((a) => a.xp > 0)).toHaveLength(3);
  });

  it('lessons complete once', async () => {
    await repo.completeLesson('watering', 'Watering');
    await repo.completeLesson('watering', 'Watering');
    expect(await db.activities.where('type').equals('lesson_completed').count()).toBe(1);
  });
});

describe('backup and restore', () => {
  it('round-trips data with merge and replace', async () => {
    const pid = await newProject();
    await plant(pid);
    await repo.saveExpense({ projectId: pid, date: today(), category: 'seeds', description: 'x', amount: 1234, isInvestment: false });
    const backup = await createBackup();
    const text = JSON.stringify(backup);
    const { summary, backup: parsed } = parseBackup(text);
    expect(summary.counts.projects).toBe(1);
    expect(summary.counts.plantings).toBe(1);

    // Merge into a device that already has the same data: no duplicates.
    await restoreBackup(parsed, 'merge');
    expect(await db.projects.count()).toBe(1);
    expect(await db.expenses.count()).toBe(1);

    // Replace onto a changed device restores exactly.
    await newProject('Extra');
    await restoreBackup(parsed, 'replace');
    expect(await db.projects.count()).toBe(1);
    expect((await db.projects.toArray())[0].name).toBe('My Backyard Garden');
  });

  it('rejects invalid files and skips damaged rows', () => {
    expect(() => parseBackup('not json')).toThrow(BackupError);
    expect(() => parseBackup('{"app":"other"}')).toThrow(/not created by Lets Farm/);
    expect(() => parseBackup(JSON.stringify({ app: 'lets-farm', format: 99, data: {} }))).toThrow(/newer version/);
    const { summary } = parseBackup(JSON.stringify({ app: 'lets-farm', format: 1, data: { expenses: [{ id: 'a', date: '2026-01-01', amount: 5 }, { id: 'b', date: 'bad', amount: 5 }, { id: 'a', date: '2026-01-01', amount: 1 }] } }));
    expect(summary.counts.expenses).toBe(1);
    expect(summary.warnings.length).toBe(1);
  });
});
