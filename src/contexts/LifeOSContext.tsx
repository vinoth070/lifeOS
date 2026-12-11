import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase/client';
import { addDays, DEFAULT_TIMEZONE, getTodayInTimezone } from '../lib/dates/dateUtils';
import { diaryDocIdForDate, normalizeDiaryPages } from '../lib/diary/diaryUtils';
import type { ToastNotification, ToastTone } from '../components/ui/DesignPrimitives';
import type {
  BudgetItem,
  DiaryEntry,
  DiaryPage,
  ExpenseItem,
  FitnessLogEntry,
  FoodLogEntry,
  GoalItem,
  HabitItem,
  HabitLog,
  Language,
  NoteItem,
  ReflectionEntry,
  ReminderItem,
  SyncState,
  TaskItem,
  UserProfile,
} from '../types/lifeos';

const DEMO_STORAGE_KEY = 'lifeos_local_preview_v1';
const PENDING_TASK_ALERTS_KEY = 'lifeos_pending_task_alerts_v1';

const DEFAULT_PROFILE: Omit<UserProfile, 'ownerUid'> = {
  displayName: '',
  email: '',
  language: 'en',
  timezone: DEFAULT_TIMEZONE,
  theme: 'light',
  accentColor: 'teal',
  fontSize: 'large',
  density: 'comfortable',
  reducedMotion: false,
  defaultLandingPage: 'dashboard',
  dailyStepGoal: 6000,
  dailyWaterGoalMl: 2000,
  dailySleepGoalHours: 7.5,
};

interface LocalStoreShape {
  profile: UserProfile;
  tasks: TaskItem[];
  habits: HabitItem[];
  habitLogs: HabitLog[];
  goals: GoalItem[];
  reflections: ReflectionEntry[];
  foodLogs: FoodLogEntry[];
  fitnessLogs: FitnessLogEntry[];
  expenses: ExpenseItem[];
  budgets: BudgetItem[];
  reminders: ReminderItem[];
  notes: NoteItem[];
  diaryEntries?: DiaryEntry[];
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function buildSeedDemoStore(): LocalStoreShape {
  const today = getTodayInTimezone(DEFAULT_TIMEZONE);
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);
  const uid = 'preview_user';
  const month = today.slice(0, 7);

