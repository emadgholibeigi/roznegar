import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  ListPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  CustomCategory,
  RecurrenceType,
  Task,
  TaskCategory,
  TaskPriority,
} from '../types/app';
import {
  PRIORITY_KEYS,
  PRIORITY_LABELS,
  getAllCategories,
} from '../utils/analytics';
import {
  createEmptyDraft,
  draftsToTasks,
  parseDraftLines,
  type TaskDraft,
} from '../utils/batchTasks';
import { formatDigits, getTodayIso } from '../utils/jalali';
import { JalaliDateInput } from './JalaliDateInput';
import { Modal } from './Modal';
import { PriorityFlag } from './PriorityFlag';

interface BatchTaskModalProps {
  open: boolean;
  onClose: () => void;
  onSaveBatch: (tasks: Task[]) => void;
  customCategories: CustomCategory[];
  defaultDate?: string;
  initialText?: string;
  persianDigits: boolean;
}

export function BatchTaskModal({
  open,
  onClose,
  onSaveBatch,
  customCategories,
  defaultDate,
  initialText,
  persianDigits,
}: BatchTaskModalProps) {
  const todayIso = getTodayIso();
  const baseDate = defaultDate ?? todayIso;
  const allCats = getAllCategories(customCategories);

  const [pasteText, setPasteText] = useState('');
  const [drafts, setDrafts] = useState<TaskDraft[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [bulkDate, setBulkDate] = useState(baseDate);
  const [bulkCategory, setBulkCategory] = useState<TaskCategory>('personal');
  const [bulkPriority, setBulkPriority] = useState<TaskPriority>('p3');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setBulkDate(baseDate);
    setBulkCategory('personal');
    setBulkPriority('p3');
    setError('');
    setExpandedId(null);

    if (initialText && initialText.trim()) {
      const lines = parseDraftLines(initialText);
      if (lines.length > 0) {
        setDrafts(
          lines.map((title) => ({
            ...createEmptyDraft({ dueDate: baseDate, category: 'personal', priority: 'p3' }),
            title,
          }))
        );
        setPasteText('');
        return;
      }
    }

    setPasteText('');
    setDrafts([
      createEmptyDraft({ dueDate: baseDate, category: 'personal', priority: 'p2' }),
      createEmptyDraft({ dueDate: baseDate, category: 'personal', priority: 'p3' }),
    ]);
  }, [open, baseDate, initialText]);

  function handleParseIntoDrafts() {
    const lines = parseDraftLines(pasteText);
    if (lines.length === 0) return;
    const added = lines.map((title) => ({
      ...createEmptyDraft({
        dueDate: bulkDate,
        category: bulkCategory,
        priority: bulkPriority,
      }),
      title,
    }));
    setDrafts((prev) => {
      const nonEmpty = prev.filter((d) => d.title.trim().length > 0);
      return [...nonEmpty, ...added];
    });
    setPasteText('');
    if (error) setError('');
  }

  function updateDraft(id: string, patch: Partial<TaskDraft>) {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    if (error) setError('');
  }

  function duplicateDraft(d: TaskDraft) {
    const copy = { ...d, id: createEmptyDraft().id };
    setDrafts((prev) => {
      const idx = prev.findIndex((item) => item.id === d.id);
      if (idx === -1) return [...prev, copy];
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  }

  function removeDraft(id: string) {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
    if (expandedId === id) setExpandedId(null);
  }

  function applyDefaultsToAll() {
    setDrafts((prev) =>
      prev.map((d) => ({
        ...d,
        dueDate: bulkDate,
        category: bulkCategory,
        priority: bulkPriority,
      }))
    );
  }

  function handleSubmit() {
    // Include pasted lines automatically if user forgot to click add
    let finalDrafts = drafts;
    if (pasteText.trim()) {
      const extraLines = parseDraftLines(pasteText);
      const extra = extraLines.map((title) => ({
        ...createEmptyDraft({
          dueDate: bulkDate,
          category: bulkCategory,
          priority: bulkPriority,
        }),
        title,
      }));
      finalDrafts = [...drafts, ...extra];
    }

    const tasks = draftsToTasks(finalDrafts, customCategories);
    if (tasks.length === 0) {
      setError('حداقل اسم یه کار رو بنویس تا ثبت بشه.');
      return;
    }
    onSaveBatch(tasks);
    onClose();
  }

  const readyCount =
    drafts.filter((d) => d.title.trim().length > 0).length +
    parseDraftLines(pasteText).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="افزودن و ویرایش چندتا کار با هم"
      subtitle="همه رو اول اینجا بچین و ویرایش کن، بعد یه‌جا ثبتشون کن"
      maxWidth="2xl"
    >
      <div className="space-y-5">
        {/* Paste multi-line box */}
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/[0.07] dark:bg-white/[0.03]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="batch-paste-area"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <ListPlus className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              یه لیست رو پیست کن (هر خط یه کار)
            </label>
            <button
              type="button"
              onClick={handleParseIntoDrafts}
              disabled={!pasteText.trim()}
              className="btn-3d-secondary h-8 rounded-lg px-3 text-xs font-semibold disabled:opacity-45"
            >
              بیار تو لیست پایین
            </button>
          </div>
          <textarea
            id="batch-paste-area"
            rows={2}
            value={pasteText}
            onChange={(e) => {
              setPasteText(e.target.value);
              if (error) setError('');
            }}
            placeholder={'مثلاً:\n- خرید نان و شیر\n- تماس با پزشک\n- مطالعه ۲۰ دقیقه'}
            className="w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-100"
          />
        </div>

        {/* Apply defaults to all drafts */}
        <div className="flex flex-wrap items-end justify-between gap-2 rounded-2xl border border-slate-200/70 bg-white p-3 dark:border-white/[0.07] dark:bg-white/[0.02]">
          <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
            <JalaliDateInput
              id="batch-default-date"
              label="تاریخ برای همه"
              value={bulkDate}
              onChange={setBulkDate}
              allowClear={false}
              persianDigits={persianDigits}
            />
            <div>
              <label
                htmlFor="batch-default-cat"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                دسته برای همه
              </label>
              <select
                id="batch-default-cat"
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              >
                {allCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="batch-default-priority"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                اهمیت برای همه
              </label>
              <select
                id="batch-default-priority"
                value={bulkPriority}
                onChange={(e) => setBulkPriority(e.target.value as TaskPriority)}
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              >
                {PRIORITY_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {PRIORITY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            onClick={applyDefaultsToAll}
            disabled={drafts.length === 0}
            className="btn-3d-secondary min-h-[42px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold text-teal-800 disabled:opacity-40 dark:text-teal-300"
          >
            اعمال روی همه
          </button>
        </div>

        {/* Editable Draft List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
              پیش‌نویس کارها ({formatDigits(drafts.length, persianDigits)})
            </h3>
            <button
              type="button"
              onClick={() =>
                setDrafts((prev) => [
                  ...prev,
                  createEmptyDraft({
                    dueDate: bulkDate,
                    category: bulkCategory,
                    priority: bulkPriority,
                  }),
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              ردیف جدید
            </button>
          </div>

          {drafts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400 dark:border-white/10">
              فعلاً پیش‌نویسی نیست. لیستت رو بالا بنویس یا «ردیف جدید» بزن.
            </div>
          ) : (
            <ul className="max-h-[42vh] space-y-2.5 overflow-y-auto pl-1">
              {drafts.map((d, idx) => {
                const expanded = expandedId === d.id;
                return (
                  <li
                    key={d.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-3 transition-colors hover:border-slate-300 dark:border-white/[0.08] dark:bg-[#151c2c] dark:hover:border-white/15"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold tabular-nums text-slate-500 dark:bg-white/[0.06] dark:text-slate-400">
                        {formatDigits(idx + 1, persianDigits)}
                      </span>
                      <input
                        type="text"
                        value={d.title}
                        onChange={(e) => updateDraft(d.id, { title: e.target.value })}
                        placeholder="اسم کار رو بنویس..."
                        aria-label={`عنوان پیش‌نویس ${idx + 1}`}
                        className="min-h-[38px] flex-1 rounded-lg border border-transparent bg-slate-50 px-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:bg-white/[0.04] dark:text-slate-100 dark:focus:bg-[#0d1320]"
                      />
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : d.id)}
                        aria-label={`توضیحات بیشتر پیش‌نویس ${idx + 1}`}
                        title="توضیحات و پروژه"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
                      >
                        {expanded ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateDraft(d)}
                        aria-label={`کپی پیش‌نویس ${idx + 1}`}
                        title="کپی این ردیف"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDraft(d.id)}
                        aria-label={`حذف پیش‌نویس ${idx + 1}`}
                        title="حذف ردیف"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-12">
                      <div className="flex items-center gap-1.5 sm:col-span-3">
                        <PriorityFlag priority={d.priority} size="sm" />
                        <select
                          aria-label={`اهمیت پیش‌نویس ${idx + 1}`}
                          value={d.priority}
                          onChange={(e) =>
                            updateDraft(d.id, { priority: e.target.value as TaskPriority })
                          }
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-200"
                        >
                          {PRIORITY_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {PRIORITY_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <select
                          aria-label={`دسته پیش‌نویس ${idx + 1}`}
                          value={d.category}
                          onChange={(e) => updateDraft(d.id, { category: e.target.value })}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-200"
                        >
                          {allCats.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <input
                          type="time"
                          aria-label={`ساعت پیش‌نویس ${idx + 1}`}
                          value={d.dueTime}
                          onChange={(e) => updateDraft(d.id, { dueTime: e.target.value })}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums text-slate-700 dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-200"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <select
                          aria-label={`تکرار پیش‌نویس ${idx + 1}`}
                          value={d.recurrence}
                          onChange={(e) =>
                            updateDraft(d.id, { recurrence: e.target.value as RecurrenceType })
                          }
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-200"
                        >
                          <option value="none">بدون تکرار</option>
                          <option value="hourly">هر ساعت</option>
                          <option value="daily">هر روز</option>
                          <option value="weekly">هر هفته</option>
                          <option value="monthly">هر ماه</option>
                          <option value="yearly">هر سال</option>
                        </select>
                      </div>
                    </div>

                    {expanded && (
                      <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 sm:grid-cols-3 dark:border-white/[0.06]">
                        <JalaliDateInput
                          label="تاریخ شمسی"
                          value={d.dueDate}
                          onChange={(iso) => updateDraft(d.id, { dueDate: iso })}
                          persianDigits={persianDigits}
                        />
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                            پروژه یا لیست
                          </label>
                          <input
                            type="text"
                            value={d.project}
                            onChange={(e) => updateDraft(d.id, { project: e.target.value })}
                            placeholder="مثلاً: کارای خانه"
                            className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                            یادداشت کوتاه
                          </label>
                          <input
                            type="text"
                            value={d.description}
                            onChange={(e) => updateDraft(d.id, { description: e.target.value })}
                            placeholder="توضیح تکمیلی..."
                            className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-white/10 dark:bg-[#0d1320] dark:text-slate-100"
                          />
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {readyCount > 0
              ? `${formatDigits(readyCount, persianDigits)} کار آماده ثبته`
              : 'هنوز عنوانی وارد نشده'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-3d-secondary min-h-[42px] whitespace-nowrap rounded-xl px-4 text-sm font-medium"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="btn-3d-primary min-h-[42px] whitespace-nowrap rounded-xl px-5 text-sm font-bold"
            >
              ثبت همه‌ی کارها ({formatDigits(readyCount, persianDigits)})
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
