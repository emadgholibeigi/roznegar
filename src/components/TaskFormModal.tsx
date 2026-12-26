import { useEffect, useState, type FormEvent } from 'react';
import { ListPlus, Plus, Trash2 } from 'lucide-react';
import type {
  CustomCategory,
  RecurrenceRule,
  Subtask,
  Task,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from '../types/app';
import {
  CATEGORY_COLORS,
  generateId,
  getAllCategories,
  getCategoryLabel,
  normalizePriority,
} from '../utils/analytics';
import { getTodayIso } from '../utils/jalali';
import { normalizeRecurrenceRule } from '../utils/recurrence';
import { JalaliDateInput } from './JalaliDateInput';
import { Modal } from './Modal';
import { PriorityFlagPicker } from './PriorityFlag';
import { RecurrencePicker } from './RecurrencePicker';

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (task: Task) => void;
  onAddCategory?: (category: CustomCategory) => void;
  onSwitchToBatch?: (initialText?: string) => void;
  customCategories: CustomCategory[];
  initialTask?: Task | null;
  draftTask?: Partial<Task> | null;
  defaultDate?: string;
  defaultTime?: string;
  persianDigits: boolean;
}

const COLOR_OPTIONS: CustomCategory['color'][] = [
  'teal',
  'sky',
  'indigo',
  'amber',
  'rose',
  'emerald',
  'slate',
];