  return {
    profile: {
      ownerUid: uid,
      ...DEFAULT_PROFILE,
      displayName: 'Appa',
      email: 'preview@lifeos.local',
    },
    tasks: [
      {
        id: 'task_demo_1',
        ownerUid: uid,
        title: 'Morning Walk in the Park',
        description: 'Gentle 30-minute walk and light stretching',
        category: 'fitness',
        priority: 'high',
        plannedDate: today,
        startTime: '06:00',
        endTime: '06:30',
        estimatedMinutes: 30,
        status: 'completed',
        isExtra: false,
        recurrence: 'daily',
        completedAt: '06:35',
        sortOrder: 1,
      },
      {
        id: 'task_demo_2',
        ownerUid: uid,
        title: 'Read Newspaper & Tamil Literature',
        category: 'learning',
        priority: 'medium',
        plannedDate: today,
        startTime: '07:30',
        estimatedMinutes: 25,
        status: 'completed',
        isExtra: false,
        recurrence: 'daily',
        completedAt: '08:00',
        sortOrder: 2,
      },
      {
        id: 'task_demo_3',
        ownerUid: uid,
        title: 'Pay Monthly Electricity Bill',
        category: 'finance',
        priority: 'high',
        plannedDate: today,
        startTime: '10:30',
        estimatedMinutes: 15,
        status: 'pending',
        isExtra: false,
        recurrence: 'none',
        sortOrder: 3,
      },
      {
        id: 'task_demo_4',
        ownerUid: uid,
        title: 'Evening Call with Family',
        category: 'family',
        priority: 'medium',
        plannedDate: today,
        startTime: '18:30',
        estimatedMinutes: 20,
        status: 'pending',
        isExtra: false,
        recurrence: 'none',
        sortOrder: 4,
      },
      {
        id: 'task_demo_5',
        ownerUid: uid,
        title: 'Watered Courtyard Plants',
        category: 'household',
        priority: 'low',
        plannedDate: today,
        status: 'completed',
        isExtra: true,
        sortOrder: 5,
      },
      {
        id: 'task_demo_y1',
        ownerUid: uid,
        title: 'Morning Walk & Stretching',
        category: 'fitness',
        priority: 'high',
        plannedDate: yesterday,
        startTime: '06:00',
        status: 'completed',
        isExtra: false,
        sortOrder: 1,
      },
      {
        id: 'task_demo_y2',
        ownerUid: uid,
        title: 'Buy Fresh Vegetables from Market',
        category: 'household',
        priority: 'medium',
        plannedDate: yesterday,
        startTime: '09:00',
        status: 'completed',
        isExtra: false,
        sortOrder: 2,
      },
    ],
    habits: [
      {
        id: 'habit_walk',
        ownerUid: uid,
        name: 'Morning Walk (30 mins)',
        description: 'Steady walk in the morning sunlight',
        frequency: 'daily',
        targetLabel: '30 mins',
        reminderTime: '06:00',
        startDate: addDays(today, -14),
        active: true,
      },
      {
        id: 'habit_water',
        ownerUid: uid,
        name: 'Drink 8 Glasses of Water',
        frequency: 'daily',
        targetLabel: '2 litres',
        reminderTime: '10:00',
        startDate: addDays(today, -14),
        active: true,
      },
      {
        id: 'habit_read',
        ownerUid: uid,
        name: 'Read 15 Minutes Before Bed',
        frequency: 'daily',
        targetLabel: '15 mins',
        reminderTime: '21:00',
        startDate: addDays(today, -10),
        active: true,
      },
    ],
    habitLogs: [
      { id: `habit_walk_${twoDaysAgo}`, ownerUid: uid, habitId: 'habit_walk', date: twoDaysAgo, completed: true },
      { id: `habit_walk_${yesterday}`, ownerUid: uid, habitId: 'habit_walk', date: yesterday, completed: true },
      { id: `habit_walk_${today}`, ownerUid: uid, habitId: 'habit_walk', date: today, completed: true },
      { id: `habit_water_${yesterday}`, ownerUid: uid, habitId: 'habit_water', date: yesterday, completed: true },
      { id: `habit_read_${yesterday}`, ownerUid: uid, habitId: 'habit_read', date: yesterday, completed: true },
    ],
    goals: [
      {
        id: 'goal_demo_1',
        ownerUid: uid,
        title: 'Maintain 6,000 Daily Steps for Health',
        description: 'Build steady walking endurance and joint comfort every week.',
        category: 'health',
        targetDate: addDays(today, 90),
        progress: 65,
        status: 'active',
        visionNote: 'Staying energetic and independent for family trips.',
      },
      {
        id: 'goal_demo_2',
        ownerUid: uid,
        title: 'Build Emergency Medical Reserve',
        description: 'Set aside a dedicated family health reserve fund.',
        category: 'finance',
        targetDate: addDays(today, 180),
        progress: 40,
        status: 'active',
        visionNote: 'Complete peace of mind for unexpected expenses.',
      },
    ],
    reflections: [
      {
        id: `ref_${yesterday}`,
        ownerUid: uid,
        date: yesterday,
        wentWell: 'Completed my morning walk early and spent calm time with family in the evening.',
        notAsPlanned: 'Delayed paying the utility bill until tomorrow.',
        mistakesNoticed: 'Forgot to drink enough water during the afternoon.',
        whyHappened: 'Did not keep a water bottle next to my desk.',
        learned: 'Keeping water visible makes hydration effortless.',
        improveTomorrow: 'Place a filled copper tumbler on the desk after breakfast.',
        gratefulFor: 'Good morning weather and home-cooked sambar.',
        category: 'health',
        improvementAction: 'Set 2:00 PM water reminder.',
        followUpDate: today,
      },
    ],
    foodLogs: [
      {
        id: 'food_demo_1',
        ownerUid: uid,
        date: today,
        mealType: 'breakfast',
        foodName: 'Steamed Idli',
        foodId: 'idli',
        quantity: 3,
        unit: 'piece',
        servingSize: '1 medium idli (~40g)',
        calories: 174,
        protein: 6.0,
        carbs: 36.0,
        fat: 0.6,
        fibre: 2.4,
        calcium: 30,
        iron: 1.5,
        isVerified: true,
        preparation: 'Steamed',
      },
      {
        id: 'food_demo_2',
        ownerUid: uid,
        date: today,
        mealType: 'breakfast',
        foodName: 'Vegetable Sambar',
        foodId: 'sambar',
        quantity: 1,
        unit: 'cup',
        servingSize: '1 katori (~150ml)',
        calories: 105,
        protein: 4.8,
        carbs: 15.2,
        fat: 2.4,
        fibre: 3.2,
        calcium: 36,
        iron: 1.4,
        isVerified: true,
        preparation: 'Home cooked',
      },
    ],
    fitnessLogs: [
      {
        id: 'fit_demo_1',
        ownerUid: uid,
        date: today,
        activityType: 'walking',
        steps: 4200,
        durationMinutes: 35,
        distanceKm: 3.1,
        source: 'manual',
        notes: 'Morning walk around neighborhood park',
      },
      {
        id: 'fit_demo_2',
        ownerUid: uid,
        date: today,
        activityType: 'water',
        waterMl: 1250,
        source: 'manual',
      },
      {
        id: 'fit_demo_3',
        ownerUid: uid,
        date: today,
        activityType: 'sleep',
        sleepHours: 7.5,
        sleepBedtime: '22:15',
        sleepWakeTime: '05:45',
        source: 'manual',
      },
      {
        id: 'fit_demo_y1',
        ownerUid: uid,
        date: yesterday,
        activityType: 'walking',
        steps: 5600,
        durationMinutes: 45,
        distanceKm: 4.0,
        source: 'manual',
      },
      {
        id: 'fit_demo_y2',
        ownerUid: uid,
        date: yesterday,
        activityType: 'water',
        waterMl: 1750,
        source: 'manual',
      },
    ],
    expenses: [
      {
        id: 'exp_demo_1',
        ownerUid: uid,
        amountPaise: 4500000,
        type: 'income',
        category: 'salary',
        date: `${month}-01`,
        description: 'Monthly Pension / Income',
        paymentMethod: 'bank',
        isRecurring: true,
      },
      {
        id: 'exp_demo_2',
        ownerUid: uid,
        amountPaise: 24500,
        type: 'expense',
        category: 'food',
        date: today,
        description: 'Fresh Vegetables & Fruits',
        paymentMethod: 'cash',
        isRecurring: false,
      },
      {
        id: 'exp_demo_3',
        ownerUid: uid,
        amountPaise: 68000,
        type: 'expense',
        category: 'medical',
        date: yesterday,
        description: 'Monthly Pharmacy Refill',
        paymentMethod: 'upi',
        isRecurring: true,
      },
      {
        id: 'exp_demo_4',
        ownerUid: uid,
        amountPaise: 145000,
        type: 'expense',
        category: 'bills',
        date: twoDaysAgo,
        description: 'Internet & Mobile Recharge',
        paymentMethod: 'upi',
        isRecurring: true,
      },
    ],
    budgets: [
      {
        id: 'bud_demo_1',
        ownerUid: uid,
        month,
        category: 'food',
        limitPaise: 800000,
        isSavingsGoal: false,
      },
      {
        id: 'bud_demo_2',
        ownerUid: uid,
        month,
        category: 'medical',
        limitPaise: 300000,
        isSavingsGoal: false,
      },
      {
        id: 'sav_demo_1',
        ownerUid: uid,
        isSavingsGoal: true,
        title: 'Family Festival & Travel Fund',
        targetPaise: 5000000,
        savedPaise: 2250000,
      },
    ],
    reminders: [
      {
        id: 'rem_demo_1',
        ownerUid: uid,
        title: 'Morning Blood Pressure Tablet (After Breakfast)',
        type: 'medicine',
        time: '08:15',
        recurring: 'daily',
        enabled: true,
        medicineDosage: '1 tablet with warm water',
      },
      {
        id: 'rem_demo_2',
        ownerUid: uid,
        title: 'Afternoon Water Check',
        type: 'water',
        time: '14:00',
        recurring: 'daily',
        enabled: true,
      },
      {
        id: 'rem_demo_3',
        ownerUid: uid,
        title: 'Evening Reflection & Tomorrow Plan',
        type: 'reflection',
        time: '20:30',
        recurring: 'daily',
        enabled: true,
      },
    ],
    notes: [
      {
        id: 'note_shop_1',
        ownerUid: uid,
        kind: 'shopping',
        title: 'Toor Dal (1 kg) & Moong Dal',
        category: 'Groceries',
        checked: false,
      },
      {
        id: 'note_emg_1',
        ownerUid: uid,
        kind: 'emergency',
        title: 'Family Physician — Dr. Sundaram',
        phone: '+91 98400 12345',
        relation: 'Doctor',
        content: 'Clinic open 9 AM – 1 PM & 5 PM – 8 PM',
      },
      {
        id: 'note_doc_1',
        ownerUid: uid,
        kind: 'document',
        title: 'Health Insurance Policy Card',
        category: 'Medical',
        content: 'Stored in Blue Cupboard Folder #2, Policy renewal in August.',
      },
      {
        id: 'note_mile_1',
        ownerUid: uid,
        kind: 'milestone',
        title: 'Completed 30 Days of Morning Walks',
        date: twoDaysAgo,
        content: 'Felt more energetic and slept deeper all month.',
      },
    ],
    diaryEntries: [
      {
        id: diaryDocIdForDate(yesterday),
        ownerUid: uid,
        entryDate: yesterday,
        title: 'Peaceful Morning & Market Visit',
        pageCount: 2,
        pages: [
          {
            pageId: 'pg_demo_1',
            pageNumber: 1,
            content:
              'Woke up early to cool morning breeze. Completed my 30-minute walk around the park and met two old friends near the temple gate.\n\nPicked up fresh drumstick, greens, and filter coffee powder on the way back home.',
            updatedAt: new Date().toISOString(),
          },
          {
            pageId: 'pg_demo_2',
            pageNumber: 2,
            content:
              'Evening was calm and restful. Spoke with the children on video call and planned our weekend family lunch together.\n\nGrateful for good health and unhurried days.',
            updatedAt: new Date().toISOString(),
          },
        ],
        language: 'en',
        isDraft: false,
      },
      {
        id: diaryDocIdForDate(twoDaysAgo),
        ownerUid: uid,
        entryDate: twoDaysAgo,
        title: 'காலை நடைப்பயிற்சி நினைவுகள்',
        pageCount: 1,
        pages: [
          {
            pageId: 'pg_demo_3',
            pageNumber: 1,
            content:
              'இன்று காலை 6 மணிக்கு நடைப்பயிற்சி சென்றேன். பூங்காவில் அமைதியான சூழல் மனதிற்கு மிகுந்த மகிழ்ச்சியைத் தந்தது.\n\nமதியம் புத்தகம் படித்தேன், மாலை தோட்டத்துச் செடிகளுக்கு தண்ணீர் ஊற்றினேன்.',
            updatedAt: new Date().toISOString(),
          },
        ],
        language: 'ta',
        isDraft: false,
      },
    ],
  };
}

