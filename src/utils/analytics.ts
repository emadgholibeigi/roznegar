import type {
  AppData,
  CategoryBudget,
  CustomCategory,
  DefaultTaskCategory,
  FinanceCategory,
  Goal,
  Habit,
  LegacyTaskPriority,
  Task,
  TaskCategory,
  TaskPriority,
  Transaction,
} from '../types/app';
import { addDaysIso, getJalaliMonthKey, getJalaliWeekDates, isoToJalali } from './jalali';

export const PRIORITY_KEYS: TaskPriority[] = ['p1', 'p2', 'p3', 'p4', 'p5'];

export const PRIORITY_ORDER: Record<TaskPriority, number> = {
  p1: 0,
  p2: 1,
  p3: 2,
  p4: 3,
  p5: 4,
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  p1: 'خیلی فوری',
  p2: 'مهم',
  p3: 'متوسط',
  p4: 'معمولی',
  p5: 'کم‌اهمیت',
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; flagClass: string; textClass: string; bgSoftClass: string; ringClass: string }
> = {
  p1: {
    label: 'خیلی فوری',
    flagClass: 'text-red-600 fill-red-500 dark:text-red-400 dark:fill-red-500/80',
    textClass: 'text-red-600 dark:text-red-400',
    bgSoftClass: 'bg-red-50 dark:bg-red-950/40',
    ringClass: 'ring-red-500/60',
  },
  p2: {
    label: 'مهم',
    flagClass: 'text-orange-500 fill-orange-400 dark:text-orange-400 dark:fill-orange-500/80',
    textClass: 'text-orange-600 dark:text-orange-400',
    bgSoftClass: 'bg-orange-50 dark:bg-orange-950/40',
    ringClass: 'ring-orange-500/60',
  },
  p3: {
    label: 'متوسط',
    flagClass: 'text-amber-500 fill-amber-400 dark:text-amber-400 dark:fill-amber-400/80',
    textClass: 'text-amber-700 dark:text-amber-400',
    bgSoftClass: 'bg-amber-50 dark:bg-amber-950/40',
    ringClass: 'ring-amber-500/60',
  },
  p4: {
    label: 'معمولی',
    flagClass: 'text-sky-600 fill-sky-400 dark:text-sky-400 dark:fill-sky-400/75',
    textClass: 'text-sky-700 dark:text-sky-400',
    bgSoftClass: 'bg-sky-50 dark:bg-sky-950/40',
    ringClass: 'ring-sky-500/60',
  },
  p5: {
    label: 'کم‌اهمیت',
    flagClass: 'text-slate-400 fill-slate-300 dark:text-slate-500 dark:fill-slate-600',
    textClass: 'text-slate-500 dark:text-slate-400',
    bgSoftClass: 'bg-slate-100 dark:bg-slate-800/70',
    ringClass: 'ring-slate-400/60',
  },
};

export function normalizePriority(raw: TaskPriority | LegacyTaskPriority | string | undefined): TaskPriority {
  if (raw === 'p1' || raw === 'p2' || raw === 'p3' || raw === 'p4' || raw === 'p5') return raw;
  switch (raw) {
    case 'urgent':
      return 'p1';
    case 'high':
      return 'p2';
    case 'medium':
      return 'p3';
    case 'low':
      return 'p5';
    default:
      return 'p3';
  }
}

export const TASK_CATEGORY_LABELS: Record<DefaultTaskCategory, string> = {
  work: 'کاری',
  personal: 'شخصی',
  health: 'سلامتی',
  finance: 'مالی',
  learning: 'یادگیری',
  home: 'خانه',
};

