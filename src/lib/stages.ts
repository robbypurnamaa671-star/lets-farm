import type { Crop, GrowthStage } from '../db/types';
import { daysBetween } from './dates';

export const ALL_STAGES: GrowthStage[] = ['seed_prep', 'germination', 'seedling', 'vegetative', 'flowering', 'fruiting', 'harvesting', 'completed'];

export const STAGE_LABEL: Record<GrowthStage, string> = {
  seed_prep: 'Seed Preparation',
  germination: 'Germination',
  seedling: 'Seedling',
  vegetative: 'Vegetative Growth',
  flowering: 'Flowering',
  fruiting: 'Fruiting',
  harvesting: 'Harvesting',
  completed: 'Completed',
};

export const STAGE_EMOJI: Record<GrowthStage, string> = {
  seed_prep: '🫘',
  germination: '🌱',
  seedling: '🌿',
  vegetative: '🪴',
  flowering: '🌼',
  fruiting: '🍅',
  harvesting: '🧺',
  completed: '✅',
};

export const STAGE_HINT: Record<GrowthStage, string> = {
  seed_prep: 'Preparing seeds, cuttings or bulbs and the planting media.',
  germination: 'Seeds absorb water and sprout. Keep the media moist and shaded.',
  seedling: 'Young plants with their first true leaves. Protect from harsh sun and heavy rain.',
  vegetative: 'Fast leaf, stem and root growth. Feed and water steadily.',
  flowering: 'Flowers appear. Avoid water stress; pollinators are your friends.',
  fruiting: 'Fruits, pods, grains or tubers develop and fill up.',
  harvesting: 'Ready to harvest. Pick at the right time for the best quality.',
  completed: 'This planting cycle is finished. Time to reflect and plan the next one.',
};

export function stagesFor(crop: Crop | undefined): GrowthStage[] {
  return crop?.stages?.length ? crop.stages : ALL_STAGES;
}

/**
 * A rough, crop-specific guess of where a planting might be, based only on
 * typical durations. Shown as a hint; the user always decides the real stage.
 */
export function suggestedStage(crop: Crop | undefined, plantingDate: string, onDate: string): GrowthStage | null {
  if (!crop) return null;
  const stages = stagesFor(crop).filter((s) => s !== 'completed');
  const elapsed = daysBetween(plantingDate, onDate);
  if (elapsed < 0) return stages[0] ?? null;
  const harvestStart = crop.harvestDays[0];
  if (elapsed >= harvestStart) return stages.includes('harvesting') ? 'harvesting' : stages[stages.length - 1];
  const germEnd = crop.germinationDays ? crop.germinationDays[1] : 0;
  const pre = stages.filter((s) => s !== 'harvesting');
  if (germEnd > 0 && elapsed <= germEnd && pre.includes('germination')) {
    return elapsed <= 1 ? pre[0] : 'germination';
  }
  const rest = pre.filter((s) => s !== 'seed_prep' && s !== 'germination');
  if (!rest.length) return pre[pre.length - 1] ?? null;
  const span = Math.max(1, harvestStart - germEnd);
  const idx = Math.min(rest.length - 1, Math.floor(((elapsed - germEnd) / span) * rest.length));
  return rest[Math.max(0, idx)];
}

export function stageProgress(stage: GrowthStage, crop: Crop | undefined): number {
  const list = stagesFor(crop);
  const i = list.indexOf(stage);
  if (i < 0) return ALL_STAGES.indexOf(stage) / (ALL_STAGES.length - 1);
  return list.length > 1 ? i / (list.length - 1) : 1;
}
