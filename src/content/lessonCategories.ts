import type { LessonCategoryId } from '../db/types';

export interface LessonCategory {
  id: LessonCategoryId;
  name: string;
  description: string;
  icon: string;
  color: string;
}

export const LESSON_CATEGORIES: LessonCategory[] = [
  { id: 'getting-started', name: 'Getting Started', description: 'Your first steps into farming.', icon: 'sprout', color: '#2E8B57' },
  { id: 'soil-planting', name: 'Soil & Planting', description: 'Healthy soil, seeds and transplanting.', icon: 'shovel', color: '#8B6848' },
  { id: 'maintenance', name: 'Plant Care', description: 'Water, food, light and pruning.', icon: 'droplets', color: '#2B7BB9' },
  { id: 'pests', name: 'Pests & Diseases', description: 'Spot problems early and act responsibly.', icon: 'bug', color: '#C0392B' },
  { id: 'harvesting', name: 'Harvesting', description: 'Pick at the right time and store well.', icon: 'wheat', color: '#D68910' },
  { id: 'modern', name: 'Modern Agriculture', description: 'Hydroponics, urban and smart farming.', icon: 'cpu', color: '#6C5CE7' },
];

export function lessonCategory(id: LessonCategoryId): LessonCategory {
  return LESSON_CATEGORIES.find((c) => c.id === id) ?? LESSON_CATEGORIES[0];
}
