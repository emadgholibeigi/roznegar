import { useState, type FormEvent } from 'react';
import { Check, Droplets, Flame, Moon, Plus, Trash2, Pencil } from 'lucide-react';
import type { AppData, Habit, MoodValue, TaskCategory } from '../types/app';
import {
  computeHabitLongestStreak,
  computeHabitStreak,
  computeHabitWeeklyRate,
  generateId,
  getAllCategories,
  getCategoryLabel,
} from '../utils/analytics';
import {
  PERSIAN_WEEKDAYS_SHORT,
  addDaysIso,
  formatDigits,
  formatJalaliDate,
  getJalaliWeekDates,
} from '../utils/jalali';
import { Modal } from '../components/Modal';
import { playSound } from '../utils/sound';

interface HabitsViewProps {
  data: AppData;
  todayIso: string;
  onToggleHabitDate: (habitId: string, dateIso: string) => void;
  onSaveHabit: (habit: Habit) => void;
  onDeleteHabit: (habit: Habit) => void;
  onUpdateWellness: (dateIso: string, patch: { waterGlasses?: number; sleepHours?: number; mood?: MoodValue }) => void;
}

const MOOD_LABELS: Record<MoodValue, string> = {
  great: 'عالی',
  good: 'خوب',
  neutral: 'معمولی',
  tired: 'خسته',
  stressed: 'پراسترس',
};

