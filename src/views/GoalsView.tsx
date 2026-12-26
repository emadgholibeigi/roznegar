import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import type { AppData, Goal, GoalMilestone, TaskCategory } from '../types/app';
import { computeGoalProgress, generateId, getAllCategories, getCategoryLabel } from '../utils/analytics';
import { addDaysIso, formatDigits, formatJalaliDate } from '../utils/jalali';
import { JalaliDateInput } from '../components/JalaliDateInput';
import { Modal } from '../components/Modal';
import { TiltCard } from '../components/TiltCard';

interface GoalsViewProps {
  data: AppData;
  todayIso: string;
  onSaveGoal: (goal: Goal) => void;
  onDeleteGoal: (goal: Goal) => void;
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
}

export function GoalsView({
  data,
  todayIso,
  onSaveGoal,
  onDeleteGoal,
  onToggleMilestone,
}: GoalsViewProps) {
  const pd = data.settings.persianDigits;
  const customCats = data.settings.customCategories;
  const allCats = getAllCategories(customCats);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('personal');
  const [targetDate, setTargetDate] = useState(addDaysIso(todayIso, 90));
  const [milestones, setMilestones] = useState<GoalMilestone[]>([]);
  const [newMilestone, setNewMilestone] = useState('');
  const [error, setError] = useState('');

  function openNew() {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('personal');
    setTargetDate(addDaysIso(todayIso, 90));
    setMilestones([]);
    setNewMilestone('');
    setError('');
    setModalOpen(true);
  }

  function openEdit(goal: Goal) {
    setEditing(goal);
    setTitle(goal.title);
    setDescription(goal.description);
    setCategory(goal.category);
    setTargetDate(goal.targetDate);
    setMilestones(goal.milestones);
    setNewMilestone('');
    setError('');
    setModalOpen(true);
  }

  function addMilestone() {
    const t = newMilestone.trim();
    if (!t) return;
    setMilestones((prev) => [...prev, { id: generateId('m'), title: t, done: false }]);
    setNewMilestone('');
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('اسم هدف رو بنویس.');
      return;
    }
    onSaveGoal({
      id: editing?.id ?? generateId('g'),
      title: title.trim(),
      description: description.trim(),
      category,
      targetDate,
      milestones,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    });
    setModalOpen(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            هدف‌ها
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            هدفای بزرگتو به چند تا قدم کوچیک تقسیم کن
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="btn-3d-primary flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-bold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          هدف جدید
        </button>
      </div>

      {data.goals.length === 0 ? (
        <div className="surface-3d rounded-3xl px-5 py-12 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            هنوز هدفی نذاشتی.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-3 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            اولین هدفتو بذار
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {data.goals.map((goal) => {
            const progress = computeGoalProgress(goal);
            return (
              <TiltCard
                key={goal.id}
                maxTilt={2.8}
                className="surface-3d flex flex-col rounded-3xl p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {getCategoryLabel(goal.category, customCats)} · تا:{' '}
                      {formatJalaliDate(goal.targetDate, { persianDigits: pd })}
                    </div>
                    <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                      {goal.title}
                    </h2>
                    {goal.description && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {goal.description}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => openEdit(goal)}
                      aria-label={`ویرایش هدف ${goal.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal)}
                      aria-label={`حذف هدف ${goal.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      پیشرفت ({formatDigits(progress.done, pd)} از {formatDigits(progress.total, pd)} مرحله)
                    </span>
                    <span className="font-bold tabular-nums text-teal-700 dark:text-teal-400">
                      {formatDigits(progress.percent, pd)}٪
                    </span>
                  </div>
                  <div className="well-inset-3d h-2.5 overflow-hidden rounded-full p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-teal-400 via-teal-600 to-teal-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-all dark:from-teal-200 dark:via-teal-400 dark:to-teal-500"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>

                {goal.milestones.length > 0 && (
                  <ul className="mt-4 divide-y divide-slate-200/70 border-t border-slate-200/70 pt-2 dark:divide-slate-700/70 dark:border-slate-700/70">
                    {goal.milestones.map((ms) => (
                      <li key={ms.id} className="py-2">
                        <button
                          type="button"
                          onClick={() => onToggleMilestone(goal.id, ms.id)}
                          className="flex w-full items-center gap-2.5 text-right text-sm"
                        >
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-all ${
                              ms.done
                                ? 'keycap-active-3d'
                                : 'well-inset-3d border border-slate-300/80 dark:border-slate-600/80'
                            }`}
                          >
                            {ms.done && <Check className="h-3 w-3" aria-hidden="true" />}
                          </span>
                          <span
                            className={
                              ms.done
                                ? 'text-slate-400 line-through dark:text-slate-500'
                                : 'text-slate-800 dark:text-slate-200'
                            }
                          >
                            {ms.title}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </TiltCard>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'ویرایش هدف' : 'هدف تازه'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="goal-title" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              عنوان هدف *
            </label>
            <input
              id="goal-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="مثلاً: یادگیری زبان جدید یا خرید خودرو"
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
          </div>

          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-label="توضیحات هدف"
            placeholder="چرا این هدف برایتان مهم است؟"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="goal-cat" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                دسته‌بندی
              </label>
              <select
                id="goal-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {allCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <JalaliDateInput
              id="goal-date"
              label="تاریخ هدف (شمسی)"
              value={targetDate}
              onChange={setTargetDate}
              allowClear={false}
              persianDigits={pd}
            />
          </div>

          <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              قدم‌های رسیدن به هدف
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newMilestone}
                onChange={(e) => setNewMilestone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addMilestone();
                  }
                }}
                aria-label="قدم جدید"
                placeholder="یه قدم کوچیک بنویس..."
                className="min-h-[40px] flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={addMilestone}
                className="min-h-[40px] rounded-lg border border-slate-200 px-3 text-xs font-medium dark:border-slate-700"
              >
                افزودن
              </button>
            </div>
            {milestones.length > 0 && (
              <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                {milestones.map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                    <span className="truncate">{m.title}</span>
                    <button
                      type="button"
                      onClick={() => setMilestones((prev) => prev.filter((x) => x.id !== m.id))}
                      aria-label={`حذف مرحله ${m.title}`}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-3d-secondary min-h-[42px] rounded-xl px-4 text-sm font-medium"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="btn-3d-primary min-h-[42px] rounded-xl px-5 text-sm font-bold"
            >
              {editing ? 'ذخیره' : 'ثبت هدف'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
