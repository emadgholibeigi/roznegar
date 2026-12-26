import { useState } from 'react';
import {
  Check,
  CheckSquare,
  ListPlus,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PriorityFlag } from '../components/PriorityFlag';
import type {
  AppData,
  Task,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from '../types/app';
import {
  PRIORITY_KEYS,
  PRIORITY_LABELS,
  computeSubtaskProgress,
  getAllCategories,
  getCategoryColorDot,
  getCategoryLabel,
  groupTasksEisenhower,
  sortTasks,
} from '../utils/analytics';
import { formatRecurrenceSummary, isRecurringTask } from '../utils/recurrence';
import {
  formatDigits,
  getRelativeDayLabel,
} from '../utils/jalali';

interface TasksViewProps {
  data: AppData;
  todayIso: string;
  onOpenNewTask: (dateIso?: string) => void;
  onOpenBatchTasks: (initialText?: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onToggleTaskDone: (id: string) => void;
  onChangeTaskStatus: (id: string, status: TaskStatus) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onBulkUpdateTasks: (ids: string[], patch: Partial<Pick<Task, 'priority' | 'category' | 'status' | 'dueDate'>>) => void;
  onBulkDeleteTasks: (ids: string[]) => void;
}

type ViewMode = 'list' | 'kanban' | 'matrix';

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'هنوز مونده',
  in_progress: 'دارم انجام میدم',
  done: 'تموم شد',
};

export function TasksView({
  data,
  todayIso,
  onOpenNewTask,
  onOpenBatchTasks,
  onEditTask,
  onDeleteTask,
  onToggleTaskDone,
  onChangeTaskStatus,
  onToggleSubtask,
  onBulkUpdateTasks,
  onBulkDeleteTasks,
}: TasksViewProps) {
  const pd = data.settings.persianDigits;
  const customCats = data.settings.customCategories;
  const allCats = getAllCategories(customCats);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<TaskCategory | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'done' | 'overdue'>('all');
  const [sortBy, setSortBy] = useState<'priority' | 'dueDate' | 'newest'>('priority');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  // Multi-select Bulk Edit state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  function toggleSelectId(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function exitSelectMode() {
    setSelectMode(false);
    setSelectedIds([]);
  }

  const filtered = sortTasks(
    data.tasks.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (statusFilter === 'open' && t.status === 'done') return false;
      if (statusFilter === 'done' && t.status !== 'done') return false;
      if (statusFilter === 'overdue' && (t.status === 'done' || !t.dueDate || t.dueDate >= todayIso)) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.project.toLowerCase().includes(q)
        );
      }
      return true;
    }),
    sortBy
  );

  const openCount = data.tasks.filter((t) => t.status !== 'done').length;
  const doneCount = data.tasks.filter((t) => t.status === 'done').length;
  const matrix = groupTasksEisenhower(filtered, todayIso);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            کارها
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {formatDigits(openCount, pd)} مونده · {formatDigits(doneCount, pd)} تموم شده
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
            role="tablist"
            aria-label="مدل نمایش کارها"
          >
            {(
              [
                { id: 'list', label: 'لیست' },
                { id: 'kanban', label: 'ستون‌ها' },
                { id: 'matrix', label: 'کدوم مهم‌تره؟' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={viewMode === tab.id}
                onClick={() => setViewMode(tab.id)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === tab.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
            className={`flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              selectMode
                ? 'border border-teal-600/40 bg-teal-50 text-teal-800 dark:border-teal-400/40 dark:bg-teal-950/50 dark:text-teal-300'
                : 'btn-3d-secondary'
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
            {selectMode ? 'بستن انتخاب' : 'انتخاب چندتایی'}
          </button>

          <button
            type="button"
            onClick={() => onOpenBatchTasks()}
            className="btn-3d-secondary flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold"
          >
            <ListPlus className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            چندتا با هم
          </button>

          <button
            type="button"
            onClick={() => onOpenNewTask()}
            className="btn-3d-primary flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            کار جدید
          </button>
        </div>
      </div>

      {/* Bulk Edit Bar (when selectMode is active) */}
      {selectMode && (
        <div className="surface-3d flex flex-wrap items-center justify-between gap-3 rounded-2xl border-teal-600/25 px-4 py-3 dark:border-teal-400/25">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {formatDigits(selectedIds.length, pd)} کار انتخاب شده
            </span>
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.length === filtered.length ? [] : filtered.map((t) => t.id)
                )
              }
              className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              {selectedIds.length === filtered.length && filtered.length > 0
                ? 'لغو انتخاب همه'
                : 'انتخاب همه'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="تغییر اهمیت موارد انتخاب‌شده"
              defaultValue=""
              disabled={selectedIds.length === 0}
              onChange={(e) => {
                if (!e.target.value) return;
                onBulkUpdateTasks(selectedIds, { priority: e.target.value as TaskPriority });
                e.target.value = '';
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 disabled:opacity-45 dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-200"
            >
              <option value="">تغییر اهمیت...</option>
              {PRIORITY_KEYS.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>

            <select
              aria-label="تغییر دسته موارد انتخاب‌شده"
              defaultValue=""
              disabled={selectedIds.length === 0}
              onChange={(e) => {
                if (!e.target.value) return;
                onBulkUpdateTasks(selectedIds, { category: e.target.value });
                e.target.value = '';
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 disabled:opacity-45 dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-200"
            >
              <option value="">تغییر دسته...</option>
              {allCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="تغییر وضعیت موارد انتخاب‌شده"
              defaultValue=""
              disabled={selectedIds.length === 0}
              onChange={(e) => {
                if (!e.target.value) return;
                onBulkUpdateTasks(selectedIds, { status: e.target.value as TaskStatus });
                e.target.value = '';
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 disabled:opacity-45 dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-200"
            >
              <option value="">تغییر وضعیت...</option>
              {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => onBulkUpdateTasks(selectedIds, { dueDate: todayIso })}
              className="btn-3d-secondary h-9 rounded-lg px-3 text-xs font-semibold disabled:opacity-45"
            >
              بذار برای امروز
            </button>

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => {
                onBulkDeleteTasks(selectedIds);
                setSelectedIds([]);
              }}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-45 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              حذف
            </button>

            <button
              type="button"
              onClick={exitSelectMode}
              aria-label="انصراف از انتخاب چندتایی"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="surface-3d grid grid-cols-1 gap-2 rounded-2xl p-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative lg:col-span-4">
          <Search
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="جست‌وجو در کارها"
            placeholder="جست‌وجو در عنوان، پروژه یا توضیحات..."
            className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <select
          aria-label="فیلتر وضعیت"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 lg:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="all">همه</option>
          <option value="open">هنوز مونده</option>
          <option value="overdue">زمانش گذشته</option>
          <option value="done">تموم شده</option>
        </select>

        <select
          aria-label="فیلتر دسته"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 lg:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="all">همه دسته‌ها</option>
          {allCats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          aria-label="فیلتر اهمیت"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
          className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 lg:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="all">همه پرچم‌ها</option>
          {PRIORITY_KEYS.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>

        <select
          aria-label="چیدمان کارها"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 lg:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="priority">مهم‌ترها اول</option>
          <option value="dueDate">نزدیک‌ترها اول</option>
          <option value="newest">جدیدترین</option>
        </select>
      </div>

      {/* List View */}
      {viewMode === 'list' && (
        <section className="surface-3d overflow-hidden rounded-3xl">
          {filtered.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                چیزی با این انتخاب پیدا نشد.
              </p>
              <button
                type="button"
                onClick={() => onOpenNewTask()}
                className="mt-3 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
              >
                اولین کارو اضافه کن
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((task) => {
                const isDone = task.status === 'done';
                const isOverdue = !isDone && task.dueDate !== '' && task.dueDate < todayIso;
                const progress = computeSubtaskProgress(task);
                const expanded = expandedTaskId === task.id;

                const isSelected = selectedIds.includes(task.id);
                return (
                  <li
                    key={task.id}
                    className={`px-5 py-4 transition-colors ${
                      isSelected
                        ? 'bg-teal-50/55 dark:bg-teal-950/25'
                        : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.025]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {selectMode ? (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectId(task.id)}
                            aria-label={`انتخاب «${task.title}»`}
                            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-teal-700 dark:accent-teal-400"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => onToggleTaskDone(task.id)}
                            aria-label={isDone ? `بازگرداندن «${task.title}»` : `تکمیل «${task.title}»`}
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all ${
                              isDone
                                ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                                : 'border-slate-300 bg-white hover:border-teal-600 dark:border-slate-600 dark:bg-transparent'
                            }`}
                          >
                            {isDone && <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />}
                          </button>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <span
                              className={`text-sm font-semibold ${
                                isDone
                                  ? 'text-slate-400 line-through dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {task.title}
                            </span>
                          </div>
                          {task.description && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                              {task.description}
                            </p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                            <PriorityFlag priority={task.priority} showLabel />
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 rounded-full ${getCategoryColorDot(task.category, customCats)}`}
                              />
                              {getCategoryLabel(task.category, customCats)}
                            </span>
                            {task.project && task.project !== getCategoryLabel(task.category, customCats) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{task.project}</span>
                              </>
                            )}
                            {isRecurringTask(task) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400">
                                  <Repeat className="h-3 w-3" aria-hidden="true" />
                                  {formatRecurrenceSummary(task, pd)}
                                </span>
                              </>
                            )}
                            {task.dueDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    isOverdue ? 'font-medium text-red-600 dark:text-red-400' : ''
                                  }
                                >
                                  {isOverdue ? 'زمانش گذشته · ' : ''}
                                  {getRelativeDayLabel(task.dueDate, todayIso, pd)}
                                  {task.dueTime ? ` ساعت ${formatDigits(task.dueTime, pd)}` : ''}
                                </span>
                              </>
                            )}
                            {task.subtasks.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => setExpandedTaskId(expanded ? null : task.id)}
                                  className="font-medium text-teal-700 hover:underline dark:text-teal-400"
                                >
                                  {formatDigits(progress.done, pd)}/{formatDigits(progress.total, pd)} قدم کوچیک
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <select
                          aria-label={`وضعیت ${task.title}`}
                          value={task.status}
                          onChange={(e) => onChangeTaskStatus(task.id, e.target.value as TaskStatus)}
                          className="hidden h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 sm:block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          aria-label={`ویرایش «${task.title}»`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task)}
                          aria-label={`حذف «${task.title}»`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {expanded && task.subtasks.length > 0 && (
                      <ul className="mr-8 mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                        {task.subtasks.map((st) => (
                          <li key={st.id}>
                            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                              <input
                                type="checkbox"
                                checked={st.done}
                                onChange={() => onToggleSubtask(task.id, st.id)}
                                className="h-3.5 w-3.5 accent-teal-700 dark:accent-teal-400"
                              />
                              <span className={st.done ? 'line-through text-slate-400' : ''}>
                                {st.title}
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Kanban View */}
      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {(['todo', 'in_progress', 'done'] as TaskStatus[]).map((colStatus) => {
            const colTasks = filtered.filter((t) => t.status === colStatus);
            return (
              <section
                key={colStatus}
                className="well-inset-3d flex flex-col rounded-3xl border border-slate-200/70 p-3.5 dark:border-slate-800/80"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {STATUS_LABELS[colStatus]}
                  </h2>
                  <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                    {formatDigits(colTasks.length, pd)}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 px-3 py-8 text-center text-xs text-slate-400 dark:border-slate-700">
                    خالی
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {colTasks.map((task) => (
                      <article
                        key={task.id}
                        className="surface-3d rounded-2xl p-4 transition-transform duration-150 hover:-translate-y-0.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className={`text-sm font-semibold ${
                              task.status === 'done'
                                ? 'text-slate-400 line-through dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            aria-label={`ویرایش ${task.title}`}
                            className="shrink-0 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <PriorityFlag priority={task.priority} showLabel />
                          {task.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{getRelativeDayLabel(task.dueDate, todayIso, pd)}</span>
                            </>
                          )}
                          {isRecurringTask(task) && (
                            <Repeat className="h-3 w-3 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                          )}
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                          <span className="text-[11px] text-slate-400">
                            {getCategoryLabel(task.category, customCats)}
                          </span>
                          <select
                            aria-label={`تغییر ستون ${task.title}`}
                            value={task.status}
                            onChange={(e) => onChangeTaskStatus(task.id, e.target.value as TaskStatus)}
                            className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <option value="todo">هنوز مونده</option>
                            <option value="in_progress">دارم انجام میدم</option>
                            <option value="done">تموم شد</option>
                          </select>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Eisenhower Matrix View */}
      {viewMode === 'matrix' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            {
              key: 'doFirst',
              title: '۱. هم الان انجام بده',
              desc: 'کارای خیلی فوری و نزدیک به وقتش',
              items: matrix.doFirst,
              tone: 'text-red-600 dark:text-red-400',
            },
            {
              key: 'schedule',
              title: '۲. براش وقت بذار',
              desc: 'مهمه ولی می‌تونی براش برنامه بچینی',
              items: matrix.schedule,
              tone: 'text-teal-700 dark:text-teal-400',
            },
            {
              key: 'delegate',
              title: '۳. هر وقت شد / بسپار',
              desc: 'کارای معمولی که وقتش انعطاف داره',
              items: matrix.delegate,
              tone: 'text-amber-700 dark:text-amber-400',
            },
            {
              key: 'eliminate',
              title: '۴. عجله‌ای نیست / شاید لازم نباشه',
              desc: 'فقط برای وقتای اضافه',
              items: matrix.eliminate,
              tone: 'text-slate-500 dark:text-slate-400',
            },
          ].map((quad) => (
            <section
              key={quad.key}
              className="surface-3d rounded-3xl p-5"
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <h2 className={`text-sm font-bold ${quad.tone}`}>{quad.title}</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{quad.desc}</p>
                </div>
                <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                  {formatDigits(quad.items.length, pd)}
                </span>
              </div>
              {quad.items.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">اینجا خالیه.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {quad.items.map((task) => (
                    <li key={task.id} className="flex items-center justify-between gap-2 py-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleTaskDone(task.id)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-right"
                      >
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-300 dark:border-slate-600" />
                        <PriorityFlag priority={task.priority} />
                        <span className="truncate text-sm text-slate-800 dark:text-slate-100">
                          {task.title}
                        </span>
                      </button>
                      <span className="shrink-0 text-xs text-slate-400">
                        {task.dueDate ? getRelativeDayLabel(task.dueDate, todayIso, pd) : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
