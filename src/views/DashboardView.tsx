import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckSquare,
  ChevronLeft,
  Clock,
  Droplets,
  Flame,
  ListPlus,
  Pencil,
  Plus,
  Repeat,
  SlidersHorizontal,
  Timer,
  Trash2,
  Wallet,
} from 'lucide-react';
import { TiltCard } from '../components/TiltCard';
import { PriorityFlag, PriorityFlagPicker } from '../components/PriorityFlag';
import type {
  AppData,
  CalendarEvent,
  MoodValue,
  RecurrenceType,
  RouteId,
  Task,
  TaskCategory,
  TaskPriority,
} from '../types/app';
import {
  computeGoalProgress,
  computeHabitStreak,
  computeMonthlyFinanceSummary,
  generateId,
  getAllCategories,
  getCategoryColorDot,
  getCategoryLabel,
  sortTasks,
} from '../utils/analytics';
import {
  doesTaskOccurOnIso,
  formatRecurrenceSummary,
  isRecurringTask,
} from '../utils/recurrence';
import {
  formatDigits,
  formatGregorianFull,
  formatJalaliDate,
  formatNumber,
  getJalaliMonthKey,
  getRelativeDayLabel,
} from '../utils/jalali';
import { EVENT_CATEGORY_LABELS } from '../components/EventFormModal';

interface DashboardViewProps {
  data: AppData;
  todayIso: string;
  onNavigate: (route: RouteId) => void;
  onAddTask: (task: Task) => void;
  onOpenFullTaskEditor: (draft: Partial<Task>) => void;
  onOpenBatchTasks: (initialText?: string) => void;
  onToggleTaskDone: (id: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onToggleHabitToday: (habitId: string, dateIso: string) => void;
  onUpdateWater: (delta: number) => void;
  onSetMood: (mood: MoodValue) => void;
  onOpenNewEvent: (dateIso?: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
}

const MOOD_OPTIONS: { value: MoodValue; label: string }[] = [
  { value: 'great', label: 'عالی' },
  { value: 'good', label: 'خوب' },
  { value: 'neutral', label: 'معمولی' },
  { value: 'tired', label: 'خسته' },
  { value: 'stressed', label: 'پراسترس' },
];

export function DashboardView({
  data,
  todayIso,
  onNavigate,
  onAddTask,
  onOpenFullTaskEditor,
  onOpenBatchTasks,
  onToggleTaskDone,
  onEditTask,
  onDeleteTask,
  onToggleHabitToday,
  onUpdateWater,
  onSetMood,
  onOpenNewEvent,
  onEditEvent,
}: DashboardViewProps) {
  const pd = data.settings.persianDigits;
  const feat = data.settings.enabledFeatures;
  const customCats = data.settings.customCategories;
  const allCats = getAllCategories(customCats);

  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('p2');
  const [quickRecurrence, setQuickRecurrence] = useState<RecurrenceType>('none');
  const [quickCategory, setQuickCategory] = useState<TaskCategory>('personal');
  const [taskFilter, setTaskFilter] = useState<'pending' | 'all' | 'done'>('pending');

  const activeHabits = data.habits.filter((h) => !h.archived);
  const completedHabitsToday = activeHabits.filter((h) =>
    h.completedDates.includes(todayIso)
  ).length;

  const todayAndOverdueTasks = sortTasks(
    data.tasks.filter((t) => {
      if (doesTaskOccurOnIso(t, todayIso)) return true;
      if (t.status !== 'done') {
        return t.dueDate !== '' && t.dueDate < todayIso;
      }
      return false;
    }),
    'priority'
  );

  const visibleTasks = todayAndOverdueTasks.filter((t) => {
    if (taskFilter === 'pending') return t.status !== 'done';
    if (taskFilter === 'done') return t.status === 'done';
    return true;
  });

  const openTodayCount = todayAndOverdueTasks.filter((t) => t.status !== 'done').length;
  const doneTodayCount = todayAndOverdueTasks.filter((t) => t.status === 'done').length;
  const todayEvents = [...data.events]
    .filter((ev) => ev.date === todayIso)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const todayFocusMinutes = data.focusSessions
    .filter((s) => s.date === todayIso && s.mode === 'focus')
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const monthKey = getJalaliMonthKey(todayIso);
  const financeSummary = computeMonthlyFinanceSummary(data.transactions, data.budgets, monthKey);
  const todayWellness = data.wellnessLogs[todayIso] ?? {
    date: todayIso,
    waterGlasses: 0,
    sleepHours: 7,
  };

  // Daily progress ring math (tasks + habits enabled)
  const totalRingUnits =
    (feat.tasks ? todayAndOverdueTasks.length : 0) +
    (feat.habits ? activeHabits.length : 0);
  const doneRingUnits =
    (feat.tasks ? doneTodayCount : 0) +
    (feat.habits ? completedHabitsToday : 0);
  const ringPercent = totalRingUnits > 0 ? Math.round((doneRingUnits / totalRingUnits) * 100) : 0;
  const ringRadius = 29;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - ringPercent / 100);

  function buildDraftFromQuick(): Partial<Task> {
    return {
      title: quickTitle.trim(),
      dueDate: todayIso,
      dueTime: quickTime || undefined,
      priority: quickPriority,
      category: quickCategory,
      recurrence: quickRecurrence,
      recurrenceRule:
        quickRecurrence === 'none'
          ? undefined
          : {
              type: quickRecurrence,
              interval: 1,
              times: quickTime ? [quickTime] : undefined,
            },
    };
  }

  function resetQuickForm() {
    setQuickTitle('');
    setQuickTime('');
    setQuickRecurrence('none');
  }

  function handleQuickAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onAddTask({
      id: generateId('t'),
      title: trimmed,
      description: '',
      dueDate: todayIso,
      dueTime: quickTime || undefined,
      priority: quickPriority,
      status: 'todo',
      category: quickCategory,
      project: getCategoryLabel(quickCategory, customCats),
      recurrence: quickRecurrence,
      recurrenceRule:
        quickRecurrence === 'none'
          ? undefined
          : {
              type: quickRecurrence,
              interval: 1,
              times: quickTime ? [quickTime] : undefined,
            },
      subtasks: [],
      createdAt: new Date().toISOString(),
    });
    resetQuickForm();
  }