export const CATEGORY_COLORS: Record<CustomCategory['color'], { dot: string; text: string }> = {
  teal: { dot: 'bg-teal-500', text: 'text-teal-700 dark:text-teal-400' },
  sky: { dot: 'bg-sky-500', text: 'text-sky-700 dark:text-sky-400' },
  indigo: { dot: 'bg-indigo-500', text: 'text-indigo-700 dark:text-indigo-400' },
  amber: { dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-400' },
  rose: { dot: 'bg-rose-500', text: 'text-rose-700 dark:text-rose-400' },
  emerald: { dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
  slate: { dot: 'bg-slate-400', text: 'text-slate-600 dark:text-slate-400' },
};

export function getAllCategories(customCategories: CustomCategory[] = []): CustomCategory[] {
  const builtins: CustomCategory[] = [
    { id: 'work', label: TASK_CATEGORY_LABELS.work, color: 'indigo' },
    { id: 'personal', label: TASK_CATEGORY_LABELS.personal, color: 'teal' },
    { id: 'health', label: TASK_CATEGORY_LABELS.health, color: 'emerald' },
    { id: 'finance', label: TASK_CATEGORY_LABELS.finance, color: 'amber' },
    { id: 'learning', label: TASK_CATEGORY_LABELS.learning, color: 'sky' },
    { id: 'home', label: TASK_CATEGORY_LABELS.home, color: 'rose' },
  ];
  return [...builtins, ...customCategories];
}

export function getCategoryLabel(category: TaskCategory, customCategories: CustomCategory[] = []): string {
  if (category in TASK_CATEGORY_LABELS) {
    return TASK_CATEGORY_LABELS[category as DefaultTaskCategory];
  }
  const found = customCategories.find((c) => c.id === category);
  return found?.label ?? category;
}

export function getCategoryColorDot(
  category: TaskCategory,
  customCategories: CustomCategory[] = []
): string {
  const found = getAllCategories(customCategories).find((c) => c.id === category);
  return CATEGORY_COLORS[found?.color ?? 'slate'].dot;
}

export const FINANCE_CATEGORY_LABELS: Record<FinanceCategory, string> = {
  salary: 'حقوق',
  freelance: 'پروژه آزاد',
  investment: 'سرمایه‌گذاری',
  other_income: 'سایر درآمدها',
  food: 'خوراک و کافه',
  housing: 'مسکن و اجاره',
  transport: 'حمل‌ونقل',
  health: 'سلامت و درمان',
  entertainment: 'تفریح و سفر',
  education: 'آموزش و کتاب',
  shopping: 'خرید و پوشاک',
  bills: 'قبض و اشتراک',
  other_expense: 'سایر هزینه‌ها',
};

export const INCOME_CATEGORIES: FinanceCategory[] = [
  'salary',
  'freelance',
  'investment',
  'other_income',
];

export const EXPENSE_CATEGORIES: FinanceCategory[] = [
  'food',
  'housing',
  'transport',
  'health',
  'entertainment',
  'education',
  'shopping',
  'bills',
  'other_expense',
];

export interface EisenhowerGroups {
  doFirst: Task[]; // urgent + high
  schedule: Task[]; // high without urgent / important (represented via high+medium split)
  delegate: Task[]; // urgent or medium due soon
  eliminate: Task[]; // low
}

export function groupTasksEisenhower(tasks: Task[], todayIso: string): EisenhowerGroups {
  const open = tasks.filter((t) => t.status !== 'done');
  const doFirst: Task[] = [];
  const schedule: Task[] = [];
  const delegate: Task[] = [];
  const eliminate: Task[] = [];

  for (const task of open) {
    const p = normalizePriority(task.priority);
    const isDueSoon = task.dueDate !== '' && task.dueDate <= addDaysIso(todayIso, 2);
    if (p === 'p1' || (p === 'p2' && isDueSoon)) {
      doFirst.push(task);
    } else if (p === 'p2' || (p === 'p3' && !isDueSoon)) {
      schedule.push(task);
    } else if (p === 'p3' || p === 'p4') {
      delegate.push(task);
    } else {
      eliminate.push(task);
    }
  }

  return { doFirst, schedule, delegate, eliminate };
}

export function sortTasks(
  tasks: Task[],
  sortBy: 'priority' | 'dueDate' | 'newest'
): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.status === 'done' && b.status !== 'done') return 1;
    if (a.status !== 'done' && b.status === 'done') return -1;

    if (sortBy === 'priority') {
      const diff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (diff !== 0) return diff;
      return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
    }
    if (sortBy === 'dueDate') {
      const diff = (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      if (diff !== 0) return diff;
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function computeSubtaskProgress(task: Task): { done: number; total: number; percent: number } {
  const total = task.subtasks.length;
  if (total === 0) return { done: 0, total: 0, percent: task.status === 'done' ? 100 : 0 };
  const done = task.subtasks.filter((s) => s.done).length;
  return { done, total, percent: Math.round((done / total) * 100) };
}

export function computeHabitStreak(habit: Habit, todayIso: string): number {
  const dateSet = new Set(habit.completedDates);
  let cursor = dateSet.has(todayIso) ? todayIso : addDaysIso(todayIso, -1);
  let streak = 0;
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = addDaysIso(cursor, -1);
  }
  return streak;
}

export function computeHabitLongestStreak(habit: Habit): number {
  if (habit.completedDates.length === 0) return 0;
  const sorted = Array.from(new Set(habit.completedDates)).sort();
  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    if (addDaysIso(sorted[i - 1], 1) === sorted[i]) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

export function computeHabitWeeklyRate(habit: Habit, todayIso: string): {
  done: number;
  target: number;
  percent: number;
} {
  const weekDates = getJalaliWeekDates(todayIso);
  const set = new Set(habit.completedDates);
  const done = weekDates.filter((d) => set.has(d)).length;
  const target = Math.max(1, Math.min(7, habit.targetPerWeek));
  return {
    done,
    target,
    percent: Math.min(100, Math.round((done / target) * 100)),
  };
}

export interface MonthlyFinanceSummary {
  monthKey: string;
  income: number;
  expense: number;
  net: number;
  savingsRate: number;
  byCategory: { category: FinanceCategory; amount: number; share: number }[];
  budgetStatuses: {
    category: FinanceCategory;
    limit: number;
    spent: number;
    percent: number;
    status: 'ok' | 'warning' | 'over';
  }[];
}

export function computeMonthlyFinanceSummary(
  transactions: Transaction[],
  budgets: CategoryBudget[],
  jalaliMonthKey: string
): MonthlyFinanceSummary {
  const monthTx = transactions.filter((t) => getJalaliMonthKey(t.date) === jalaliMonthKey);
  let income = 0;
  let expense = 0;
  const expenseMap = new Map<FinanceCategory, number>();

  for (const tx of monthTx) {
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      expense += tx.amount;
      expenseMap.set(tx.category, (expenseMap.get(tx.category) ?? 0) + tx.amount);
    }
  }

  const net = income - expense;
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;

  const byCategory = Array.from(expenseMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      share: expense > 0 ? Math.round((amount / expense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const budgetStatuses = budgets.map((b) => {
    const spent = expenseMap.get(b.category) ?? 0;
    const percent = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
    const status: 'ok' | 'warning' | 'over' =
      percent > 100 ? 'over' : percent >= 80 ? 'warning' : 'ok';
    return { category: b.category, limit: b.limit, spent, percent, status };
  });

  return {
    monthKey: jalaliMonthKey,
    income,
    expense,
    net,
    savingsRate,
    byCategory,
    budgetStatuses,
  };
}

export function computeGoalProgress(goal: Goal): { done: number; total: number; percent: number } {
  const total = goal.milestones.length;
  if (total === 0) return { done: 0, total: 0, percent: 0 };
  const done = goal.milestones.filter((m) => m.done).length;
  return { done, total, percent: Math.round((done / total) * 100) };
}

export function computeSixMonthTrend(
  transactions: Transaction[],
  currentMonthKey: string
): { monthKey: string; jy: number; jm: number; income: number; expense: number }[] {
  const [yStr, mStr] = currentMonthKey.split('-');
  const baseY = Number(yStr);
  const baseM = Number(mStr);
  const result: { monthKey: string; jy: number; jm: number; income: number; expense: number }[] = [];

  for (let i = 5; i >= 0; i -= 1) {
    const total = baseY * 12 + (baseM - 1) - i;
    const jy = Math.floor(total / 12);
    const jm = ((total % 12) + 12) % 12 + 1;
    const key = `${jy}-${jm < 10 ? `0${jm}` : jm}`;
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      const j = isoToJalali(tx.date);
      if (j.jy === jy && j.jm === jm) {
        if (tx.type === 'income') income += tx.amount;
        else expense += tx.amount;
      }
    }
    result.push({ monthKey: key, jy, jm, income, expense });
  }
  return result;
}

export function validateBackupPayload(raw: unknown): raw is AppData {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Partial<AppData>;
  return (
    Array.isArray(obj.tasks) &&
    Array.isArray(obj.events) &&
    Array.isArray(obj.habits) &&
    Array.isArray(obj.transactions) &&
    Array.isArray(obj.notes) &&
    Array.isArray(obj.goals) &&
    typeof obj.settings === 'object' &&
    obj.settings !== null
  );
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function csvEscape(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
