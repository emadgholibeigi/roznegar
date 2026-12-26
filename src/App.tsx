import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  CalendarDays,
  CheckSquare,
  Flame,
  LayoutGrid,
  Menu,
  Moon,
  NotebookPen,
  Plus,
  Search,
  Settings,
  Sun,
  Target,
  Timer,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import type {
  AppData,
  AppSettings,
  CalendarEvent,
  CategoryBudget,
  CustomCategory,
  FocusSession,
  Goal,
  Habit,
  JournalEntry,
  MoodValue,
  NoteItem,
  RecurringBill,
  RouteId,
  Task,
  TaskStatus,
  ToggleableFeatureKey,
  Transaction,
} from './types/app';
import { formatDigits, formatJalaliDate, getTodayIso, isoToJalali } from './utils/jalali';
import { generateId } from './utils/analytics';
import { DEFAULT_SETTINGS, createSeedData } from './utils/storage';
import type { SyncEngine } from './sync/engine';
import type { Session } from './sync/database';
import { AccountPanel, SyncIndicator } from './auth/AccountPanel';
import { computeNextOccurrence, isRecurringTask } from './utils/recurrence';
import { playSound } from './utils/sound';
import { DashboardView } from './views/DashboardView';
import { CalendarView } from './views/CalendarView';
import { TasksView } from './views/TasksView';
import { HabitsView } from './views/HabitsView';
import { FinanceView } from './views/FinanceView';
import { GoalsView } from './views/GoalsView';
import { NotesView } from './views/NotesView';
import { FocusView } from './views/FocusView';
import { SettingsView } from './views/SettingsView';
import { TaskFormModal } from './components/TaskFormModal';
import { BatchTaskModal } from './components/BatchTaskModal';
import { EventFormModal } from './components/EventFormModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Modal } from './components/Modal';
import { QuickSearchModal } from './components/QuickSearchModal';

interface NavItem {
  id: RouteId;
  label: string;
  shortLabel: string;
  icon: typeof LayoutGrid;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'امروز', shortLabel: 'امروز', icon: LayoutGrid },
  { id: 'calendar', label: 'تقویم شمسی', shortLabel: 'تقویم', icon: CalendarDays },
  { id: 'tasks', label: 'کارها', shortLabel: 'کارها', icon: CheckSquare },
  { id: 'habits', label: 'عادت‌ها', shortLabel: 'عادت‌ها', icon: Flame },
  { id: 'finance', label: 'خرج و دخل', shortLabel: 'پول', icon: Wallet },
  { id: 'goals', label: 'هدف‌ها', shortLabel: 'هدف‌ها', icon: Target },
  { id: 'notes', label: 'یادداشت‌ها', shortLabel: 'یادداشت', icon: NotebookPen },
  { id: 'focus', label: 'تایمر تمرکز', shortLabel: 'تمرکز', icon: Timer },
];

const MOBILE_PRIMARY_IDS: RouteId[] = ['dashboard', 'calendar', 'tasks', 'habits'];