function loadDemoStore(): LocalStoreShape {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalStoreShape;
      if (parsed && parsed.profile && Array.isArray(parsed.tasks)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh seed
  }
  const seeded = buildSeedDemoStore();
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // Ignore storage quota issues
  }
  return seeded;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    out[k] = v;
  }
  return out;
}

interface LifeOSContextValue {
  authReady: boolean;
  user: User | null;
  demoMode: boolean;
  isAuthenticated: boolean;
  syncState: SyncState;
  lastSyncedAt: string | null;
  syncError: string | null;
  todayStr: string;
  profile: UserProfile;
  tasks: TaskItem[];
  habits: HabitItem[];
  habitLogs: HabitLog[];
  goals: GoalItem[];
  reflections: ReflectionEntry[];
  foodLogs: FoodLogEntry[];
  fitnessLogs: FitnessLogEntry[];
  expenses: ExpenseItem[];
  budgets: BudgetItem[];
  reminders: ReminderItem[];
  notes: NoteItem[];
  diaryEntries: DiaryEntry[];
  toast: ToastNotification | null;
  toastMessage: string | null;
  showToast: (
    msg: string,
    options?: { tone?: ToastTone; retryLabel?: string; onRetry?: () => void },
  ) => void;
  dismissToast: () => void;
  pendingTaskAlertsEnabled: boolean;
  setPendingTaskAlertsEnabled: (enabled: boolean) => void;
  loginWithGoogle: () => Promise<void>;
  enterDemoMode: () => void;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  saveTask: (input: Omit<TaskItem, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  updateTask: (id: string, patch: Partial<TaskItem>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  saveHabit: (input: Omit<HabitItem, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  updateHabit: (id: string, patch: Partial<HabitItem>) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  toggleHabitLog: (habitId: string, date: string, completed: boolean, note?: string) => Promise<void>;
  saveGoal: (input: Omit<GoalItem, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  updateGoal: (id: string, patch: Partial<GoalItem>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  saveReflection: (input: Omit<ReflectionEntry, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  deleteReflection: (id: string) => Promise<void>;
  saveFoodLog: (input: Omit<FoodLogEntry, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  deleteFoodLog: (id: string) => Promise<void>;
  saveFitnessLog: (input: Omit<FitnessLogEntry, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  deleteFitnessLog: (id: string) => Promise<void>;
  saveExpense: (input: Omit<ExpenseItem, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  updateExpense: (id: string, patch: Partial<ExpenseItem>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  saveBudget: (input: Omit<BudgetItem, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  deleteBudget: (id: string) => Promise<void>;
  saveReminder: (input: Omit<ReminderItem, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  updateReminder: (id: string, patch: Partial<ReminderItem>) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  saveNote: (input: Omit<NoteItem, 'id' | 'ownerUid'> & { id?: string }) => Promise<string>;
  updateNote: (id: string, patch: Partial<NoteItem>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  saveDiaryEntry: (input: {
    entryDate: string;
    title?: string;
    pages: DiaryPage[];
    language: Language;
    isDraft?: boolean;
  }) => Promise<string>;
  deleteDiaryEntry: (entryDate: string) => Promise<void>;
  exportAllJson: () => string;
  restoreFromJson: (rawJson: string) => Promise<number>;
  deleteAllUserData: () => Promise<void>;
}

const LifeOSContext = createContext<LifeOSContextValue | null>(null);

export const LifeOSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') === '1';
    }
    return false;
  });

  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const [pendingTaskAlertsEnabled, setPendingTaskAlertsState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem(PENDING_TASK_ALERTS_KEY);
    return saved === null ? true : saved === 'true';
  });

  const [profile, setProfile] = useState<UserProfile>({ ownerUid: '', ...DEFAULT_PROFILE });
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [reflections, setReflections] = useState<ReflectionEntry[]>([]);
  const [foodLogs, setFoodLogs] = useState<FoodLogEntry[]>([]);
  const [fitnessLogs, setFitnessLogs] = useState<FitnessLogEntry[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);

  const inFlightChains = useRef(new Map<string, Promise<unknown>>());
  const toastTimer = useRef<number | null>(null);
  const toastSeqRef = useRef(0);

  const setPendingTaskAlertsEnabled = useCallback((enabled: boolean) => {
    setPendingTaskAlertsState(enabled);
    try {
      window.localStorage.setItem(PENDING_TASK_ALERTS_KEY, String(enabled));
    } catch {
      // ignore storage errors
    }
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (
      msg: string,
      options?: { tone?: ToastTone; retryLabel?: string; onRetry?: () => void },
    ) => {
      const tone: ToastTone = options?.tone ?? 'success';
      const id = ++toastSeqRef.current;
      setToast({
        id,
        message: msg,
        tone,
        retryLabel: options?.retryLabel,
        onRetry: options?.onRetry,
      });
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      const durationMs = tone === 'error' ? 5800 : 3400;
      toastTimer.current = window.setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, durationMs);
    },
    [],
  );

  const persistDemoState = useCallback((next: Partial<LocalStoreShape>) => {
    setSyncState('syncing');
    const current = loadDemoStore();
    const merged: LocalStoreShape = { ...current, ...next };
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
    setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    setSyncState('synced');
  }, []);

  // Auth state subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setDemoMode(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load Local Preview Mode data when demoMode is active and no Firebase user
  useEffect(() => {
    if (!authReady || user || !demoMode) return;
    const store = loadDemoStore();
    setProfile(store.profile);
    setTasks(store.tasks);
    setHabits(store.habits);
    setHabitLogs(store.habitLogs);
    setGoals(store.goals);
    setReflections(store.reflections);
    setFoodLogs(store.foodLogs);
    setFitnessLogs(store.fitnessLogs);
    setExpenses(store.expenses);
    setBudgets(store.budgets);
    setReminders(store.reminders);
    setNotes(store.notes);
    setDiaryEntries(
      Array.isArray(store.diaryEntries)
        ? store.diaryEntries
        : buildSeedDemoStore().diaryEntries || [],
    );
    setSyncState('synced');
    setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  }, [authReady, user, demoMode]);

  // Firestore real-time listeners when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    setSyncState('syncing');
    setSyncError(null);

    const markSynced = () => {
      setSyncState(navigator.onLine ? 'synced' : 'offline');
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };

    const onError = (path: string) => (err: Error) => {
      setSyncState('error');
      setSyncError(err.message);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError; surfaced in syncError state
      }
    };

    // Ensure profile/main exists
    const profileRef = doc(db, `users/${uid}/profile`, 'main');
    getDoc(profileRef)
      .then((snap) => {
        if (!snap.exists()) {
          const cachedLang = window.localStorage.getItem('lifeos_preferred_language') === 'ta' ? 'ta' : 'en';
          const initialProfile = {
            ownerUid: uid,
            displayName: (user.displayName || '').slice(0, 120),
            email: (user.email || '').slice(0, 200),
            language: cachedLang,
            timezone: DEFAULT_TIMEZONE,
            theme: 'light',
            accentColor: 'teal',
            fontSize: 'large',
            density: 'comfortable',
            reducedMotion: false,
            defaultLandingPage: 'dashboard',
            dailyStepGoal: 6000,
            dailyWaterGoalMl: 2000,
            dailySleepGoalHours: 7.5,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          setDoc(profileRef, initialProfile).catch((err) => {
            try {
              handleFirestoreError(err, OperationType.CREATE, `users/${uid}/profile/main`);
            } catch {
              // handled
            }
          });
        }
      })
      .catch(() => {
        // Handled by snapshot listener
      });

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        profileRef,
        (snap) => {
          if (snap.exists()) {
            setProfile({ ...DEFAULT_PROFILE, ...(snap.data() as UserProfile), ownerUid: uid });
            markSynced();
          }
        },
        onError(`users/${uid}/profile/main`),
      ),
    );

    const subscribeCollection = <T extends { id: string }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      maxDocs = 250,
    ) => {
      const path = `users/${uid}/${colName}`;
      const q = query(collection(db, path), where('ownerUid', '==', uid), limit(maxDocs));
      const u = onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id }) as T);
          setter(items);
          markSynced();
        },
        onError(path),
      );
      unsubs.push(u);
    };