export function TaskFormModal({
  open,
  onClose,
  onSave,
  onAddCategory,
  onSwitchToBatch,
  customCategories,
  initialTask,
  draftTask,
  defaultDate,
  defaultTime,
  persianDigits,
}: TaskFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(getTodayIso());
  const [dueTime, setDueTime] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('p3');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [category, setCategory] = useState<TaskCategory>('personal');
  const [project, setProject] = useState('');
  const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule>({
    type: 'none',
    interval: 1,
  });
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [showMore, setShowMore] = useState(false);

  // Quick inline category creator
  const [addingCat, setAddingCat] = useState(false);
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatColor, setNewCatColor] = useState<CustomCategory['color']>('teal');

  const [error, setError] = useState('');
  const categories = getAllCategories(customCategories);

  useEffect(() => {
    if (!open) return;
    if (initialTask) {
      setTitle(initialTask.title);
      setDescription(initialTask.description);
      setDueDate(initialTask.dueDate);
      setDueTime(initialTask.dueTime ?? '');
      setPriority(normalizePriority(initialTask.priority));
      setStatus(initialTask.status);
      setCategory(initialTask.category);
      setProject(initialTask.project);
      setRecurrenceRule(normalizeRecurrenceRule(initialTask));
      setSubtasks(initialTask.subtasks);
      setShowMore(Boolean(initialTask.description || initialTask.subtasks.length > 0 || initialTask.project));
    } else if (draftTask) {
      setTitle(draftTask.title ?? '');
      setDescription(draftTask.description ?? '');
      setDueDate(draftTask.dueDate ?? defaultDate ?? getTodayIso());
      setDueTime(draftTask.dueTime ?? defaultTime ?? '');
      setPriority(draftTask.priority ? normalizePriority(draftTask.priority) : 'p3');
      setStatus(draftTask.status ?? 'todo');
      setCategory(draftTask.category ?? 'personal');
      setProject(draftTask.project ?? '');
      setRecurrenceRule(
        draftTask.recurrenceRule
          ? draftTask.recurrenceRule
          : draftTask.recurrence && draftTask.recurrence !== 'none'
            ? { type: draftTask.recurrence, interval: 1 }
            : { type: 'none', interval: 1 }
      );
      setSubtasks(draftTask.subtasks ?? []);
      setShowMore(true);
    } else {
      setTitle('');
      setDescription('');
      setDueDate(defaultDate ?? getTodayIso());
      setDueTime(defaultTime ?? '');
      setPriority('p3');
      setStatus('todo');
      setCategory('personal');
      setProject('');
      setRecurrenceRule({ type: 'none', interval: 1 });
      setSubtasks([]);
      setShowMore(false);
    }
    setNewSubtask('');
    setAddingCat(false);
    setNewCatLabel('');
    setError('');
  }, [open, initialTask, draftTask, defaultDate, defaultTime]);

  function addSubtask() {
    const trimmed = newSubtask.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [...prev, { id: generateId('st'), title: trimmed, done: false }]);
    setNewSubtask('');
  }

  function handleQuickCreateCategory() {
    const label = newCatLabel.trim();
    if (!label || !onAddCategory) return;
    const cat: CustomCategory = {
      id: generateId('cat'),
      label,
      color: newCatColor,
    };
    onAddCategory(cat);
    setCategory(cat.id);
    setNewCatLabel('');
    setAddingCat(false);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('اسم کار رو بنویس.');
      return;
    }
    const nowIso = new Date().toISOString();
    const finalTime = dueTime || recurrenceRule.times?.[0] || undefined;

    onSave({
      id: initialTask?.id ?? generateId('t'),
      title: trimmed,
      description: description.trim(),
      dueDate,
      dueTime: finalTime,
      priority,
      status,
      category,
      project: project.trim() || getCategoryLabel(category, customCategories),
      recurrence: recurrenceRule.type,
      recurrenceRule: recurrenceRule.type === 'none' ? undefined : recurrenceRule,
      subtasks,
      createdAt: initialTask?.createdAt ?? nowIso,
      completedAt: status === 'done' ? initialTask?.completedAt ?? nowIso : undefined,
    });
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialTask ? 'ویرایش کار' : 'کار جدید'}
      subtitle="همه چیز رو قبل از ثبت راحت تنظیم کن"
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title */}
        <div>
          <label
            htmlFor="task-title-input"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            اسم کار *
          </label>
          <input
            id="task-title-input"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="مثلاً: خرید نان، تماس با پزشک، مطالعه..."
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          />
          {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>

        {/* 5-Flag Priority Picker */}
        <div>
          <div className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            چقدر مهمه؟
          </div>
          <PriorityFlagPicker value={priority} onChange={setPriority} />
        </div>

        {/* Date & Time */}
        <div className="grid grid-cols-2 gap-2.5">
          <JalaliDateInput
            id="task-due-date"
            label="برای کی؟"
            value={dueDate}
            onChange={setDueDate}
            persianDigits={persianDigits}
          />
          <div>
            <label
              htmlFor="task-due-time"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              ساعت (اگه داره)
            </label>
            <input
              id="task-due-time"
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Category + Status */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="task-category"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                دسته
              </label>
              {onAddCategory && (
                <button
                  type="button"
                  onClick={() => setAddingCat((v) => !v)}
                  className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  {addingCat ? 'بستن' : '+ دسته جدید'}
                </button>
              )}
            </div>
            <select
              id="task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            {addingCat && onAddCategory && (
              <div className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCatLabel}
                    onChange={(e) => setNewCatLabel(e.target.value)}
                    placeholder="نام دسته جدید..."
                    aria-label="نام دسته‌بندی جدید"
                    className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleQuickCreateCategory}
                    className="btn-3d-primary h-8 rounded-lg px-3 text-xs font-semibold"
                  >
                    ساخت
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewCatColor(c)}
                      aria-label={`رنگ ${c}`}
                      className={`h-5 w-5 rounded-full ${CATEGORY_COLORS[c].dot} ${
                        newCatColor === c ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="task-status"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              وضعیت
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
            >
              <option value="todo">هنوز مونده</option>
              <option value="in_progress">دارم انجام میدم</option>
              <option value="done">تموم شد</option>
            </select>
          </div>
        </div>

        {/* Simple Progressive Recurrence Picker */}
        <RecurrencePicker
          value={recurrenceRule}
          onChange={setRecurrenceRule}
          anchorDateIso={dueDate || getTodayIso()}
          persianDigits={persianDigits}
        />

        {/* Optional Details Toggle to keep UI simple */}
        <button
          type="button"
          onClick={() => setShowMore((m) => !m)}
          className="text-xs font-semibold text-slate-600 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400"
        >
          {showMore ? '− بستن توضیح بیشتر' : '+ توضیح و کارهای کوچیک‌تر (اگه خواستی)'}
        </button>

        {showMore && (
          <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div>
              <label
                htmlFor="task-project"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                نام پروژه یا لیست
              </label>
              <input
                id="task-project"
                type="text"
                value={project}
                onChange={(e) => setProject(e.target.value)}
                placeholder="مثلاً: پروژه آفتاب، خرید خانه"
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="task-desc-input"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                توضیحات
              </label>
              <textarea
                id="task-desc-input"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="یادداشت یا جزئیات تکمیلی..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              />
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                کارهای کوچیک‌تر (تیک‌زدنی)
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSubtask();
                    }
                  }}
                  aria-label="عنوان زیرکار جدید"
                  placeholder="یه قدم کوچیک بنویس..."
                  className="min-h-[40px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={addSubtask}
                  aria-label="افزودن زیرکار"
                  className="btn-3d-secondary flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  افزودن
                </button>
              </div>
              {subtasks.length > 0 && (
                <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {subtasks.map((st) => (
                    <li key={st.id} className="flex items-center justify-between gap-2 py-2">
                      <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={st.done}
                          onChange={() =>
                            setSubtasks((prev) =>
                              prev.map((item) =>
                                item.id === st.id ? { ...item, done: !item.done } : item
                              )
                            )
                          }
                          className="h-4 w-4 accent-teal-700 dark:accent-teal-400"
                        />
                        <span className={st.done ? 'truncate text-slate-400 line-through' : 'truncate'}>
                          {st.title}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== st.id))}
                        aria-label={`حذف زیرکار ${st.title}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
          <div>
            {!initialTask && onSwitchToBatch && (
              <button
                type="button"
                onClick={() => {
                  const carry = title;
                  onClose();
                  onSwitchToBatch(carry);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/40"
              >
                <ListPlus className="h-4 w-4" aria-hidden="true" />
                چندتا کار با هم اضافه کن
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-3d-secondary min-h-[42px] whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="btn-3d-primary min-h-[42px] whitespace-nowrap rounded-xl px-5 py-2 text-sm font-bold"
            >
              {initialTask ? 'ذخیره' : 'ثبت کار'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