export default function App({ engine, onLogout, onSession }: { engine: SyncEngine; onLogout: () => Promise<void>; onSession: (session: Session) => Promise<void> }) {
  const [todayIso, setTodayIso] = useState(() => getTodayIso());
  const { account } = useSyncExternalStore(engine.subscribe, engine.snapshot);
  const data = account.data;
  const setData = engine.update;
  const [route, setRoute] = useState<RouteId>('dashboard');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Modals
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskDraft, setTaskDraft] = useState<Partial<Task> | null>(null);
  const [taskDefaultDate, setTaskDefaultDate] = useState<string | undefined>(undefined);
  const [taskDefaultTime, setTaskDefaultTime] = useState<string | undefined>(undefined);

  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchInitialText, setBatchInitialText] = useState<string | undefined>(undefined);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [eventDefaultDate, setEventDefaultDate] = useState<string | undefined>(undefined);
  const [eventDefaultTime, setEventDefaultTime] = useState<string | undefined>(undefined);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    action: () => void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'تأیید',
    action: () => {},
  });

  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [data.settings.theme]);

  useEffect(() => {
    if (!toast) return;
    const delay = toast.undo ? 4800 : 2800;
    const t = window.setTimeout(() => setToast(null), delay);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Roll over todayIso automatically if tab stays open past midnight
  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = getTodayIso();
      setTodayIso((prev) => (prev === current ? prev : current));
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  // Global keyboard shortcut: Ctrl/Cmd + K opens quick search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = (message: string, undo?: () => void) => setToast({ message, undo });
  const pd = data.settings.persianDigits;
  const sfx = data.settings.soundEnabled;
  const enabledFeatures = data.settings.enabledFeatures;

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.id === 'dashboard' || item.id === 'settings') return true;
    return enabledFeatures[item.id as ToggleableFeatureKey] !== false;
  });

  const visibleMobilePrimary = MOBILE_PRIMARY_IDS.filter((id) =>
    visibleNavItems.some((n) => n.id === id)
  );

  // Redirect to dashboard if the currently viewed route was just disabled
  useEffect(() => {
    if (route !== 'dashboard' && route !== 'settings') {
      if (enabledFeatures[route as ToggleableFeatureKey] === false) {
        setRoute('dashboard');
      }
    }
  }, [route, enabledFeatures]);

  const openTaskCount = data.tasks.filter((t) => t.status !== 'done').length;

  // Task handlers
  function handleOpenNewTask(dateIso?: string, timeStr?: string) {
    setEditingTask(null);
    setTaskDraft(null);
    setTaskDefaultDate(dateIso);
    setTaskDefaultTime(timeStr);
    setTaskModalOpen(true);
  }

  function handleOpenFullTaskEditor(draft: Partial<Task>) {
    setEditingTask(null);
    setTaskDraft(draft);
    setTaskDefaultDate(draft.dueDate);
    setTaskDefaultTime(draft.dueTime);
    setTaskModalOpen(true);
  }

  function handleOpenBatchTasks(initialText?: string) {
    setBatchInitialText(initialText && initialText.trim() ? initialText : undefined);
    setBatchModalOpen(true);
  }

  function handleSaveTask(task: Task) {
    const existed = data.tasks.some((t) => t.id === task.id);
    setData((prev) => {
      const exists = prev.tasks.some((t) => t.id === task.id);
      return {
        ...prev,
        tasks: exists
          ? prev.tasks.map((t) => (t.id === task.id ? task : t))
          : [task, ...prev.tasks],
      };
    });
    playSound('taskAdd', sfx);
    showToast(existed ? 'تغییرات ذخیره شد.' : 'کار اضافه شد.');
  }

  function handleSaveTaskBatch(tasks: Task[]) {
    if (tasks.length === 0) return;
    const addedIds = new Set(tasks.map((t) => t.id));
    setData((prev) => ({
      ...prev,
      tasks: [...tasks, ...prev.tasks],
    }));
    playSound('taskAdd', sfx);
    showToast(`${formatDigits(tasks.length, pd)} کار با هم ثبت شد.`, () => {
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => !addedIds.has(t.id)),
      }));
      playSound('taskUndo', sfx);
    });
  }

  function handleBulkUpdateTasks(
    ids: string[],
    patch: Partial<Pick<Task, 'priority' | 'category' | 'status' | 'dueDate'>>
  ) {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const prevSnapshot = data.tasks.filter((t) => idSet.has(t.id)).map((t) => ({ ...t }));
    const nowIso = new Date().toISOString();

    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (!idSet.has(t.id)) return t;
        if (patch.status === 'done' && t.status !== 'done' && isRecurringTask(t)) {
          const next = computeNextOccurrence(t, todayIso);
          return { ...t, ...patch, dueDate: next.dueDate, dueTime: next.dueTime, status: 'todo', completedAt: nowIso };
        }
        return {
          ...t,
          ...patch,
          completedAt:
            patch.status === 'done'
              ? t.completedAt ?? nowIso
              : patch.status
                ? undefined
                : t.completedAt,
        };
      }),
    }));
    playSound('pop', sfx);
    showToast(`${formatDigits(ids.length, pd)} کار آپدیت شد.`, () => {
      const snapMap = new Map(prevSnapshot.map((t) => [t.id, t]));
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => snapMap.get(t.id) ?? t),
      }));
      playSound('taskUndo', sfx);
    });
  }

  function handleBulkDeleteTasks(ids: string[]) {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const removed = data.tasks.filter((t) => idSet.has(t.id));
    setConfirmState({
      open: true,
      title: 'حذف کارهای انتخاب‌شده',
      description: `${formatDigits(removed.length, pd)} کار حذف بشن؟`,
      confirmLabel: 'حذف همه‌شون',
      destructive: true,
      action: () => {
        setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => !idSet.has(t.id)) }));
        playSound('delete', sfx);
        showToast(`${formatDigits(removed.length, pd)} کار حذف شد.`, () => {
          setData((prev) => ({ ...prev, tasks: [...removed, ...prev.tasks] }));
          playSound('taskUndo', sfx);
        });
      },
    });
  }

  function handleAddCustomCategory(cat: CustomCategory) {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        customCategories: [...prev.settings.customCategories, cat],
      },
    }));
    playSound('pop', sfx);
    showToast(`دسته «${cat.label}» اضافه شد.`);
  }

  function handleToggleTaskDone(id: string) {
    const target = data.tasks.find((t) => t.id === id);
    if (!target) return;
    const prevSnapshot = { ...target };
    const nowIso = new Date().toISOString();

    if (target.status !== 'done' && isRecurringTask(target)) {
      const next = computeNextOccurrence(target, todayIso);
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                dueDate: next.dueDate,
                dueTime: next.dueTime,
                status: 'todo',
                completedAt: nowIso,
              }
            : t
        ),
      }));
      playSound('taskDone', sfx);
      const showYear = isoToJalali(next.dueDate).jy !== isoToJalali(todayIso).jy;
      showToast(
        `انجام شد! نوبت بعدی: ${formatJalaliDate(next.dueDate, { withYear: showYear, persianDigits: pd })}${
          next.dueTime ? ` ساعت ${formatDigits(next.dueTime, pd)}` : ''
        }`,
        () => {
          setData((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === id ? prevSnapshot : t)),
          }));
          playSound('taskUndo', sfx);
        }
      );
      return;
    }

    const nextStatus: TaskStatus = target.status === 'done' ? 'todo' : 'done';
    playSound(nextStatus === 'done' ? 'taskDone' : 'taskUndo', sfx);
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              status: nextStatus,
              completedAt: nextStatus === 'done' ? nowIso : undefined,
            }
          : t
      ),
    }));
    if (nextStatus === 'done') {
      showToast(`«${target.title}» تموم شد.`, () => {
        setData((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? prevSnapshot : t)),
        }));
        playSound('taskUndo', sfx);
      });
    }
  }

  function handleChangeTaskStatus(id: string, status: TaskStatus) {
    const target = data.tasks.find((t) => t.id === id);
    if (status === 'done' && target && target.status !== 'done' && isRecurringTask(target)) {
      handleToggleTaskDone(id);
      return;
    }
    const nowIso = new Date().toISOString();
    playSound(status === 'done' ? 'taskDone' : 'pop', sfx);
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id
          ? { ...t, status, completedAt: status === 'done' ? nowIso : undefined }
          : t
      ),
    }));
  }

  function handleToggleSubtask(taskId: string, subtaskId: string) {
    playSound('pop', sfx);
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: t.subtasks.map((st) =>
                st.id === subtaskId ? { ...st, done: !st.done } : st
              ),
            }
          : t
      ),
    }));
  }

  function requestDeleteTask(task: Task) {
    setConfirmState({
      open: true,
      title: 'حذف کار',
      description: `«${task.title}» حذف بشه؟`,
      confirmLabel: 'حذف کن',
      destructive: true,
      action: () => {
        setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== task.id) }));
        playSound('delete', sfx);
        showToast('کار حذف شد.', () => {
          setData((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
          playSound('taskUndo', sfx);
        });
      },
    });
  }

  // Event handlers
  function handleOpenNewEvent(dateIso?: string, timeStr?: string) {
    setEditingEvent(null);
    setEventDefaultDate(dateIso);
    setEventDefaultTime(timeStr);
    setEventModalOpen(true);
  }

  function handleSaveEvent(event: CalendarEvent) {
    setData((prev) => {
      const exists = prev.events.some((e) => e.id === event.id);
      return {
        ...prev,
        events: exists
          ? prev.events.map((e) => (e.id === event.id ? event : e))
          : [...prev.events, event],
      };
    });
    showToast('برنامه تو تقویم اضافه شد.');
  }

  function requestDeleteEvent(ev: CalendarEvent) {
    setConfirmState({
      open: true,
      title: 'حذف برنامه',
      description: `«${ev.title}» حذف بشه؟`,
      confirmLabel: 'حذف کن',
      destructive: true,
      action: () => {
        setData((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== ev.id) }));
        playSound('delete', sfx);
        showToast('برنامه حذف شد.', () => {
          setData((prev) => ({ ...prev, events: [...prev.events, ev] }));
          playSound('taskUndo', sfx);
        });
      },
    });
  }

  // Habit & Wellness handlers
  function handleToggleHabitDate(habitId: string, dateIso: string) {
    const habit = data.habits.find((h) => h.id === habitId);
    const willCheck = habit ? !habit.completedDates.includes(dateIso) : true;
    playSound(willCheck ? 'habitCheck' : 'taskUndo', sfx);
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const has = h.completedDates.includes(dateIso);
        return {
          ...h,
          completedDates: has
            ? h.completedDates.filter((d) => d !== dateIso)
            : [...h.completedDates, dateIso],
        };
      }),
    }));
  }

  function handleSaveHabit(habit: Habit) {
    setData((prev) => {
      const exists = prev.habits.some((h) => h.id === habit.id);
      return {
        ...prev,
        habits: exists
          ? prev.habits.map((h) => (h.id === habit.id ? habit : h))
          : [...prev.habits, habit],
      };
    });
    showToast('عادت ذخیره شد.');
  }

  function requestDeleteHabit(habit: Habit) {
    setConfirmState({
      open: true,
      title: 'حذف عادت',
      description: `عادت «${habit.title}» و گذشته‌ش حذف بشه؟`,
      confirmLabel: 'حذف کن',
      destructive: true,
      action: () => {
        setData((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== habit.id) }));
        playSound('delete', sfx);
        showToast('عادت حذف شد.', () => {
          setData((prev) => ({ ...prev, habits: [...prev.habits, habit] }));
          playSound('taskUndo', sfx);
        });
      },
    });
  }

  function handleUpdateWellness(
    dateIso: string,
    patch: { waterGlasses?: number; sleepHours?: number; mood?: MoodValue }
  ) {
    setData((prev) => {
      const existing = prev.wellnessLogs[dateIso] ?? {
        date: dateIso,
        waterGlasses: 0,
        sleepHours: 7,
      };
      return {
        ...prev,
        wellnessLogs: {
          ...prev.wellnessLogs,
          [dateIso]: {
            ...existing,
            ...patch,
          },
        },
      };
    });
  }

  function handleUpdateWaterDelta(delta: number) {
    const current = data.wellnessLogs[todayIso]?.waterGlasses ?? 0;
    const next = Math.max(0, Math.min(24, current + delta));
    playSound('pop', sfx);
    handleUpdateWellness(todayIso, { waterGlasses: next });
  }

  // Finance handlers
  function handleSaveTransaction(tx: Transaction) {
    setData((prev) => {
      const exists = prev.transactions.some((t) => t.id === tx.id);
      return {
        ...prev,
        transactions: exists
          ? prev.transactions.map((t) => (t.id === tx.id ? tx : t))
          : [tx, ...prev.transactions],
      };
    });
    showToast('ثبت شد.');
  }

  function requestDeleteTransaction(tx: Transaction) {
    setConfirmState({
      open: true,
      title: 'حذف مورد',
      description: `«${tx.title}» حذف بشه؟`,
      confirmLabel: 'حذف کن',
      destructive: true,
      action: () => {
        setData((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== tx.id),
        }));
        playSound('delete', sfx);
        showToast('حذف شد.', () => {
          setData((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
          playSound('taskUndo', sfx);
        });
      },
    });
  }

  function handleSaveBudget(budget: CategoryBudget) {
    setData((prev) => {
      const exists = prev.budgets.some((b) => b.category === budget.category);
      return {
        ...prev,
        budgets: exists
          ? prev.budgets.map((b) => (b.category === budget.category ? budget : b))
          : [...prev.budgets, budget],
      };
    });
    showToast('حد خرج ذخیره شد.');
  }

  function handleToggleBillPaid(billId: string, monthKey: string) {
    const bill = data.recurringBills.find((b) => b.id === billId);
    if (!bill) return;
    const wasPaid = bill.paidMonths.includes(monthKey);
    playSound(wasPaid ? 'taskUndo' : 'taskDone', sfx);

    if (!wasPaid) {
      const autoTx: Transaction = {
        id: generateId('tx'),
        title: `پرداخت ${bill.title}`,
        type: 'expense',
        amount: bill.amount,
        category: bill.category,
        date: todayIso,
        note: `ثبت‌شده خودکار از قبض‌ها (${monthKey})`,
      };
      setData((prev) => ({
        ...prev,
        recurringBills: prev.recurringBills.map((b) =>
          b.id === billId ? { ...b, paidMonths: [...b.paidMonths, monthKey] } : b
        ),
        transactions: [autoTx, ...prev.transactions],
      }));
      showToast(`«${bill.title}» پرداخت شد و تو خرجا ثبت شد.`, () => {
        setData((prev) => ({
          ...prev,
          recurringBills: prev.recurringBills.map((b) =>
            b.id === billId ? { ...b, paidMonths: b.paidMonths.filter((m) => m !== monthKey) } : b
          ),
          transactions: prev.transactions.filter((t) => t.id !== autoTx.id),
        }));
        playSound('taskUndo', sfx);
      });
    } else {
      setData((prev) => ({
        ...prev,
        recurringBills: prev.recurringBills.map((b) =>
          b.id === billId ? { ...b, paidMonths: b.paidMonths.filter((m) => m !== monthKey) } : b
        ),
      }));
      showToast(`تیک پرداخت «${bill.title}» برداشته شد.`);
    }
  }

  function handleSaveBill(bill: RecurringBill) {
    setData((prev) => ({ ...prev, recurringBills: [...prev.recurringBills, bill] }));
    playSound('taskAdd', sfx);
    showToast('قبض اضافه شد.');
  }

  function handleDeleteBill(billId: string) {
    const bill = data.recurringBills.find((b) => b.id === billId);
    if (!bill) return;
    setConfirmState({
      open: true,
      title: 'حذف قبض',
      description: `قبض «${bill.title}» حذف بشه؟`,
      confirmLabel: 'حذف کن',
      destructive: true,
      action: () => {
        setData((prev) => ({
          ...prev,
          recurringBills: prev.recurringBills.filter((b) => b.id !== billId),
        }));
        playSound('delete', sfx);
        showToast('قبض حذف شد.', () => {
          setData((prev) => ({ ...prev, recurringBills: [...prev.recurringBills, bill] }));
          playSound('taskUndo', sfx);
        });
      },
    });
  }

  // Goals handlers
  function handleSaveGoal(goal: Goal) {
    setData((prev) => {
      const exists = prev.goals.some((g) => g.id === goal.id);
      return {
        ...prev,
        goals: exists ? prev.goals.map((g) => (g.id === goal.id ? goal : g)) : [...prev.goals, goal],
      };
    });
    showToast('هدف ذخیره شد.');
  }

  function requestDeleteGoal(goal: Goal) {
    setConfirmState({
      open: true,
      title: 'حذف هدف',
      description: `هدف «${goal.title}» حذف بشه؟`,
      confirmLabel: 'حذف کن',
      destructive: true,
      action: () => {
        setData((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== goal.id) }));
        playSound('delete', sfx);
        showToast('هدف حذف شد.', () => {
          setData((prev) => ({ ...prev, goals: [...prev.goals, goal] }));
          playSound('taskUndo', sfx);
        });
      },
    });
  }

  function handleToggleMilestone(goalId: string, milestoneId: string) {
    playSound('milestone', sfx);
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              milestones: g.milestones.map((m) =>
                m.id === milestoneId ? { ...m, done: !m.done } : m
              ),
            }
          : g
      ),
    }));
  }

  // Notes & Journal handlers
  function handleSaveNote(note: NoteItem) {
    setData((prev) => {
      const exists = prev.notes.some((n) => n.id === note.id);
      return {
        ...prev,
        notes: exists ? prev.notes.map((n) => (n.id === note.id ? note : n)) : [note, ...prev.notes],
      };
    });
  }

  function requestDeleteNote(note: NoteItem) {
    setConfirmState({
      open: true,
      title: 'حذف یادداشت',
      description: `یادداشت «${note.title || 'بدون عنوان'}» حذف بشه؟`,
      confirmLabel: 'حذف کن',
      destructive: true,
      action: () => {
        setData((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== note.id) }));
        playSound('delete', sfx);
        showToast('یادداشت حذف شد.', () => {
          setData((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
          playSound('taskUndo', sfx);
        });
      },
    });
  }

  function handleSaveJournal(entry: JournalEntry) {
    setData((prev) => ({
      ...prev,
      journalEntries: { ...prev.journalEntries, [entry.date]: entry },
    }));
  }

  // Focus session handler
  function handleLogSession(session: FocusSession) {
    setData((prev) => ({ ...prev, focusSessions: [...prev.focusSessions, session] }));
    showToast('زمان تمرکز ثبت شد.');
  }

  // Settings handlers
  function handleUpdateSettings(patch: Partial<AppSettings>) {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }

  function toggleTheme() {
    handleUpdateSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' });
  }

  function navigateTo(next: RouteId) {
    setRoute(next);
    setMoreMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function requestResetAll() {
    setConfirmState({
      open: true,
      title: 'پاک کردن همه چیز',
      description: 'همه کارها، برنامه‌ها، عادت‌ها، خرج و دخل و یادداشت‌ها پاک می‌شن. مطمئنی؟',
      confirmLabel: 'آره، پاک کن',
      destructive: true,
      action: () => {
        setData({
          version: 1,
          tasks: [],
          events: [],
          habits: [],
          wellnessLogs: {},
          transactions: [],
          budgets: [],
          recurringBills: [],
          notes: [],
          journalEntries: {},
          goals: [],
          focusSessions: [],
          settings: { ...DEFAULT_SETTINGS, userName: engine.session.user.name, theme: data.settings.theme },
        });
        showToast('همه چیز پاک شد.');
      },
    });
  }

  function requestLoadSeed() {
    setConfirmState({
      open: true,
      title: 'برگردوندن مثال‌ها',
      description: 'اطلاعات فعلی با چند تا مثال آماده جایگزین می‌شن.',
      confirmLabel: 'برگردون',
      action: () => {
        const seed = createSeedData(todayIso);
        setData({ ...seed, settings: { ...seed.settings, userName: data.settings.userName, theme: data.settings.theme } });
        showToast('مثال‌ها اومدن.');
      },
    });
  }

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      {/* Desktop Refined Floating RTL Sidebar */}
      <aside className="surface-3d fixed inset-y-3 right-3 z-30 hidden w-60 flex-col rounded-2xl lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4.5 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex items-center gap-2.5 whitespace-nowrap text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50"
          >
            <span
              aria-hidden="true"
              className="keycap-active-3d flex h-8 w-8 items-center justify-center rounded-xl"
            >
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                <rect x="2.5" y="4" width="15" height="13.5" rx="3" stroke="currentColor" strokeWidth="1.8" />
                <path d="M6.5 2.5v3M13.5 2.5v3M2.5 8.5h15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="10" cy="12.7" r="1.5" fill="currentColor" />
              </svg>
            </span>
            روزنگار
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const next = !data.settings.soundEnabled;
                handleUpdateSettings({ soundEnabled: next });
                if (next) playSound('pop', true);
              }}
              aria-label={data.settings.soundEnabled ? 'خاموش کردن صدا' : 'روشن کردن صدا'}
              title={data.settings.soundEnabled ? 'صدا فعال' : 'صدا خاموش'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
            >
              {data.settings.soundEnabled ? (
                <Volume2 className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={data.settings.theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
            >
              {data.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="space-y-2 px-3.5 py-3.5">
          <button
            type="button"
            onClick={() => handleOpenNewTask(todayIso)}
            className="btn-3d-primary flex min-h-[42px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            کار جدید
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex min-h-[36px] w-full items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 text-xs font-medium text-slate-500 transition-colors hover:border-slate-300 hover:bg-white dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-slate-400 dark:hover:bg-white/[0.06]"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              جست‌وجوی سریع...
            </span>
            <kbd dir="ltr" className="rounded border border-slate-200/80 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-400">
              Ctrl+K
            </kbd>
          </button>
        </div>

        <nav aria-label="منوی اصلی" className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[40px] w-full items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 text-[13.5px] transition-all duration-150 ${
                  active
                    ? 'bg-teal-50/90 font-semibold text-teal-800 dark:bg-teal-500/[0.12] dark:text-teal-300'
                    : 'font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                      active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  {item.label}
                </span>
                {item.id === 'tasks' && openTaskCount > 0 && (
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      active ? 'text-teal-700 dark:text-teal-300' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {formatDigits(openTaskCount, pd)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-2.5 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            aria-current={route === 'settings' ? 'page' : undefined}
            className={`flex min-h-[38px] w-full items-center gap-2.5 whitespace-nowrap rounded-xl px-3 text-[13.5px] font-medium transition-all ${
              route === 'settings'
                ? 'bg-teal-50/90 font-semibold text-teal-800 dark:bg-teal-500/[0.12] dark:text-teal-300'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-100'
            }`}
          >
            <Settings className="h-[17px] w-[17px] shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            تنظیمات
          </button>
          <div className="mt-1.5 px-3 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            {formatJalaliDate(todayIso, { withYear: true, persianDigits: pd })}
          </div>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (52px) */}
      <header className="surface-3d-soft sticky top-0 z-30 flex h-[52px] items-center justify-between gap-4 border-x-0 border-t-0 px-4 lg:hidden">
        <button
          type="button"
          onClick={() => navigateTo('dashboard')}
          className="flex items-center gap-2 whitespace-nowrap text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50"
        >
          <span
            aria-hidden="true"
            className="keycap-active-3d flex h-7 w-7 items-center justify-center rounded-lg"
          >
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
              <rect x="2.5" y="4" width="15" height="13.5" rx="3" stroke="currentColor" strokeWidth="1.9" />
              <path d="M6.5 2.5v3M13.5 2.5v3M2.5 8.5h15" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          </span>
          روزنگار
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="جست‌وجوی سریع"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !data.settings.soundEnabled;
              handleUpdateSettings({ soundEnabled: next });
              if (next) playSound('pop', true);
            }}
            aria-label={data.settings.soundEnabled ? 'خاموش کردن صدا' : 'روشن کردن صدا'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]"
          >
            {data.settings.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={data.settings.theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.06]"
          >
            {data.settings.theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => handleOpenNewTask(todayIso)}
            aria-label="افزودن کار جدید"
            className="btn-3d-primary mr-1 flex h-9 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">کار جدید</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="min-h-[calc(100dvh-40px)] pb-32 lg:mr-[264px] lg:pb-0">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          <SyncIndicator engine={engine} onClick={() => navigateTo('settings')} />
          {route === 'dashboard' && (
            <DashboardView
              data={data}
              todayIso={todayIso}
              onNavigate={navigateTo}
              onAddTask={handleSaveTask}
              onOpenFullTaskEditor={handleOpenFullTaskEditor}
              onOpenBatchTasks={handleOpenBatchTasks}
              onToggleTaskDone={handleToggleTaskDone}
              onEditTask={(t) => {
                setEditingTask(t);
                setTaskDraft(null);
                setTaskModalOpen(true);
              }}
              onDeleteTask={requestDeleteTask}
              onToggleHabitToday={handleToggleHabitDate}
              onUpdateWater={handleUpdateWaterDelta}
              onSetMood={(mood) => handleUpdateWellness(todayIso, { mood })}
              onOpenNewEvent={handleOpenNewEvent}
              onEditEvent={(ev) => {
                setEditingEvent(ev);
                setEventModalOpen(true);
              }}
            />
          )}

          {route === 'calendar' && (
            <CalendarView
              data={data}
              todayIso={todayIso}
              onOpenNewEvent={handleOpenNewEvent}
              onEditEvent={(ev) => {
                setEditingEvent(ev);
                setEventModalOpen(true);
              }}
              onDeleteEvent={requestDeleteEvent}
              onOpenNewTask={handleOpenNewTask}
              onToggleTaskDone={handleToggleTaskDone}
              onEditTask={(t) => {
                setEditingTask(t);
                setTaskDraft(null);
                setTaskModalOpen(true);
              }}
            />
          )}

          {route === 'tasks' && (
            <TasksView
              data={data}
              todayIso={todayIso}
              onOpenNewTask={handleOpenNewTask}
              onOpenBatchTasks={handleOpenBatchTasks}
              onEditTask={(t) => {
                setEditingTask(t);
                setTaskDraft(null);
                setTaskModalOpen(true);
              }}
              onDeleteTask={requestDeleteTask}
              onToggleTaskDone={handleToggleTaskDone}
              onChangeTaskStatus={handleChangeTaskStatus}
              onToggleSubtask={handleToggleSubtask}
              onBulkUpdateTasks={handleBulkUpdateTasks}
              onBulkDeleteTasks={handleBulkDeleteTasks}
            />
          )}

          {route === 'habits' && (
            <HabitsView
              data={data}
              todayIso={todayIso}
              onToggleHabitDate={handleToggleHabitDate}
              onSaveHabit={handleSaveHabit}
              onDeleteHabit={requestDeleteHabit}
              onUpdateWellness={handleUpdateWellness}
            />
          )}

          {route === 'finance' && (
            <FinanceView
              data={data}
              todayIso={todayIso}
              onSaveTransaction={handleSaveTransaction}
              onDeleteTransaction={requestDeleteTransaction}
              onSaveBudget={handleSaveBudget}
              onToggleBillPaid={handleToggleBillPaid}
              onSaveBill={handleSaveBill}
              onDeleteBill={handleDeleteBill}
            />
          )}

          {route === 'goals' && (
            <GoalsView
              data={data}
              todayIso={todayIso}
              onSaveGoal={handleSaveGoal}
              onDeleteGoal={requestDeleteGoal}
              onToggleMilestone={handleToggleMilestone}
            />
          )}

          {route === 'notes' && (
            <NotesView
              data={data}
              todayIso={todayIso}
              onSaveNote={handleSaveNote}
              onDeleteNote={requestDeleteNote}
              onSaveJournal={handleSaveJournal}
            />
          )}

          {route === 'focus' && (
            <FocusView
              data={data}
              todayIso={todayIso}
              onLogSession={handleLogSession}
              onToggleSound={() =>
                handleUpdateSettings({ soundEnabled: !data.settings.soundEnabled })
              }
            />
          )}

          {route === 'settings' && (
            <div className="space-y-5">
            <AccountPanel engine={engine} onLogout={onLogout} onSession={onSession} />
            <SettingsView
              data={data}
              onUpdateSettings={handleUpdateSettings}
              onImportData={(next) => setData(next)}
              onRequestReset={requestResetAll}
              onRequestLoadSeed={requestLoadSeed}
            />
            </div>
          )}
        </div>
      </main>

      <footer className="surface-3d-soft pb-safe fixed bottom-0 left-0 right-0 z-30 border-x-0 border-b-0 lg:static lg:mr-[264px] lg:border-0 lg:bg-transparent lg:shadow-none">
        {/* Mobile Fixed Bottom Navigation Bar (60px) */}
        <nav
          aria-label="ناوبری پایین موبایل"
          className="flex h-[60px] items-center justify-around lg:hidden"
        >
          {visibleMobilePrimary.map((id) => {
            const item = visibleNavItems.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = route === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreMenuOpen(true)}
            aria-label="سایر بخش‌ها"
            className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              !visibleMobilePrimary.includes(route)
                ? 'text-teal-700 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span>بیشتر</span>
          </button>
        </nav>
        <p className="py-1 text-center text-[10px] leading-4 text-slate-500 dark:text-slate-400">
          توسعه <a href="https://exxastudio.ir" target="_blank" rel="noopener noreferrer" dir="ltr" className="inline-block hover:underline">exxastudio.ir</a>
        </p>
      </footer>

      {/* Mobile "More" Bottom Sheet */}
      <Modal
        open={moreMenuOpen}
        onClose={() => setMoreMenuOpen(false)}
        title="بقیه‌ی بخش‌ها"
        maxWidth="sm"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {[
            ...visibleNavItems.filter((n) => !visibleMobilePrimary.includes(n.id)),
            { id: 'settings' as RouteId, label: 'تنظیمات', shortLabel: 'تنظیمات', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`flex min-h-[56px] items-center gap-2.5 rounded-xl border px-3 text-right text-sm font-medium transition-colors ${
                  active
                    ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Global Quick Search */}
      <QuickSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        data={data}
        onNavigate={navigateTo}
        onOpenTask={(t) => {
          setEditingTask(t);
          setTaskModalOpen(true);
        }}
        onOpenEvent={(ev) => {
          setEditingEvent(ev);
          setEventModalOpen(true);
        }}
      />

      {/* Task Create/Edit Modal */}
      <TaskFormModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
          setTaskDraft(null);
          setTaskDefaultDate(undefined);
          setTaskDefaultTime(undefined);
        }}
        onSave={handleSaveTask}
        onAddCategory={handleAddCustomCategory}
        onSwitchToBatch={(initialText) => handleOpenBatchTasks(initialText)}
        customCategories={data.settings.customCategories}
        initialTask={editingTask}
        draftTask={taskDraft}
        defaultDate={taskDefaultDate}
        defaultTime={taskDefaultTime}
        persianDigits={pd}
      />

      {/* Batch Draft Task Composer Modal */}
      <BatchTaskModal
        open={batchModalOpen}
        onClose={() => {
          setBatchModalOpen(false);
          setBatchInitialText(undefined);
        }}
        onSaveBatch={handleSaveTaskBatch}
        customCategories={data.settings.customCategories}
        defaultDate={todayIso}
        initialText={batchInitialText}
        persianDigits={pd}
      />

      {/* Event Create/Edit Modal */}
      <EventFormModal
        open={eventModalOpen}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
          setEventDefaultDate(undefined);
          setEventDefaultTime(undefined);
        }}
        onSave={handleSaveEvent}
        initialEvent={editingEvent}
        defaultDate={eventDefaultDate}
        defaultTime={eventDefaultTime}
        persianDigits={pd}
      />

      {/* Confirm Dialog */}
      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        destructive={confirmState.destructive}
        onConfirm={confirmState.action}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      {/* Toast Notification with optional Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-28 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg lg:bottom-6 dark:bg-slate-100 dark:text-slate-900"
        >
          <span className="truncate">{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
              className="shrink-0 rounded-lg bg-teal-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition-colors hover:bg-teal-400"
            >
              برگردون
            </button>
          )}
        </div>
      )}
    </div>
  );
}
