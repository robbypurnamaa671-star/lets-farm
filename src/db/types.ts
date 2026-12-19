/**
 * Lets Farm data model.
 *
 * Every record has a string `id` (generated with `uid()`), and records that a
 * user can edit carry `createdAt` / `updatedAt` timestamps (epoch ms).
 * Calendar dates that the user picks are stored as local `YYYY-MM-DD` strings
 * so that they never shift between time zones.
 */

export type ISODate = string; // YYYY-MM-DD (local calendar date)

/* ------------------------------------------------------------------ */
/* Content: crops and lessons (bundled, seeded into IndexedDB)         */
/* ------------------------------------------------------------------ */

export type CropCategoryId =
  | 'vegetables'
  | 'fruits'
  | 'herbs'
  | 'leafy'
  | 'roots'
  | 'flowers'
  | 'staples'
  | 'other';

export interface CropCategory {
  id: CropCategoryId;
  name: string;
  description: string;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GrowthStage =
  | 'seed_prep'
  | 'germination'
  | 'seedling'
  | 'vegetative'
  | 'flowering'
  | 'fruiting'
  | 'harvesting'
  | 'completed';

export type ArtKind =
  | 'leafy'
  | 'fruit'
  | 'chili'
  | 'long'
  | 'root'
  | 'bulb'
  | 'tree'
  | 'banana'
  | 'grain'
  | 'corn'
  | 'flower'
  | 'herb'
  | 'grass'
  | 'mushroom'
  | 'succulent'
  | 'vine'
  | 'pineapple';

export interface CropArt {
  kind: ArtKind;
  /** main colour of the edible part / flower */
  color: string;
  /** leaf colour */
  leaf: string;
  /** two background gradient stops */
  bg: [string, string];
}

export interface Crop {
  id: string;
  name: string;
  localName: string;
  scientificName: string;
  category: CropCategoryId;
  difficulty: Difficulty;
  art: CropArt;
  description: string;
  environment: string;
  soil: string;
  sunlight: string;
  watering: string;
  /** typical days for seeds/cuttings to sprout [min, max] */
  germinationDays: [number, number] | null;
  /** typical days from planting/sowing until first harvest [min, max] */
  harvestDays: [number, number];
  /** free-text explanation of what harvestDays counts from */
  durationNote: string;
  season: string;
  spacing: string;
  /** spacing in cm used by calculators [inRow, betweenRows] */
  spacingCm: [number, number] | null;
  fertilizer: string;
  pests: string[];
  harvesting: string;
  tips: string[];
  costs: string;
  /** growth stages that usually apply to this crop, in order */
  stages: GrowthStage[];
  /** true when created by the user rather than bundled */
  isCustom?: boolean;
  tags?: string[];
}

export type LessonCategoryId =
  | 'getting-started'
  | 'soil-planting'
  | 'maintenance'
  | 'pests'
  | 'harvesting'
  | 'modern';

export type LessonBlock =
  | { t: 'p'; text: string }
  | { t: 'h'; text: string }
  | { t: 'list'; items: string[] }
  | { t: 'steps'; items: string[] }
  | { t: 'tip'; text: string }
  | { t: 'warn'; text: string };

export interface Lesson {
  id: string;
  category: LessonCategoryId;
  order: number;
  title: string;
  summary: string;
  minutes: number;
  icon: string;
  blocks: LessonBlock[];
}

/* ------------------------------------------------------------------ */
/* User data                                                           */
/* ------------------------------------------------------------------ */

export interface UserProfile {
  id: 'me';
  displayName: string;
  createdAt: number;
  updatedAt: number;
}

export type FarmType =
  | 'pots'
  | 'backyard'
  | 'balcony'
  | 'hydroponic'
  | 'field'
  | 'greenhouse'
  | 'community'
  | 'other';

export type ProjectStatus = 'planning' | 'active' | 'paused' | 'completed';

export interface FarmProject {
  id: string;
  name: string;
  type: FarmType;
  location: string;
  area: number | null;
  areaUnit: 'm2' | 'ha' | 'pots';
  status: ProjectStatus;
  startDate: ISODate;
  notes: string;
  coverPhotoId: string | null;
  color: string;
  createdAt: number;
  updatedAt: number;
}

export type PlantingStatus = 'growing' | 'harvested' | 'completed' | 'failed';

export interface PlantedCrop {
  id: string;
  projectId: string;
  cropId: string | null;
  /** name snapshot so history survives even if a custom crop is removed */
  cropName: string;
  variety: string;
  plantingDate: ISODate;
  quantity: number;
  lost: number;
  stage: GrowthStage;
  expectedHarvestDate: ISODate | null;
  status: PlantingStatus;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export type GrowthRecordKind = 'stage' | 'observation' | 'measurement' | 'loss' | 'photo';

export interface GrowthRecord {
  id: string;
  plantingId: string;
  projectId: string;
  date: ISODate;
  kind: GrowthRecordKind;
  stage: GrowthStage | null;
  heightCm: number | null;
  lostCount: number | null;
  note: string;
  photoIds: string[];
  createdAt: number;
}

export type TaskType =
  | 'water'
  | 'soil'
  | 'fertilize'
  | 'weed'
  | 'inspect'
  | 'pest'
  | 'transplant'
  | 'prune'
  | 'harvest'
  | 'other';

export type Priority = 'low' | 'normal' | 'high';
export type Repeat = 'none' | 'daily' | 'every2' | 'every3' | 'weekly';

export interface FarmingTask {
  id: string;
  title: string;
  description: string;
  type: TaskType;
  projectId: string | null;
  plantingId: string | null;
  dueDate: ISODate;
  /** HH:mm local time used for the reminder */
  reminderTime: string | null;
  reminder: boolean;
  /** numeric id used by the Android notification system */
  notificationId: number;
  priority: Priority;
  repeat: Repeat;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export type LessonStatus = 'not_started' | 'in_progress' | 'completed';

export interface LessonProgress {
  lessonId: string;
  status: LessonStatus;
  /** 0..1 reading progress */
  progress: number;
  bookmarked: boolean;
  completedAt: number | null;
  updatedAt: number;
}

export type JournalKind =
  | 'observation'
  | 'weather'
  | 'growth'
  | 'problem'
  | 'fertilizer'
  | 'pest'
  | 'harvest'
  | 'reflection'
  | 'lesson';

export interface JournalEntry {
  id: string;
  date: ISODate;
  title: string;
  body: string;
  kind: JournalKind;
  weather: string;
  projectId: string | null;
  plantingId: string | null;
  photoIds: string[];
  createdAt: number;
  updatedAt: number;
}

export type ExpenseCategory =
  | 'seeds'
  | 'fertilizer'
  | 'soil'
  | 'containers'
  | 'equipment'
  | 'utilities'
  | 'labor'
  | 'transport'
  | 'other';

export interface FarmExpense {
  id: string;
  projectId: string | null;
  date: ISODate;
  category: ExpenseCategory;
  description: string;
  /** amount in the minor-free major unit of the currency, always >= 0 */
  amount: number;
  /** true when this is a one-off start-up investment (tools, containers) */
  isInvestment: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface FarmRevenue {
  id: string;
  projectId: string | null;
  date: ISODate;
  description: string;
  amount: number;
  /** set when the revenue was created from a harvest sale; kept in sync */
  harvestId: string | null;
  createdAt: number;
  updatedAt: number;
}

export type HarvestUnit = 'kg' | 'g' | 'pcs' | 'bunch' | 'l' | 'custom';
export type HarvestQuality = 'excellent' | 'good' | 'fair' | 'poor';

export interface HarvestRecord {
  id: string;
  projectId: string | null;
  plantingId: string | null;
  cropName: string;
  date: ISODate;
  quantity: number;
  unit: HarvestUnit;
  customUnit: string;
  quality: HarvestQuality;
  /** quantity sold (same unit) and price per unit; null when not sold */
  soldQuantity: number | null;
  pricePerUnit: number | null;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface WateringLog {
  id: string;
  projectId: string | null;
  plantingId: string | null;
  date: ISODate;
  liters: number | null;
  note: string;
  createdAt: number;
}

export interface Photo {
  id: string;
  blob: Blob;
  width: number;
  height: number;
  createdAt: number;
}

export interface Favorite {
  cropId: string;
  createdAt: number;
}

export interface CropView {
  cropId: string;
  firstViewedAt: number;
}

export type ActivityType =
  | 'project_created'
  | 'crop_planted'
  | 'growth_logged'
  | 'task_completed'
  | 'watered'
  | 'lesson_completed'
  | 'journal_written'
  | 'harvest_recorded'
  | 'expense_recorded'
  | 'challenge_completed'
  | 'achievement_unlocked';

/**
 * Append-only log of real things the user did. Experience points, challenges
 * and achievements are all derived from this log, so progress always reflects
 * genuine activity. `key` is unique: the same action can never be counted twice.
 */
export interface Activity {
  id: string;
  key: string;
  type: ActivityType;
  refId: string;
  label: string;
  xp: number;
  at: number;
  day: ISODate;
}

export interface UserAchievement {
  achievementId: string;
  unlockedAt: number;
}

export interface ChallengeCompletion {
  /** `${challengeId}:${periodKey}` */
  id: string;
  challengeId: string;
  periodKey: string;
  completedAt: number;
}

export interface MetaRecord {
  key: string;
  value: string | number;
}
