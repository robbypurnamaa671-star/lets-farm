import Dexie, { type EntityTable } from 'dexie';
import type {
  Activity,
  ChallengeCompletion,
  Crop,
  CropView,
  Favorite,
  FarmExpense,
  FarmProject,
  FarmRevenue,
  FarmingTask,
  GrowthRecord,
  HarvestRecord,
  JournalEntry,
  Lesson,
  LessonProgress,
  MetaRecord,
  Photo,
  PlantedCrop,
  UserAchievement,
  UserProfile,
  WateringLog,
} from './types';

export const DB_NAME = 'lets-farm';

export class LetsFarmDB extends Dexie {
  crops!: EntityTable<Crop, 'id'>;
  lessons!: EntityTable<Lesson, 'id'>;
  profile!: EntityTable<UserProfile, 'id'>;
  projects!: EntityTable<FarmProject, 'id'>;
  plantings!: EntityTable<PlantedCrop, 'id'>;
  growth!: EntityTable<GrowthRecord, 'id'>;
  tasks!: EntityTable<FarmingTask, 'id'>;
  lessonProgress!: EntityTable<LessonProgress, 'lessonId'>;
  journal!: EntityTable<JournalEntry, 'id'>;
  expenses!: EntityTable<FarmExpense, 'id'>;
  revenues!: EntityTable<FarmRevenue, 'id'>;
  harvests!: EntityTable<HarvestRecord, 'id'>;
  watering!: EntityTable<WateringLog, 'id'>;
  photos!: EntityTable<Photo, 'id'>;
  favorites!: EntityTable<Favorite, 'cropId'>;
  cropViews!: EntityTable<CropView, 'cropId'>;
  activities!: EntityTable<Activity, 'id'>;
  achievements!: EntityTable<UserAchievement, 'achievementId'>;
  challengeCompletions!: EntityTable<ChallengeCompletion, 'id'>;
  meta!: EntityTable<MetaRecord, 'key'>;

  constructor(name = DB_NAME) {
    super(name);

    /*
     * Schema history. Never edit a published version: add a new
     * `this.version(n + 1)` block with only the changed tables and, when data
     * must be transformed, an `.upgrade()` callback. Dexie runs every pending
     * step in order, so user data is preserved across app updates.
     */
    this.version(1).stores({
      crops: 'id, category, difficulty, name',
      lessons: 'id, category, order',
      profile: 'id',
      projects: 'id, status, createdAt',
      plantings: 'id, projectId, cropId, status, plantingDate',
      growth: 'id, plantingId, projectId, date',
      tasks: 'id, projectId, plantingId, dueDate',
      lessonProgress: 'lessonId, status',
      journal: 'id, date, projectId, plantingId, kind',
      expenses: 'id, projectId, date, category',
      revenues: 'id, projectId, date, harvestId',
      harvests: 'id, projectId, plantingId, date',
      watering: 'id, projectId, plantingId, date',
      photos: 'id',
      favorites: 'cropId',
      cropViews: 'cropId',
      activities: 'id, &key, type, day, at',
      achievements: 'achievementId',
      challengeCompletions: 'id, challengeId',
      meta: 'key',
    });
  }
}

export let db = new LetsFarmDB();

/** Used by tests to get a fresh database. */
export function resetDbInstance(name = DB_NAME): LetsFarmDB {
  db.close();
  db = new LetsFarmDB(name);
  return db;
}

/** Tables that hold the user's own data and are part of a backup. */
export const USER_TABLES = [
  'profile',
  'projects',
  'plantings',
  'growth',
  'tasks',
  'lessonProgress',
  'journal',
  'expenses',
  'revenues',
  'harvests',
  'watering',
  'photos',
  'favorites',
  'cropViews',
  'activities',
  'achievements',
  'challengeCompletions',
] as const;

export type UserTableName = (typeof USER_TABLES)[number];