export function HabitsView({
  data,
  todayIso,
  onToggleHabitDate,
  onSaveHabit,
  onDeleteHabit,
  onUpdateWellness,
}: HabitsViewProps) {
  const pd = data.settings.persianDigits;
  const customCats = data.settings.customCategories;
  const allCats = getAllCategories(customCats);
  const weekDates = getJalaliWeekDates(todayIso);
  const activeHabits = data.habits.filter((h) => !h.archived);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('health');
  const [targetPerWeek, setTargetPerWeek] = useState(5);
  const [unit, setUnit] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [error, setError] = useState('');
  const [selectedHeatIso, setSelectedHeatIso] = useState<string | null>(null);
  const showWellness = data.settings.enabledFeatures.wellness !== false;
  const sfx = data.settings.soundEnabled;

  const todayWellness = data.wellnessLogs[todayIso] ?? {
    date: todayIso,
    waterGlasses: 0,
    sleepHours: 7,
  };

  // Build 70-day habit intensity map
  const heatmapDays = Array.from({ length: 70 }, (_, i) => addDaysIso(todayIso, -(69 - i)));
  const maxHabits = Math.max(1, activeHabits.length);

  function openNew() {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('health');
    setTargetPerWeek(5);
    setUnit('');
    setTargetAmount('');
    setError('');
    setModalOpen(true);
  }

  function openEdit(habit: Habit) {
    setEditing(habit);
    setTitle(habit.title);
    setDescription(habit.description ?? '');
    setCategory(habit.category);
    setTargetPerWeek(habit.targetPerWeek);
    setUnit(habit.unit ?? '');
    setTargetAmount(habit.targetAmount ? String(habit.targetAmount) : '');
    setError('');
    setModalOpen(true);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('اسم عادت رو بنویس.');
      return;
    }
    onSaveHabit({
      id: editing?.id ?? generateId('h'),
      title: trimmed,
      description: description.trim() || undefined,
      category,
      targetPerWeek,
      unit: unit.trim() || undefined,
      targetAmount: targetAmount ? Number(targetAmount) : undefined,
      completedDates: editing?.completedDates ?? [],
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    });
    setModalOpen(false);
  }

  const todayDoneCount = activeHabits.filter((h) => h.completedDates.includes(todayIso)).length;
  const bestStreak = activeHabits.reduce(
    (max, h) => Math.max(max, computeHabitLongestStreak(h)),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            عادت‌ها
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            امروز {formatDigits(todayDoneCount, pd)} از {formatDigits(activeHabits.length, pd)} تا رو
            انجام دادی · بهترین پشت‌سرهم: {formatDigits(bestStreak, pd)} روز
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="btn-3d-primary flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          عادت جدید
        </button>
      </div>

      {/* Weekly Habit Table */}
      <section className="surface-3d overflow-x-auto rounded-3xl">
        {activeHabits.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">هنوز عادتی نساختی.</p>
            <button
              type="button"
              onClick={openNew}
              className="mt-3 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              اولین عادتو بساز
            </button>
          </div>
        ) : (
          <table className="w-full min-w-[680px] border-collapse text-right text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                <th className="px-5 py-3 text-right font-semibold">عادت</th>
                {weekDates.map((iso, idx) => {
                  const isToday = iso === todayIso;
                  return (
                    <th key={iso} className="w-12 px-1 py-3 text-center font-semibold">
                      <span className={isToday ? 'text-teal-700 dark:text-teal-400' : ''}>
                        {PERSIAN_WEEKDAYS_SHORT[idx]}
                      </span>
                    </th>
                  );
                })}
                <th className="px-3 py-3 text-center font-semibold">پیوسته</th>
                <th className="px-3 py-3 text-center font-semibold">هدف هفته</th>
                <th className="w-20 px-4 py-3 text-center font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeHabits.map((habit) => {
                const streak = computeHabitStreak(habit, todayIso);
                const rate = computeHabitWeeklyRate(habit, todayIso);
                return (
                  <tr
                    key={habit.id}
                    className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {habit.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {getCategoryLabel(habit.category, customCats)}
                        {habit.targetAmount && habit.unit
                          ? ` · روزانه ${formatDigits(habit.targetAmount, pd)} ${habit.unit}`
                          : ''}
                      </div>
                    </td>
                    {weekDates.map((iso) => {
                      const done = habit.completedDates.includes(iso);
                      const isFuture = iso > todayIso;
                      return (
                        <td key={iso} className="px-1 py-3 text-center">
                          <button
                            type="button"
                            disabled={isFuture}
                            onClick={() => onToggleHabitDate(habit.id, iso)}
                            aria-label={`${habit.title} - ${formatJalaliDate(iso, { persianDigits: pd })} (${done ? 'انجام شده' : 'انجام نشده'})`}
                            className={`mx-auto flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-150 disabled:opacity-35 ${
                              done
                                ? 'keycap-active-3d'
                                : iso === todayIso
                                  ? 'border border-teal-500/80 bg-teal-50/70 hover:bg-teal-100 dark:border-teal-400/70 dark:bg-teal-950/30'
                                  : 'border border-slate-200/80 bg-white/70 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                            }`}
                          >
                            {done && <Check className="h-4 w-4" aria-hidden="true" />}
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-3 py-3 text-center">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        <Flame
                          className={`h-3.5 w-3.5 ${streak > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                          aria-hidden="true"
                        />
                        {formatDigits(streak, pd)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <div className="text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                        {formatDigits(rate.done, pd)}/{formatDigits(rate.target, pd)}
                      </div>
                      <div className="mx-auto mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-teal-700 dark:bg-teal-400"
                          style={{ width: `${rate.percent}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(habit)}
                          aria-label={`ویرایش عادت ${habit.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHabit(habit)}
                          aria-label={`حذف عادت ${habit.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* Wellness + 70-day Heatmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {showWellness && (
        <section className="surface-3d rounded-3xl p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            آب و حال امروز
          </h2>
          <div className="mt-4 space-y-5">
            {/* Water */}
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                  <Droplets className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  آب امروز
                </span>
                <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  {formatDigits(todayWellness.waterGlasses, pd)} از{' '}
                  {formatDigits(data.settings.dailyWaterGoal, pd)} لیوان
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: data.settings.dailyWaterGoal }, (_, idx) => {
                  const filled = idx < todayWellness.waterGlasses;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        playSound('pop', sfx);
                        onUpdateWellness(todayIso, {
                          waterGlasses: filled ? idx : idx + 1,
                        });
                      }}
                      aria-label={`ثبت ${idx + 1} لیوان آب`}
                      className={`h-9 min-w-[32px] flex-1 rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                        filled
                          ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                          : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                      }`}
                    >
                      {formatDigits(idx + 1, pd)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sleep */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                  <Moon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  دیشب چقدر خوابیدی؟
                </span>
                <span className="tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {formatDigits(todayWellness.sleepHours, pd)} ساعت
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={12}
                step={0.5}
                value={todayWellness.sleepHours}
                onChange={(e) =>
                  onUpdateWellness(todayIso, { sleepHours: Number(e.target.value) })
                }
                aria-label="ساعت خواب دیشب"
                className="w-full accent-teal-700 dark:accent-teal-400"
              />
              <div className="mt-1 flex justify-between text-[11px] tabular-nums text-slate-400">
                <span>{formatDigits(3, pd)} ساعت</span>
                <span>{formatDigits(7.5, pd)} ساعت (پیشنهادی)</span>
                <span>{formatDigits(12, pd)} ساعت</span>
              </div>
            </div>

            {/* Mood */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                حالم چطوره؟
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {(Object.keys(MOOD_LABELS) as MoodValue[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      playSound('pop', sfx);
                      onUpdateWellness(todayIso, { mood: m });
                    }}
                    className={`min-h-[38px] rounded-lg border text-xs font-medium transition-colors ${
                      todayWellness.mood === m
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {MOOD_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
        )}

        <section className={`surface-3d rounded-3xl p-5 ${showWellness ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                عادت‌های ۷۰ روز گذشته
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                روی هر روز بزن تا ببینی چند تا انجام دادی.
              </p>
            </div>
            <div className="hidden items-center gap-1 text-[10px] text-slate-400 sm:flex">
              <span>کم</span>
              <span className="h-3 w-3 rounded-sm bg-slate-100 dark:bg-slate-800" />
              <span className="h-3 w-3 rounded-sm bg-teal-200 dark:bg-teal-900" />
              <span className="h-3 w-3 rounded-sm bg-teal-400 dark:bg-teal-700" />
              <span className="h-3 w-3 rounded-sm bg-teal-700 dark:bg-teal-400" />
              <span>زیاد</span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-10 gap-1.5 sm:grid-cols-14">
            {heatmapDays.map((iso) => {
              const count = activeHabits.filter((h) => h.completedDates.includes(iso)).length;
              const ratio = count / maxHabits;
              const isSelected = selectedHeatIso === iso;
              const cellClass =
                count === 0
                  ? 'bg-slate-100 dark:bg-slate-800'
                  : ratio < 0.34
                    ? 'bg-teal-200 dark:bg-teal-900'
                    : ratio < 0.7
                      ? 'bg-teal-400 dark:bg-teal-600'
                      : 'bg-teal-700 dark:bg-teal-400';
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedHeatIso(iso)}
                  aria-label={`${formatJalaliDate(iso, { persianDigits: pd })}: ${formatDigits(count, pd)} عادت`}
                  title={`${formatJalaliDate(iso, { persianDigits: pd })}: ${formatDigits(count, pd)} عادت`}
                  className={`aspect-square rounded transition-transform hover:scale-110 ${cellClass} ${
                    isSelected
                      ? 'ring-2 ring-teal-700 ring-offset-1 dark:ring-teal-300 dark:ring-offset-slate-900'
                      : iso === todayIso
                        ? 'ring-2 ring-slate-900 dark:ring-slate-100'
                        : ''
                  }`}
                />
              );
            })}
          </div>

          {selectedHeatIso && (() => {
            const doneHabits = activeHabits.filter((h) => h.completedDates.includes(selectedHeatIso));
            return (
              <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-700/70 dark:bg-slate-800/40 dark:text-slate-200">
                <span className="font-bold">
                  {formatJalaliDate(selectedHeatIso, { withWeekday: true, persianDigits: pd })}:
                </span>{' '}
                {doneHabits.length === 0
                  ? 'اون روز هیچ عادتی تیک نخورده.'
                  : `${formatDigits(doneHabits.length, pd)} عادت (${doneHabits.map((h) => h.title).join('، ')})`}
              </div>
            );
          })()}
        </section>
      </div>

      {/* Add/Edit Habit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش عادت' : 'عادت تازه'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="habit-title"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              عنوان عادت *
            </label>
            <input
              id="habit-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="مثلاً: پیاده‌روی روزانه، مطالعه"
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
          </div>

          <div>
            <label
              htmlFor="habit-desc"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              توضیح کوتاه
            </label>
            <input
              id="habit-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثلاً: حداقل ۳۰ دقیقه صبح‌ها"
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="habit-cat"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                دسته‌بندی
              </label>
              <select
                id="habit-cat"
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
            <div>
              <label
                htmlFor="habit-freq"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                هدف هفتگی (روز)
              </label>
              <select
                id="habit-freq"
                value={targetPerWeek}
                onChange={(e) => setTargetPerWeek(Number(e.target.value))}
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {formatDigits(n, pd)} روز در هفته
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="habit-amount"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                مقدار روزانه (اختیاری)
              </label>
              <input
                id="habit-amount"
                type="number"
                min={1}
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="مثلاً: 20"
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="habit-unit"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                واحد (اختیاری)
              </label>
              <input
                id="habit-unit"
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="صفحه، دقیقه..."
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              {editing ? 'ذخیره' : 'اضافه کن'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
