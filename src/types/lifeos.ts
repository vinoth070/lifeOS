export type Language = 'en' | 'ta';
export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentColor = 'teal' | 'blue' | 'violet';
export type FontSizeScale = 'normal' | 'large' | 'xlarge';
export type DensityMode = 'comfortable' | 'compact';

export type NavSection =
  | 'dashboard'
  | 'today'
  | 'planner'
  | 'habits'
  | 'fitness'
  | 'nutrition'
  | 'expenses'
  | 'reflection'
  | 'calendar'
  | 'coach'
  | 'reports'
  | 'tools'
  | 'reminders'
  | 'diary'
  | 'more'
  | 'settings';

export type TaskCategory =
  | 'personal'
  | 'work'
  | 'family'
  | 'health'
  | 'fitness'
  | 'learning'
  | 'finance'
  | 'household'
  | 'other';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'partial' | 'skipped' | 'cancelled';
export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export type HabitFrequency = 'daily' | 'weekdays' | 'weekends' | 'weekly';
export type GoalCategory = 'health' | 'finance' | 'family' | 'learning' | 'career' | 'personal' | 'spiritual';
export type GoalStatus = 'active' | 'achieved' | 'paused';
export type MealType = 'breakfast' | 'mid_morning' | 'lunch' | 'evening_snack' | 'dinner';
export type FitnessActivityType = 'walking' | 'exercise' | 'yoga' | 'cycling' | 'water' | 'sleep' | 'other';
export type ExpenseType = 'income' | 'expense';
export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'shopping'
  | 'household'
  | 'medical'
  | 'bills'
  | 'education'
  | 'personal'
  | 'entertainment'
  | 'salary'
  | 'other';
export type PaymentMethod = 'cash' | 'upi' | 'bank' | 'card' | 'other';
export type ReminderType = 'task' | 'habit' | 'water' | 'meal' | 'expense' | 'planning' | 'reflection' | 'medicine';
export type ReminderRecurrence = 'none' | 'daily' | 'weekdays' | 'weekly';
export type NoteKind = 'vault' | 'shopping' | 'document' | 'emergency' | 'decision' | 'milestone';

export interface UserProfile {
  ownerUid: string;
  displayName?: string;
  email?: string;
  language: Language;
  timezone: string;
  theme: ThemeMode;
  accentColor: AccentColor;
  fontSize: FontSizeScale;
  density: DensityMode;
  reducedMotion: boolean;
  defaultLandingPage: NavSection;
  dailyStepGoal: number;
  dailyWaterGoalMl: number;
  dailySleepGoalHours: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskItem {
  id: string;
  ownerUid: string;
  title: string;
  description?: string;
  category: TaskCategory;
  priority: TaskPriority;
  plannedDate: string;
  startTime?: string;
  endTime?: string;
  estimatedMinutes?: number;
  reminderTime?: string;
  status: TaskStatus;
  isExtra: boolean;
  notes?: string;
  recurrence?: TaskRecurrence;
  carriedFromTaskId?: string;
  completedAt?: string;
  sortOrder?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HabitItem {
  id: string;
  ownerUid: string;
  name: string;
  description?: string;
  frequency: HabitFrequency;
  targetLabel?: string;
  reminderTime?: string;
  startDate: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HabitLog {
  id: string;
  ownerUid: string;
  habitId: string;
  date: string;
  completed: boolean;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GoalItem {
  id: string;
  ownerUid: string;
  title: string;
  description?: string;
  category: GoalCategory;
  targetDate?: string;
  progress: number;
  status: GoalStatus;
  visionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReflectionEntry {
  id: string;
  ownerUid: string;
  date: string;
  wentWell?: string;
  notAsPlanned?: string;
  mistakesNoticed?: string;
  whyHappened?: string;
  learned?: string;
  improveTomorrow?: string;
  gratefulFor?: string;
  category?: string;
  improvementAction?: string;
  relatedTaskId?: string;
  followUpDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FoodLogEntry {
  id: string;
  ownerUid: string;
  date: string;
  mealType: MealType;
  foodName: string;
  foodId?: string;
  quantity: number;
  unit: string;
  servingSize?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  calcium?: number;
  iron?: number;
  isVerified: boolean;
  preparation?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FitnessLogEntry {
  id: string;
  ownerUid: string;
  date: string;
  activityType: FitnessActivityType;
  steps?: number;
  durationMinutes?: number;
  distanceKm?: number;
  source: 'manual' | 'device';
  waterMl?: number;
  sleepHours?: number;
  sleepBedtime?: string;
  sleepWakeTime?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseItem {
  id: string;
  ownerUid: string;
  amountPaise: number;
  type: ExpenseType;
  category: ExpenseCategory;
  date: string;
  description: string;
  paymentMethod: PaymentMethod;
  isRecurring: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BudgetItem {
  id: string;
  ownerUid: string;
  month?: string;
  category?: string;
  limitPaise?: number;
  isSavingsGoal: boolean;
  title?: string;
  targetPaise?: number;
  savedPaise?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReminderItem {
  id: string;
  ownerUid: string;
  title: string;
  type: ReminderType;
  time: string;
  date?: string;
  recurring: ReminderRecurrence;
  enabled: boolean;
  medicineDosage?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NoteItem {
  id: string;
  ownerUid: string;
  kind: NoteKind;
  title: string;
  content?: string;
  category?: string;
  checked?: boolean;
  phone?: string;
  relation?: string;
  date?: string;
  outcome?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParsedVoiceTask {
  title: string;
  plannedDate: string;
  startTime: string;
  category: TaskCategory;
  priority: TaskPriority;
  needsConfirmation: boolean;
  ambiguityNote: string;
}

export interface DiaryPage {
  pageId: string;
  pageNumber: number;
  content: string;
  updatedAt: string;
}

export interface DiaryEntry {
  id: string;
  ownerUid: string;
  entryDate: string; // YYYY-MM-DD in user's local timezone
  title?: string;
  pageCount: number;
  pages: DiaryPage[];
  language: Language;
  isDraft: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AIActionType =
  | 'CREATE_TASK'
  | 'UPDATE_TASK'
  | 'COMPLETE_TASK'
  | 'CREATE_REMINDER'
  | 'ADD_EXPENSE'
  | 'ADD_INCOME'
  | 'CREATE_DIARY_DRAFT'
  | 'SUMMARIZE_PROGRESS'
  | 'CREATE_GOAL'
  | 'GENERAL_QUESTION';

export interface SuggestedAIAction {
  actionType: AIActionType;
  title: string;
  date?: string;
  time?: string;
  amountRupees?: number;
  category?: string;
  note?: string;
}

export interface CoachResponse {
  summary: string;
  recordedFacts: string[];
  calculatedStats: string[];
  practicalSuggestions: string[];
  uncertaintyNote: string;
  suggestedAction?: SuggestedAIAction | null;
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
