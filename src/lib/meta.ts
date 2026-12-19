import type { FarmType, HarvestQuality, HarvestUnit, JournalKind, Priority, ProjectStatus, Repeat, TaskType } from '../db/types';

export const TASK_TYPES: { id: TaskType; label: string; emoji: string; defaultTitle: string }[] = [
  { id: 'water', label: 'Water', emoji: '💧', defaultTitle: 'Water plants' },
  { id: 'soil', label: 'Prepare soil', emoji: '🪨', defaultTitle: 'Prepare soil' },
  { id: 'fertilize', label: 'Fertilize', emoji: '🧪', defaultTitle: 'Apply fertilizer' },
  { id: 'weed', label: 'Weed', emoji: '🌾', defaultTitle: 'Remove weeds' },
  { id: 'inspect', label: 'Inspect', emoji: '🔍', defaultTitle: 'Inspect leaves' },
  { id: 'pest', label: 'Pest control', emoji: '🐛', defaultTitle: 'Check and control pests' },
  { id: 'transplant', label: 'Transplant', emoji: '🪴', defaultTitle: 'Transplant seedlings' },
  { id: 'prune', label: 'Prune', emoji: '✂️', defaultTitle: 'Prune plants' },
  { id: 'harvest', label: 'Harvest', emoji: '🧺', defaultTitle: 'Harvest crops' },
  { id: 'other', label: 'Other', emoji: '📝', defaultTitle: '' },
];
export const taskType = (id: TaskType) => TASK_TYPES.find((t) => t.id === id) ?? TASK_TYPES[TASK_TYPES.length - 1];

export const PRIORITIES: { id: Priority; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'normal', label: 'Normal' },
  { id: 'high', label: 'High' },
];

export const REPEATS: { id: Repeat; label: string }[] = [
  { id: 'none', label: 'Does not repeat' },
  { id: 'daily', label: 'Every day' },
  { id: 'every2', label: 'Every 2 days' },
  { id: 'every3', label: 'Every 3 days' },
  { id: 'weekly', label: 'Every week' },
];

export const FARM_TYPES: { id: FarmType; label: string; emoji: string }[] = [
  { id: 'pots', label: 'Pots & polybags', emoji: '🪴' },
  { id: 'balcony', label: 'Balcony / rooftop', emoji: '🏙️' },
  { id: 'backyard', label: 'Backyard garden', emoji: '🏡' },
  { id: 'hydroponic', label: 'Hydroponic', emoji: '💧' },
  { id: 'field', label: 'Field / land', emoji: '🌾' },
  { id: 'greenhouse', label: 'Greenhouse', emoji: '🛖' },
  { id: 'community', label: 'Community / school garden', emoji: '🤝' },
  { id: 'other', label: 'Other', emoji: '🌱' },
];
export const farmType = (id: FarmType) => FARM_TYPES.find((t) => t.id === id) ?? FARM_TYPES[FARM_TYPES.length - 1];

export const PROJECT_STATUSES: { id: ProjectStatus; label: string; tone: 'green' | 'amber' | 'gray' | 'blue' }[] = [
  { id: 'planning', label: 'Planning', tone: 'blue' },
  { id: 'active', label: 'Active', tone: 'green' },
  { id: 'paused', label: 'Paused', tone: 'amber' },
  { id: 'completed', label: 'Completed', tone: 'gray' },
];
export const projectStatus = (id: ProjectStatus) => PROJECT_STATUSES.find((s) => s.id === id) ?? PROJECT_STATUSES[0];

export const UNITS: { id: HarvestUnit; label: string; short: string }[] = [
  { id: 'kg', label: 'Kilograms', short: 'kg' },
  { id: 'g', label: 'Grams', short: 'g' },
  { id: 'pcs', label: 'Pieces', short: 'pcs' },
  { id: 'bunch', label: 'Bunches', short: 'bunches' },
  { id: 'l', label: 'Liters', short: 'L' },
  { id: 'custom', label: 'Custom unit', short: '' },
];
export const unitLabel = (u: HarvestUnit, custom: string) => (u === 'custom' ? custom || 'units' : UNITS.find((x) => x.id === u)?.short ?? u);

export const QUALITIES: { id: HarvestQuality; label: string; tone: 'green' | 'blue' | 'amber' | 'red' }[] = [
  { id: 'excellent', label: 'Excellent', tone: 'green' },
  { id: 'good', label: 'Good', tone: 'blue' },
  { id: 'fair', label: 'Fair', tone: 'amber' },
  { id: 'poor', label: 'Poor', tone: 'red' },
];

export const JOURNAL_KINDS: { id: JournalKind; label: string; emoji: string }[] = [
  { id: 'observation', label: 'Observation', emoji: '👀' },
  { id: 'weather', label: 'Weather', emoji: '⛅' },
  { id: 'growth', label: 'Growth update', emoji: '🌱' },
  { id: 'problem', label: 'Problem', emoji: '⚠️' },
  { id: 'fertilizer', label: 'Fertilizer', emoji: '🧪' },
  { id: 'pest', label: 'Pests', emoji: '🐛' },
  { id: 'harvest', label: 'Harvest', emoji: '🧺' },
  { id: 'reflection', label: 'Reflection', emoji: '💭' },
  { id: 'lesson', label: 'Lesson learned', emoji: '💡' },
];
export const journalKind = (id: JournalKind) => JOURNAL_KINDS.find((k) => k.id === id) ?? JOURNAL_KINDS[0];

export const WEATHER_OPTIONS = ['☀️ Sunny', '🌤️ Partly cloudy', '☁️ Cloudy', '🌦️ Light rain', '🌧️ Heavy rain', '⛈️ Storm', '💨 Windy', '🥵 Very hot'];

export const DIFFICULTY: Record<string, { label: string; tone: 'green' | 'amber' | 'red' }> = {
  easy: { label: 'Easy', tone: 'green' },
  medium: { label: 'Medium', tone: 'amber' },
  hard: { label: 'Challenging', tone: 'red' },
};
