export type RouteId =
  | 'dashboard'
  | 'calendar'
  | 'tasks'
  | 'habits'
  | 'finance'
  | 'goals'
  | 'notes'
  | 'focus'
  | 'settings';

export type ToggleableFeatureKey =
  | 'calendar'
  | 'tasks'
  | 'habits'
  | 'finance'
  | 'goals'
  | 'notes'
  | 'focus'
  | 'wellness';

export type EnabledFeatures = Record<ToggleableFeatureKey, boolean>;

// 5-level flag priorities: p1 (critical/red) -> p5 (low/slate)
export type TaskPriority = 'p1' | 'p2' | 'p3' | 'p4' | 'p5';
export type LegacyTaskPriority = 'urgent' | 'high' | 'medium' | 'low';

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type DefaultTaskCategory =
  | 'work'
  | 'personal'
  | 'health'
  | 'finance'
  | 'learning'
  | 'home';

// Supports built-in category keys as well as custom user-defined category ids
export type TaskCategory = string;

export interface CustomCategory {
  id: string;
  label: string;
  color: 'teal' | 'sky' | 'indigo' | 'amber' | 'rose' | 'emerald' | 'slate';
}

export type RecurrenceType = 'none' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurrenceRule {
  type: RecurrenceType;
  interval: number; // e.g., every 2 hours, every 3 days, every 2 weeks
  weekdays?: number[]; // Iranian weekday indices: 0=Sat .. 6=Fri
  monthDays?: number[]; // 1..31 (Jalali day of month)
  yearMonths?: number[]; // 1..12 (Jalali month)
  times?: string[]; // specific HH:mm schedule times e.g. ['09:00', '18:00']
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  dueDate: string; // Gregorian ISO YYYY-MM-DD (or empty string if undated)
  dueTime?: string; // HH:mm
  priority: TaskPriority;
  status: TaskStatus;
  category: TaskCategory;
  project: string;
  recurrence: RecurrenceType;
  recurrenceRule?: RecurrenceRule;
  subtasks: Subtask[];
  createdAt: string;
  completedAt?: string;
}

export type EventCategory = 'meeting' | 'personal' | 'health' | 'family' | 'deadline' | 'birthday';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // Gregorian ISO YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  allDay?: boolean;
  location?: string;
  description?: string;
  category: EventCategory;
}

export type HabitFrequency = 'daily' | 'weekdays' | 'custom';

export interface Habit {
  id: string;
  title: string;
  description?: string;
  category: TaskCategory;
  targetPerWeek: number; // 1..7
  unit?: string; // e.g., 'صفحه', 'دقیقه', 'لیوان'
  targetAmount?: number;
  reminderTime?: string;
  completedDates: string[]; // array of Gregorian ISO YYYY-MM-DD
  createdAt: string;
  archived?: boolean;
}

export type MoodValue = 'great' | 'good' | 'neutral' | 'tired' | 'stressed';

export interface DailyWellnessLog {
  date: string; // Gregorian ISO YYYY-MM-DD
  waterGlasses: number;
  sleepHours: number;
  mood?: MoodValue;
  note?: string;
}

export type TransactionType = 'income' | 'expense';

export type FinanceCategory =
  | 'salary'
  | 'freelance'
  | 'investment'
  | 'other_income'
  | 'food'
  | 'housing'
  | 'transport'
  | 'health'
  | 'entertainment'
  | 'education'
  | 'shopping'
  | 'bills'
  | 'other_expense';

export interface Transaction {
  id: string;
  title: string;
  type: TransactionType;
  amount: number; // in Tomans
  category: FinanceCategory;
  date: string; // Gregorian ISO YYYY-MM-DD
  note?: string;
}

export interface CategoryBudget {
  category: FinanceCategory;
  limit: number; // monthly limit in Tomans
}

export interface RecurringBill {
  id: string;
  title: string;
  amount: number;
  category: FinanceCategory;
  dueDayOfJalaliMonth: number; // 1..30
  paidMonths: string[]; // e.g. ['1405-10']
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  folder: 'personal' | 'work' | 'ideas' | 'lists';
  tags: string[];
  pinned: boolean;
  updatedAt: string; // ISO datetime
  date: string; // Gregorian ISO YYYY-MM-DD
}

export interface JournalEntry {
  date: string; // Gregorian ISO YYYY-MM-DD
  gratitude: string[];
  highlight: string;
  tomorrowFocus: string;
  freeform: string;
  updatedAt: string;
}

export interface GoalMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  targetDate: string; // Gregorian ISO YYYY-MM-DD
  milestones: GoalMilestone[];
  createdAt: string;
}

export interface FocusSession {
  id: string;
  date: string; // Gregorian ISO YYYY-MM-DD
  durationMinutes: number;
  mode: 'focus' | 'short_break' | 'long_break';
  taskId?: string;
  taskTitle?: string;
  completedAt: string; // ISO datetime
}

export interface AppSettings {
  userName: string;
  theme: 'light' | 'dark';
  persianDigits: boolean;
  dailyWaterGoal: number;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  soundEnabled: boolean;
  enabledFeatures: EnabledFeatures;
  customCategories: CustomCategory[];
}

export interface AppData {
  version: number;
  tasks: Task[];
  events: CalendarEvent[];
  habits: Habit[];
  wellnessLogs: Record<string, DailyWellnessLog>;
  transactions: Transaction[];
  budgets: CategoryBudget[];
  recurringBills: RecurringBill[];
  notes: NoteItem[];
  journalEntries: Record<string, JournalEntry>;
  goals: Goal[];
  focusSessions: FocusSession[];
  settings: AppSettings;
}

export interface JalaliDate {
  jy: number;
  jm: number; // 1..12
  jd: number; // 1..31
}

export interface GregorianDate {
  gy: number;
  gm: number; // 1..12
  gd: number; // 1..31
}