  return (
    <div className="space-y-6">
      {/* Calm Luxury Hero Greeting + Progress Ring + Unified Quick/Full/Batch Composer */}
      <section className="hero-3d relative overflow-hidden rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Greeting & Daily Progress Ring */}
          <div className="flex items-center gap-4">
            {totalRingUnits > 0 && (
              <div
                className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center"
                aria-label={`پیشرفت امروز ${formatDigits(ringPercent, pd)} درصد`}
              >
                <svg className="h-full w-full -rotate-90" viewBox="0 0 72 72">
                  <circle
                    cx="36"
                    cy="36"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    className="text-slate-200/80 dark:text-white/[0.08]"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="text-teal-700 transition-all duration-500 ease-out dark:text-teal-400"
                  />
                </svg>
                <span className="absolute text-sm font-extrabold tabular-nums text-slate-900 dark:text-slate-50">
                  {formatDigits(ringPercent, pd)}٪
                </span>
              </div>
            )}
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-teal-700 dark:text-teal-400">
                  {formatJalaliDate(todayIso, { withWeekday: true, persianDigits: pd })}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span dir="ltr">{formatGregorianFull(todayIso)}</span>
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px] dark:text-slate-50">
                سلام، {data.settings.userName || 'دوست عزیز'}
              </h1>
              <p className="mt-1 text-sm font-normal text-slate-500 dark:text-slate-400">
                {openTodayCount > 0
                  ? `${formatDigits(openTodayCount, pd)} کار برای امروز مونده · ${formatDigits(completedHabitsToday, pd)} از ${formatDigits(activeHabits.length, pd)} عادت انجام شده`
                  : 'همه کارای امروز تموم شده، آفرین!'}
              </p>
            </div>
          </div>

