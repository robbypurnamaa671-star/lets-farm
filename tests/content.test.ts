import { describe, expect, it } from 'vitest';
import { CROPS, CROP_CATEGORIES } from '../src/content/crops';
import { LESSONS } from '../src/content/lessons';
import { LESSON_CATEGORIES } from '../src/content/lessonCategories';
import { ALL_STAGES, stageProgress, suggestedStage } from '../src/lib/stages';
import { SUSTAINABLE_LESSONS } from '../src/lib/progress';

describe('crop library', () => {
  it('has unique ids and valid data', () => {
    expect(new Set(CROPS.map((c) => c.id)).size).toBe(CROPS.length);
    for (const c of CROPS) {
      expect(CROP_CATEGORIES.some((x) => x.id === c.category), c.id).toBe(true);
      expect(c.harvestDays[0]).toBeGreaterThan(0);
      expect(c.harvestDays[1]).toBeGreaterThanOrEqual(c.harvestDays[0]);
      if (c.germinationDays) expect(c.germinationDays[1]).toBeGreaterThanOrEqual(c.germinationDays[0]);
      expect(c.stages.every((s) => ALL_STAGES.includes(s))).toBe(true);
      expect(c.stages[c.stages.length - 1]).toBe('completed');
      expect(c.description.length).toBeGreaterThan(40);
    }
  });
  it('covers every category and the requested Indonesian crops', () => {
    for (const cat of CROP_CATEGORIES) expect(CROPS.some((c) => c.category === cat.id), cat.id).toBe(true);
    for (const id of ['chili', 'tomato', 'spinach', 'kangkung', 'lettuce', 'eggplant', 'cucumber', 'mustard-greens', 'rice', 'corn', 'cassava', 'sweet-potato', 'shallot', 'garlic', 'ginger', 'turmeric', 'banana', 'papaya', 'mango']) {
      expect(CROPS.some((c) => c.id === id), id).toBe(true);
    }
  });
});

describe('lessons', () => {
  it('has unique ids, valid categories and content', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      expect(LESSON_CATEGORIES.some((c) => c.id === l.category)).toBe(true);
      expect(l.blocks.length).toBeGreaterThan(1);
    }
    for (const c of LESSON_CATEGORIES) expect(LESSONS.filter((l) => l.category === c.id).length).toBeGreaterThanOrEqual(4);
    for (const id of SUSTAINABLE_LESSONS) expect(LESSONS.some((l) => l.id === id)).toBe(true);
  });
});

describe('growth stages', () => {
  const chili = CROPS.find((c) => c.id === 'chili')!;
  const kangkung = CROPS.find((c) => c.id === 'kangkung')!;
  it('suggests crop-specific stages', () => {
    expect(suggestedStage(chili, '2026-01-01', '2026-01-01')).toBe('seed_prep');
    expect(suggestedStage(chili, '2026-01-01', '2026-01-08')).toBe('germination');
    expect(suggestedStage(chili, '2026-01-01', '2026-06-01')).toBe('harvesting');
    // Leafy greens never suggest flowering or fruiting.
    for (let d = 0; d < 40; d++) {
      const s = suggestedStage(kangkung, '2026-01-01', `2026-01-${String(1 + (d % 28)).padStart(2, '0')}`);
      expect(['flowering', 'fruiting']).not.toContain(s);
    }
  });
  it('computes progress within the crop stage list', () => {
    expect(stageProgress('seed_prep', kangkung)).toBe(0);
    expect(stageProgress('completed', kangkung)).toBe(1);
    expect(stageProgress('harvesting', kangkung)).toBeCloseTo(4 / 5);
  });
});