    subscribeCollection<TaskItem>('tasks', setTasks, 300);
    subscribeCollection<HabitItem>('habits', setHabits, 100);
    subscribeCollection<HabitLog>('habitLogs', setHabitLogs, 400);
    subscribeCollection<GoalItem>('goals', setGoals, 100);
    subscribeCollection<ReflectionEntry>('reflections', setReflections, 200);
    subscribeCollection<FoodLogEntry>('foodLogs', setFoodLogs, 300);
    subscribeCollection<FitnessLogEntry>('fitnessLogs', setFitnessLogs, 300);
    subscribeCollection<ExpenseItem>('expenses', setExpenses, 400);
    subscribeCollection<BudgetItem>('budgets', setBudgets, 100);
    subscribeCollection<ReminderItem>('reminders', setReminders, 100);
    subscribeCollection<NoteItem>('notes', setNotes, 250);
    subscribeCollection<DiaryEntry>('diaryEntries', setDiaryEntries, 365);

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user]);

  // Apply theme, accent color, font size, reduced motion to <html>
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = profile.theme === 'dark' || (profile.theme === 'system' && prefersDark);
      root.classList.toggle('dark', isDark);
    };
    applyTheme();
    root.setAttribute('data-accent', profile.accentColor || 'teal');
    root.setAttribute('data-font-size', profile.fontSize || 'large');
    root.setAttribute('data-reduced-motion', String(Boolean(profile.reducedMotion)));

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => {
      if (profile.theme === 'system') applyTheme();
    };
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [profile.theme, profile.accentColor, profile.fontSize, profile.reducedMotion]);

  const todayStr = useMemo(
    () => getTodayInTimezone(profile.timezone || DEFAULT_TIMEZONE),
    [profile.timezone],
  );

  const runGuardedWrite = useCallback(async <T,>(lockKey: string, action: () => Promise<T>): Promise<T> => {
    const previous = inFlightChains.current.get(lockKey) ?? Promise.resolve();
    const nextRun = previous
      .catch(() => undefined)
      .then(async () => {
        setSyncState('syncing');
        setSyncError(null);
        try {
          const res = await action();
          setSyncState(navigator.onLine ? 'synced' : 'offline');
          setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
          return res;
        } catch (err) {
          setSyncState('error');
          setSyncError(err instanceof Error ? err.message : 'Write failed');
          throw err;
        }
      });

    inFlightChains.current.set(lockKey, nextRun);
    try {
      return await nextRun;
    } finally {
      if (inFlightChains.current.get(lockKey) === nextRun) {
        inFlightChains.current.delete(lockKey);
      }
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const enterDemoMode = useCallback(() => {
    setDemoMode(true);
  }, []);

  const logout = useCallback(async () => {
    if (user) {
      await signOutUser();
    }
    setDemoMode(false);
    setTasks([]);
    setHabits([]);
    setHabitLogs([]);
    setGoals([]);
    setReflections([]);
    setFoodLogs([]);
    setFitnessLogs([]);
    setExpenses([]);
    setBudgets([]);
    setReminders([]);
    setNotes([]);
    setDiaryEntries([]);
  }, [user]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const merged = { ...profile, ...patch };
      setProfile(merged);
      if (!user) {
        if (demoMode) persistDemoState({ profile: merged });
        return;
      }
      const path = `users/${user.uid}/profile/main`;
      await runGuardedWrite('profile_update', async () => {
        try {
          const ref = doc(db, `users/${user.uid}/profile`, 'main');
          const snap = await getDoc(ref);
          const safePatch = stripUndefined({
            displayName: patch.displayName?.slice(0, 120),
            email: patch.email?.slice(0, 200),
            language: patch.language,
            theme: patch.theme,
            timezone: patch.timezone?.slice(0, 64),
            accentColor: patch.accentColor,
            fontSize: patch.fontSize,
            density: patch.density,
            reducedMotion: patch.reducedMotion,
            defaultLandingPage: patch.defaultLandingPage?.slice(0, 40),
            dailyStepGoal: patch.dailyStepGoal,
            dailyWaterGoalMl: patch.dailyWaterGoalMl,
            dailySleepGoalHours: patch.dailySleepGoalHours,
            updatedAt: serverTimestamp(),
          });
          if (snap.exists()) {
            await updateDoc(ref, safePatch);
          } else {
            await setDoc(
              ref,
              stripUndefined({
                ownerUid: user.uid,
                displayName: (merged.displayName || user.displayName || '').slice(0, 120),
                email: (merged.email || user.email || '').slice(0, 200),
                language: merged.language === 'ta' ? 'ta' : 'en',
                timezone: (merged.timezone || DEFAULT_TIMEZONE).slice(0, 64),
                theme: merged.theme || 'light',
                accentColor: merged.accentColor || 'teal',
                fontSize: merged.fontSize || 'large',
                density: merged.density || 'comfortable',
                reducedMotion: Boolean(merged.reducedMotion),
                defaultLandingPage: (merged.defaultLandingPage || 'dashboard').slice(0, 40),
                dailyStepGoal: merged.dailyStepGoal ?? 6000,
                dailyWaterGoalMl: merged.dailyWaterGoalMl ?? 2000,
                dailySleepGoalHours: merged.dailySleepGoalHours ?? 7.5,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }),
            );
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      });
    },
    [profile, user, demoMode, persistDemoState, runGuardedWrite],
  );

  // Generic Firestore/Demo CRUD helpers
  const saveEntity = useCallback(
    async <T extends { id: string; ownerUid: string }>(
      colName: keyof Omit<LocalStoreShape, 'profile'>,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      prefix: string,
      input: Omit<T, 'id' | 'ownerUid'> & { id?: string },
    ): Promise<string> => {
      const isEdit = Boolean(input.id);
      const id = input.id || makeId(prefix);
      const uid = user?.uid || 'preview_user';

      if (!user) {
        const record = { ...input, id, ownerUid: uid } as T;
        setter((prev) => {
          const next = isEdit ? prev.map((x) => (x.id === id ? record : x)) : [record, ...prev];
          persistDemoState({ [colName]: next } as Partial<LocalStoreShape>);
          return next;
        });
        return id;
      }

      const path = `users/${uid}/${colName}/${id}`;
      await runGuardedWrite(path, async () => {
        try {
          const ref = doc(db, `users/${uid}/${colName}`, id);
          const clean = stripUndefined({ ...input, id: undefined });
          delete clean.id;
          delete clean.createdAt;
          delete clean.updatedAt;
          delete clean.ownerUid;
          if (colName === 'expenses' && typeof clean.amountPaise === 'number') {
            clean.amountPaise = Math.max(1, Math.round(clean.amountPaise));
          }

          if (isEdit) {
            await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ...clean,
              ownerUid: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
        }
      });
      return id;
    },
    [user, persistDemoState, runGuardedWrite],
  );

  const patchEntity = useCallback(
    async <T extends { id: string }>(
      colName: keyof Omit<LocalStoreShape, 'profile'>,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      id: string,
      patch: Partial<T>,
    ) => {
      if (!user) {
        setter((prev) => {
          const next = prev.map((x) => (x.id === id ? { ...x, ...patch } : x));
          persistDemoState({ [colName]: next } as Partial<LocalStoreShape>);
          return next;
        });
        return;
      }
      const uid = user.uid;
      const path = `users/${uid}/${colName}/${id}`;
      await runGuardedWrite(path, async () => {
        try {
          const ref = doc(db, `users/${uid}/${colName}`, id);
          const clean = stripUndefined(patch as Record<string, unknown>);
          delete clean.id;
          delete clean.ownerUid;
          delete clean.createdAt;
          await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      });
    },
    [user, persistDemoState, runGuardedWrite],
  );

  const removeEntity = useCallback(
    async <T extends { id: string }>(
      colName: keyof Omit<LocalStoreShape, 'profile'>,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      id: string,
    ) => {
      if (!user) {
        setter((prev) => {
          const next = prev.filter((x) => x.id !== id);
          persistDemoState({ [colName]: next } as Partial<LocalStoreShape>);
          return next;
        });
        return;
      }
      const uid = user.uid;
      const path = `users/${uid}/${colName}/${id}`;
      await runGuardedWrite(`del_${path}`, async () => {
        try {
          await deleteDoc(doc(db, `users/${uid}/${colName}`, id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      });
    },
    [user, persistDemoState, runGuardedWrite],
  );

  const toggleHabitLog = useCallback(
    async (habitId: string, date: string, completed: boolean, note?: string) => {
      const logId = `${habitId}_${date}`;
      const uid = user?.uid || 'preview_user';

      if (!user) {
        setHabitLogs((prev) => {
          const exists = prev.some((l) => l.id === logId);
          const next = exists
            ? prev.map((l) => (l.id === logId ? { ...l, completed, note } : l))
            : [...prev, { id: logId, ownerUid: uid, habitId, date, completed, note }];
          persistDemoState({ habitLogs: next });
          return next;
        });
        return;
      }

      const path = `users/${uid}/habitLogs/${logId}`;
      await runGuardedWrite(path, async () => {
        try {
          const ref = doc(db, `users/${uid}/habitLogs`, logId);
          const existingSnap = await getDoc(ref);
          if (existingSnap.exists()) {
            await updateDoc(ref, stripUndefined({ completed, note, updatedAt: serverTimestamp() }));
          } else {
            await setDoc(
              ref,
              stripUndefined({
                ownerUid: uid,
                habitId,
                date,
                completed,
                note,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }),
            );
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      });
    },
    [user, persistDemoState, runGuardedWrite],
  );

  const saveDiaryEntry = useCallback(
    async (input: {
      entryDate: string;
      title?: string;
      pages: DiaryPage[];
      language: Language;
      isDraft?: boolean;
    }): Promise<string> => {
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(input.entryDate) ? input.entryDate : todayStr;
      const entryId = diaryDocIdForDate(safeDate);
      const normalizedPages = normalizeDiaryPages(input.pages);
      const safeTitle = (input.title ?? '').trim().slice(0, 200);
      const safeLang: Language = input.language === 'ta' ? 'ta' : 'en';
      const isDraft = Boolean(input.isDraft);
      const uid = user?.uid || 'preview_user';

      if (!user) {
        const record: DiaryEntry = {
          id: entryId,
          ownerUid: uid,
          entryDate: safeDate,
          title: safeTitle || undefined,
          pageCount: normalizedPages.length,
          pages: normalizedPages,
          language: safeLang,
          isDraft,
          updatedAt: new Date().toISOString(),
        };
        setDiaryEntries((prev) => {
          const exists = prev.some((d) => d.id === entryId);
          const next = exists
            ? prev.map((d) => (d.id === entryId ? record : d))
            : [record, ...prev];
          persistDemoState({ diaryEntries: next });
          return next;
        });
        return entryId;
      }

      const path = `users/${uid}/diaryEntries/${entryId}`;
      await runGuardedWrite(path, async () => {
        try {
          const ref = doc(db, `users/${uid}/diaryEntries`, entryId);
          const existingSnap = await getDoc(ref);
          const updatePayload = stripUndefined({
            title: safeTitle,
            pageCount: normalizedPages.length,
            pages: normalizedPages,
            language: safeLang,
            isDraft,
            updatedAt: serverTimestamp(),
          });

          if (existingSnap.exists()) {
            await updateDoc(ref, updatePayload);
          } else {
            await setDoc(
              ref,
              stripUndefined({
                ownerUid: uid,
                entryDate: safeDate,
                title: safeTitle,
                pageCount: normalizedPages.length,
                pages: normalizedPages,
                language: safeLang,
                isDraft,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }),
            );
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      });

      return entryId;
    },
    [user, todayStr, persistDemoState, runGuardedWrite],
  );

  const deleteDiaryEntry = useCallback(
    async (entryDate: string) => {
      const entryId = diaryDocIdForDate(entryDate);
      await removeEntity('diaryEntries', setDiaryEntries, entryId);
    },
    [removeEntity],
  );

  const exportAllJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'LIFEOS',
      version: 2,
      profile,
      tasks,
      habits,
      habitLogs,
      goals,
      reflections,
      foodLogs,
      fitnessLogs,
      expenses,
      budgets,
      reminders,
      notes,
      diaryEntries,
    };
    return JSON.stringify(payload, null, 2);
  }, [profile, tasks, habits, habitLogs, goals, reflections, foodLogs, fitnessLogs, expenses, budgets, reminders, notes, diaryEntries]);

  const restoreFromJson = useCallback(
    async (rawJson: string): Promise<number> => {
      const parsed = JSON.parse(rawJson) as Partial<LocalStoreShape>;
      let restored = 0;

      if (Array.isArray(parsed.tasks)) {
        for (const t of parsed.tasks.slice(0, 100)) {
          if (t.title && t.plannedDate) {
            await saveEntity('tasks', setTasks, 'task', {
              title: String(t.title).slice(0, 200),
              description: t.description?.slice(0, 1000),
              category: t.category || 'personal',
              priority: t.priority || 'medium',
              plannedDate: t.plannedDate,
              startTime: t.startTime,
              endTime: t.endTime,
              estimatedMinutes: t.estimatedMinutes,
              reminderTime: t.reminderTime,
              status: t.status || 'pending',
              isExtra: Boolean(t.isExtra),
              notes: t.notes?.slice(0, 1000),
              recurrence: t.recurrence || 'none',
            });
            restored += 1;
          }
        }
      }
      if (Array.isArray(parsed.expenses)) {
        for (const e of parsed.expenses.slice(0, 100)) {
          if (e.description && e.amountPaise > 0 && e.date) {
            await saveEntity('expenses', setExpenses, 'exp', {
              amountPaise: Math.round(e.amountPaise),
              type: e.type || 'expense',
              category: e.category || 'other',
              date: e.date,
              description: String(e.description).slice(0, 200),
              paymentMethod: e.paymentMethod || 'cash',
              isRecurring: Boolean(e.isRecurring),
              notes: e.notes?.slice(0, 500),
            });
            restored += 1;
          }
        }
      }
      if (Array.isArray(parsed.notes)) {
        for (const n of parsed.notes.slice(0, 100)) {
          if (n.title && n.kind) {
            await saveEntity('notes', setNotes, 'note', {
              kind: n.kind,
              title: String(n.title).slice(0, 200),
              content: n.content?.slice(0, 3000),
              category: n.category?.slice(0, 60),
              checked: n.checked,
              phone: n.phone?.slice(0, 40),
              relation: n.relation?.slice(0, 80),
              date: n.date?.slice(0, 10),
              outcome: n.outcome?.slice(0, 1000),
            });
            restored += 1;
          }
        }
      }
      return restored;
    },
    [saveEntity],
  );

  const deleteAllUserData = useCallback(async () => {
    if (!user) {
      const emptyStore: LocalStoreShape = {
        profile,
        tasks: [],
        habits: [],
        habitLogs: [],
        goals: [],
        reflections: [],
        foodLogs: [],
        fitnessLogs: [],
        expenses: [],
        budgets: [],
        reminders: [],
        notes: [],
        diaryEntries: [],
      };
      setTasks([]);
      setHabits([]);
      setHabitLogs([]);
      setGoals([]);
      setReflections([]);
      setFoodLogs([]);
      setFitnessLogs([]);
      setExpenses([]);
      setBudgets([]);
      setReminders([]);
      setNotes([]);
      setDiaryEntries([]);
      persistDemoState(emptyStore);
      return;
    }

    const uid = user.uid;
    const allDeletions: Promise<void>[] = [
      ...tasks.map((d) => deleteDoc(doc(db, `users/${uid}/tasks`, d.id))),
      ...habits.map((d) => deleteDoc(doc(db, `users/${uid}/habits`, d.id))),
      ...habitLogs.map((d) => deleteDoc(doc(db, `users/${uid}/habitLogs`, d.id))),
      ...goals.map((d) => deleteDoc(doc(db, `users/${uid}/goals`, d.id))),
      ...reflections.map((d) => deleteDoc(doc(db, `users/${uid}/reflections`, d.id))),
      ...foodLogs.map((d) => deleteDoc(doc(db, `users/${uid}/foodLogs`, d.id))),
      ...fitnessLogs.map((d) => deleteDoc(doc(db, `users/${uid}/fitnessLogs`, d.id))),
      ...expenses.map((d) => deleteDoc(doc(db, `users/${uid}/expenses`, d.id))),
      ...budgets.map((d) => deleteDoc(doc(db, `users/${uid}/budgets`, d.id))),
      ...reminders.map((d) => deleteDoc(doc(db, `users/${uid}/reminders`, d.id))),
      ...notes.map((d) => deleteDoc(doc(db, `users/${uid}/notes`, d.id))),
      ...diaryEntries.map((d) => deleteDoc(doc(db, `users/${uid}/diaryEntries`, d.id))),
    ];
    await Promise.all(allDeletions);
  }, [user, profile, tasks, habits, habitLogs, goals, reflections, foodLogs, fitnessLogs, expenses, budgets, reminders, notes, diaryEntries, persistDemoState]);

  const value = useMemo<LifeOSContextValue>(
    () => ({
      authReady,
      user,
      demoMode,
      isAuthenticated: Boolean(user) || demoMode,
      syncState,
      lastSyncedAt,
      syncError,
      todayStr,
      profile,
      tasks,
      habits,
      habitLogs,
      goals,
      reflections,
      foodLogs,
      fitnessLogs,
      expenses,
      budgets,
      reminders,
      notes,
      diaryEntries,
      toast,
      toastMessage: toast?.message ?? null,
      showToast,
      dismissToast,
      pendingTaskAlertsEnabled,
      setPendingTaskAlertsEnabled,
      loginWithGoogle,
      enterDemoMode,
      logout,
      updateProfile,
      saveTask: (input) => saveEntity('tasks', setTasks, 'task', input),
      updateTask: (id, patch) => patchEntity('tasks', setTasks, id, patch),
      deleteTask: (id) => removeEntity('tasks', setTasks, id),
      saveHabit: (input) => saveEntity('habits', setHabits, 'habit', input),
      updateHabit: (id, patch) => patchEntity('habits', setHabits, id, patch),
      deleteHabit: (id) => removeEntity('habits', setHabits, id),
      toggleHabitLog,
      saveGoal: (input) => saveEntity('goals', setGoals, 'goal', input),
      updateGoal: (id, patch) => patchEntity('goals', setGoals, id, patch),
      deleteGoal: (id) => removeEntity('goals', setGoals, id),
      saveReflection: (input) => saveEntity('reflections', setReflections, 'ref', input),
      deleteReflection: (id) => removeEntity('reflections', setReflections, id),
      saveFoodLog: (input) => saveEntity('foodLogs', setFoodLogs, 'food', input),
      deleteFoodLog: (id) => removeEntity('foodLogs', setFoodLogs, id),
      saveFitnessLog: (input) => saveEntity('fitnessLogs', setFitnessLogs, 'fit', input),
      deleteFitnessLog: (id) => removeEntity('fitnessLogs', setFitnessLogs, id),
      saveExpense: (input) => saveEntity('expenses', setExpenses, 'exp', input),
      updateExpense: (id, patch) => patchEntity('expenses', setExpenses, id, patch),
      deleteExpense: (id) => removeEntity('expenses', setExpenses, id),
      saveBudget: (input) => saveEntity('budgets', setBudgets, 'bud', input),
      deleteBudget: (id) => removeEntity('budgets', setBudgets, id),
      saveReminder: (input) => saveEntity('reminders', setReminders, 'rem', input),
      updateReminder: (id, patch) => patchEntity('reminders', setReminders, id, patch),
      deleteReminder: (id) => removeEntity('reminders', setReminders, id),
      saveNote: (input) => saveEntity('notes', setNotes, 'note', input),
      updateNote: (id, patch) => patchEntity('notes', setNotes, id, patch),
      deleteNote: (id) => removeEntity('notes', setNotes, id),
      saveDiaryEntry,
      deleteDiaryEntry,
      exportAllJson,
      restoreFromJson,
      deleteAllUserData,
    }),
    [
      authReady, user, demoMode, syncState, lastSyncedAt, syncError, todayStr,
      profile, tasks, habits, habitLogs, goals, reflections, foodLogs, fitnessLogs,
      expenses, budgets, reminders, notes, diaryEntries, toast, showToast, dismissToast,
      pendingTaskAlertsEnabled, setPendingTaskAlertsEnabled,
      loginWithGoogle, enterDemoMode, logout, updateProfile, saveEntity,
      patchEntity, removeEntity, toggleHabitLog, saveDiaryEntry, deleteDiaryEntry,
      exportAllJson, restoreFromJson, deleteAllUserData,
    ],
  );

  return <LifeOSContext.Provider value={value}>{children}</LifeOSContext.Provider>;
};

export function useLifeOS() {
  const ctx = useContext(LifeOSContext);
  if (!ctx) throw new Error('useLifeOS must be used within LifeOSProvider');
  return ctx;
}