          {/* Sleek Task Composer: Fast Add OR Full Edit OR Batch Drafts */}
          <form onSubmit={handleQuickAdd} className="w-full space-y-2.5 lg:max-w-[580px]">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] transition-colors focus-within:border-teal-600/70 dark:border-white/[0.09] dark:bg-[#0d1320] dark:focus-within:border-teal-400/70">
              <label htmlFor="dashboard-quick-task" className="sr-only">
                اضافه کردن سریع کار برای امروز
              </label>
              <input
                id="dashboard-quick-task"
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="یه کار جدید بنویس و Enter بزن..."
                className="min-h-[40px] min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              <button
                type="submit"
                className="btn-3d-primary flex min-h-[40px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-3 text-xs font-semibold sm:gap-1.5 sm:px-4"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                اضافه کن
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <PriorityFlagPicker value={quickPriority} onChange={setQuickPriority} compact />
                <select
                  aria-label="دسته‌بندی کار جدید"
                  value={quickCategory}
                  onChange={(e) => setQuickCategory(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200/80 bg-white/85 px-2 text-xs font-medium text-slate-700 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-200"
                >
                  {allCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="تکرار کار جدید"
                  value={quickRecurrence}
                  onChange={(e) => setQuickRecurrence(e.target.value as RecurrenceType)}
                  className="h-9 rounded-lg border border-slate-200/80 bg-white/85 px-2 text-xs font-medium text-slate-700 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-200"
                >
                  <option value="none">بدون تکرار</option>
                  <option value="hourly">هر ساعت</option>
                  <option value="daily">هر روز</option>
                  <option value="weekly">هر هفته</option>
                  <option value="monthly">هر ماه</option>
                  <option value="yearly">هر سال</option>
                </select>
                <input
                  type="time"
                  aria-label="ساعت کار جدید"
                  title="ساعت (اختیاری)"
                  value={quickTime}
                  onChange={(e) => setQuickTime(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200/80 bg-white/85 px-2 text-xs font-medium tabular-nums text-slate-700 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-200"
                />
              </div>

              <div className="flex w-full items-center justify-end gap-1.5 border-t border-slate-200/50 pt-2 sm:w-auto sm:border-t-0 sm:pt-0 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    onOpenFullTaskEditor(buildDraftFromQuick());
                    resetQuickForm();
                  }}
                  title="باز کردن فرم کامل برای تنظیم همه جزئیات قبل از ثبت"
                  className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-teal-700 dark:text-slate-300 dark:hover:bg-white/[0.07] dark:hover:text-teal-400"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  ویرایش کامل قبل ثبت
                </button>
                <span aria-hidden="true" className="h-3.5 w-px bg-slate-200 dark:bg-white/10" />
                <button
                  type="button"
                  onClick={() => {
                    onOpenBatchTasks(quickTitle);
                    resetQuickForm();
                  }}
                  title="افزودن و ویرایش چندتا کار با هم قبل از ثبت"
                  className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-semibold text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/40"
                >
                  <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  چندتا با هم
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Clean Minimal KPI Strip */}
      <section aria-label="خلاصه وضعیت امروز" className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {feat.tasks && (
          <TiltCard
            asButton
            onClick={() => onNavigate('tasks')}
            className="surface-3d rounded-2xl p-4.5 text-right"
          >
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
              <span className="text-xs font-medium">کارهای مونده</span>
              <CheckSquare className="h-4 w-4 text-teal-700/75 dark:text-teal-400/80" aria-hidden="true" />
            </div>
            <div className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
              {formatDigits(openTodayCount, pd)}
            </div>
            <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              از {formatDigits(todayAndOverdueTasks.length, pd)} کار امروز
            </div>
          </TiltCard>
        )}

        {feat.habits && (
          <TiltCard
            asButton
            onClick={() => onNavigate('habits')}
            className="surface-3d rounded-2xl p-4.5 text-right"
          >
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
              <span className="text-xs font-medium">عادت‌های امروز</span>
              <Flame className="h-4 w-4 text-amber-600/80 dark:text-amber-400/85" aria-hidden="true" />
            </div>
            <div className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
              {formatDigits(completedHabitsToday, pd)}
              <span className="text-base font-medium text-slate-400 dark:text-slate-500">
                /{formatDigits(activeHabits.length, pd)}
              </span>
            </div>
            <div className="mt-1 text-xs font-medium text-teal-700 dark:text-teal-400">
              {activeHabits.length > 0
                ? `${formatDigits(Math.round((completedHabitsToday / activeHabits.length) * 100), pd)}٪ امروز`
                : 'بدون عادت فعال'}
            </div>
          </TiltCard>
        )}

        {feat.focus && (
          <TiltCard
            asButton
            onClick={() => onNavigate('focus')}
            className="surface-3d rounded-2xl p-4.5 text-right"
          >
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
              <span className="text-xs font-medium">زمان تمرکز</span>
              <Timer className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
              {formatDigits(todayFocusMinutes, pd)}{' '}
              <span className="text-xs font-medium text-slate-400">دقیقه</span>
            </div>
            <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              {formatDigits(
                data.focusSessions.filter((s) => s.date === todayIso && s.mode === 'focus').length,
                pd
              )}{' '}
              جلسه امروز
            </div>
          </TiltCard>
        )}

        {feat.finance && (
          <TiltCard
            asButton
            onClick={() => onNavigate('finance')}
            className="surface-3d rounded-2xl p-4.5 text-right"
          >
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
              <span className="text-xs font-medium">مانده این ماه</span>
              <Wallet className="h-4 w-4 text-emerald-700/75 dark:text-emerald-400/80" aria-hidden="true" />
            </div>
            <div
              className={`mt-3 text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl ${
                financeSummary.net >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatNumber(financeSummary.net, pd)}
            </div>
            <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              تومان · پس‌انداز {formatDigits(financeSummary.savingsRate, pd)}٪
            </div>
          </TiltCard>
        )}
      </section>

      {/* Main 2-column Workspace */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Primary column in RTL: Today's Tasks + Goals */}
        {(feat.tasks || feat.goals) && (
          <div className="space-y-5 lg:col-span-7">
            {feat.tasks && (
              <section className="surface-3d overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-white/[0.06]">
                  <div>
                    <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                      کارهای امروز
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      کارای امروز و اونایی که وقتش گذشته
                    </p>
                  </div>
                  <div
                    className="well-inset-3d flex items-center gap-0.5 rounded-lg p-1"
                    role="tablist"
                    aria-label="فیلتر کارهای امروز"
                  >
                    {(
                      [
                        { id: 'pending', label: 'مونده' },
                        { id: 'all', label: 'همه' },
                        { id: 'done', label: 'تموم شده' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={taskFilter === tab.id}
                        onClick={() => setTaskFilter(tab.id)}
                        className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-all ${
                          taskFilter === tab.id
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700/90 dark:text-slate-50'
                            : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleTasks.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      {taskFilter === 'pending'
                        ? 'هیچ کاری برای امروز نمونده!'
                        : 'اینجا چیزی نیست.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('tasks')}
                      className="mt-2.5 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                    >
                      دیدن همه کارها
                    </button>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100/90 dark:divide-white/[0.05]">
                    {visibleTasks.map((task) => {
                      const isDone = task.status === 'done';
                      const isOverdue = !isDone && task.dueDate !== '' && task.dueDate < todayIso;
                      return (
                        <li
                          key={task.id}
                          className="group flex items-start justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.025]"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <button
                              type="button"
                              onClick={() => onToggleTaskDone(task.id)}
                              aria-label={isDone ? `بازگرداندن «${task.title}»` : `تکمیل «${task.title}»`}
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all duration-150 ${
                                isDone
                                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                                  : 'border-slate-300 bg-white hover:border-teal-600 hover:bg-teal-50/50 dark:border-slate-600 dark:bg-transparent dark:hover:border-teal-400'
                              }`}
                            >
                              {isDone && <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />}
                            </button>
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-sm font-medium leading-relaxed ${
                                  isDone
                                    ? 'text-slate-400 line-through dark:text-slate-500'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {task.title}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                                <PriorityFlag priority={task.priority} showLabel />
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                                <span className="inline-flex items-center gap-1.5">
                                  <span
                                    aria-hidden="true"
                                    className={`h-1.5 w-1.5 rounded-full ${getCategoryColorDot(task.category, customCats)}`}
                                  />
                                  {getCategoryLabel(task.category, customCats)}
                                </span>
                                {isRecurringTask(task) && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                                    <span className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400">
                                      <Repeat className="h-3 w-3" aria-hidden="true" />
                                      {formatRecurrenceSummary(task, pd)}
                                    </span>
                                  </>
                                )}
                                {task.dueDate && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                                    <span
                                      className={
                                        isOverdue ? 'font-medium text-rose-600 dark:text-rose-400' : ''
                                      }
                                    >
                                      {isOverdue ? 'وقتش گذشته · ' : ''}
                                      {getRelativeDayLabel(task.dueDate, todayIso, pd)}
                                      {task.dueTime ? ` ساعت ${formatDigits(task.dueTime, pd)}` : ''}
                                    </span>
                                  </>
                                )}
                                {task.subtasks.length > 0 && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                                    <span className="tabular-nums">
                                      قدم‌ها{' '}
                                      {formatDigits(task.subtasks.filter((s) => s.done).length, pd)}/
                                      {formatDigits(task.subtasks.length, pd)}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-0.5 sm:opacity-65 sm:transition-opacity sm:group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => onEditTask(task)}
                              aria-label={`ویرایش «${task.title}»`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(task)}
                              aria-label={`حذف «${task.title}»`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                  >
                    دیدن همه کارها (لیست، ستون‌ها و بخش‌بندی)
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </section>
            )}

            {/* Active Goals Snapshot */}
            {feat.goals && (
              <section className="surface-3d rounded-2xl p-5">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    هدف‌های من
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('goals')}
                    className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                  >
                    دیدن همه
                  </button>
                </div>
                {data.goals.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    هنوز هدفی نذاشتی.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {data.goals.slice(0, 3).map((goal) => {
                      const progress = computeGoalProgress(goal);
                      return (
                        <div key={goal.id}>
                          <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                            <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                              {goal.title}
                            </span>
                            <span className="shrink-0 text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                              {formatDigits(progress.percent, pd)}٪
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-gradient-to-l from-teal-500 to-teal-700 transition-all duration-300 dark:from-teal-300 dark:to-teal-500"
                              style={{ width: `${progress.percent}%` }}
                            />
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                            {getCategoryLabel(goal.category, customCats)} · تا{' '}
                            {formatJalaliDate(goal.targetDate, { withYear: false, persianDigits: pd })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* Secondary column in RTL: Today's Schedule + Habits + Wellness */}
        <div className={`space-y-5 ${(feat.tasks || feat.goals) ? 'lg:col-span-5' : 'lg:col-span-12'}`}>
          {feat.calendar && (
            <section className="surface-3d overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-white/[0.06]">
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  برنامه‌های امروز
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenNewEvent(todayIso)}
                  className="flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  برنامه جدید
                </button>
              </div>
              {todayEvents.length === 0 ? (
                <div className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">
                  امروز برنامه‌ای نداری.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100/90 dark:divide-white/[0.05]">
                  {todayEvents.map((ev) => (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={() => onEditEvent(ev)}
                        className="flex w-full items-start justify-between gap-3 px-5 py-3.5 text-right transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.025]"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {ev.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {EVENT_CATEGORY_LABELS[ev.category]}
                            {ev.location ? ` · ${ev.location}` : ''}
                          </div>
                        </div>
                        <span className="flex shrink-0 items-center gap-1 text-xs font-medium tabular-nums text-teal-700 dark:text-teal-400">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {ev.allDay ? (
                            'تمام‌روز'
                          ) : (
                            <span dir="ltr" className="inline-block">
                              {formatDigits(ev.startTime, pd)}–{formatDigits(ev.endTime, pd)}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {feat.habits && (
            <section className="surface-3d overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-white/[0.06]">
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  عادت‌های هر روز
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('habits')}
                  className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  دیدن همه
                </button>
              </div>
              <ul className="divide-y divide-slate-100/90 dark:divide-white/[0.05]">
                {activeHabits.slice(0, 5).map((habit) => {
                  const done = habit.completedDates.includes(todayIso);
                  const streak = computeHabitStreak(habit, todayIso);
                  return (
                    <li key={habit.id} className="px-5 py-3 transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.025]">
                      <button
                        type="button"
                        onClick={() => onToggleHabitToday(habit.id, todayIso)}
                        className="flex w-full items-center justify-between gap-3 text-right"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all duration-150 ${
                              done
                                ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {done && <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />}
                          </span>
                          <span
                            className={`truncate text-sm font-medium ${
                              done
                                ? 'text-slate-400 line-through dark:text-slate-500'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {habit.title}
                          </span>
                        </div>
                        <span className="flex shrink-0 items-center gap-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          <Flame
                            className={`h-3.5 w-3.5 ${streak > 0 ? 'text-amber-500 dark:text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                            aria-hidden="true"
                          />
                          {formatDigits(streak, pd)} روز
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {(feat.wellness || feat.focus) && (
            <section className="surface-3d space-y-4 rounded-2xl p-5">
              {feat.wellness && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Droplets className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        آب امروز
                      </span>
                    </div>
                    <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                      {formatDigits(todayWellness.waterGlasses, pd)} از{' '}
                      {formatDigits(data.settings.dailyWaterGoal, pd)} لیوان
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-sky-400 to-sky-600 transition-all duration-300 dark:from-sky-300 dark:to-sky-500"
                        style={{
                          width: `${Math.min(100, (todayWellness.waterGlasses / Math.max(1, data.settings.dailyWaterGoal)) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateWater(-1)}
                        aria-label="کاهش یک لیوان آب"
                        className="btn-3d-secondary flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateWater(1)}
                        aria-label="افزودن یک لیوان آب"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-sm font-bold text-white transition-colors hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-4 dark:border-white/[0.06]">
                    <div className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                      حالم چطوره؟
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {MOOD_OPTIONS.map((m) => {
                        const active = todayWellness.mood === m.value;
                        return (
                          <button
                            key={m.value}
                            type="button"
                            onClick={() => onSetMood(m.value)}
                            className={`min-h-[36px] whitespace-nowrap rounded-lg border px-1 text-xs font-medium transition-all ${
                              active
                                ? 'border-teal-700 bg-teal-700 text-white shadow-sm dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                                : 'border-slate-200/80 text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.05]'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {feat.focus && (
                <button
                  type="button"
                  onClick={() => onNavigate('focus')}
                  className="btn-3d-secondary flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold"
                >
                  <Timer className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  شروع تمرکز ({formatDigits(data.settings.focusMinutes, pd)} دقیقه)
                </button>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
