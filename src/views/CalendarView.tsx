import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import type { AppData, CalendarEvent, Task } from '../types/app';
import { PriorityFlag } from '../components/PriorityFlag';
import {
  JALALI_MONTH_NAMES,
  PERSIAN_WEEKDAYS,
  PERSIAN_WEEKDAYS_SHORT,
  addDaysIso,
  buildJalaliMonthGrid,
  formatDigits,
  formatGregorianFull,
  formatGregorianShort,
  formatJalaliDate,
  formatNumber,
  getJalaliWeekDates,
  getSolarOccasion,
  isValidGregorianDate,
  isValidJalaliDate,
  isoToJalali,
  jalaliMonthLength,
  jalaliToIso,
  shiftJalaliMonth,
  toGregorian,
  toJalali,
} from '../utils/jalali';
import {
  doesTaskOccurOnIso,
  formatRecurrenceSummary,
  isRecurringTask,
} from '../utils/recurrence';
import { EVENT_CATEGORY_LABELS } from '../components/EventFormModal';

interface CalendarViewProps {
  data: AppData;
  todayIso: string;
  onOpenNewEvent: (dateIso: string, timeStr?: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (event: CalendarEvent) => void;
  onOpenNewTask: (dateIso: string, timeStr?: string) => void;
  onToggleTaskDone: (id: string) => void;
  onEditTask: (task: Task) => void;
}

type CalendarMode = 'day' | 'week' | 'month' | 'year';

export function CalendarView({
  data,
  todayIso,
  onOpenNewEvent,
  onEditEvent,
  onDeleteEvent,
  onOpenNewTask,
  onToggleTaskDone,
  onEditTask,
}: CalendarViewProps) {
  const pd = data.settings.persianDigits;
  const todayJ = isoToJalali(todayIso);

  const [mode, setMode] = useState<CalendarMode>('month');
  const [viewMonth, setViewMonth] = useState({ jy: todayJ.jy, jm: todayJ.jm });
  const [selectedIso, setSelectedIso] = useState(todayIso);

  // Date Converter state
  const [showConverter, setShowConverter] = useState(false);
  const [convJy, setConvJy] = useState(String(todayJ.jy));
  const [convJm, setConvJm] = useState(String(todayJ.jm));
  const [convJd, setConvJd] = useState(String(todayJ.jd));
  const [convG, setConvG] = useState(todayIso);

  const cells = buildJalaliMonthGrid(viewMonth.jy, viewMonth.jm);
  const weekDates = getJalaliWeekDates(selectedIso);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of data.events) {
      const arr = map.get(ev.date) ?? [];
      arr.push(ev);
      map.set(ev.date, arr);
    }
    return map;
  }, [data.events]);

  function getTasksForIso(iso: string): Task[] {
    return data.tasks.filter((t) => doesTaskOccurOnIso(t, iso));
  }

  const selectedEvents = [...(eventsByDate.get(selectedIso) ?? [])].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );
  const selectedTasks = getTasksForIso(selectedIso);
  const selectedTransactions = data.transactions.filter((tx) => tx.date === selectedIso);
  const selectedJ = isoToJalali(selectedIso);
  const selectedOccasion = getSolarOccasion(selectedJ.jm, selectedJ.jd);

  function goToToday() {
    setViewMonth({ jy: todayJ.jy, jm: todayJ.jm });
    setSelectedIso(todayIso);
  }

  function shiftMonth(delta: number) {
    setViewMonth((prev) => shiftJalaliMonth(prev.jy, prev.jm, delta));
  }

  function handleSelectDate(iso: string) {
    setSelectedIso(iso);
    const j = isoToJalali(iso);
    setViewMonth({ jy: j.jy, jm: j.jm });
  }

  function stepHeader(dir: -1 | 1) {
    if (mode === 'day') {
      handleSelectDate(addDaysIso(selectedIso, dir));
    } else if (mode === 'week') {
      handleSelectDate(addDaysIso(selectedIso, dir * 7));
    } else if (mode === 'year') {
      setViewMonth((prev) => ({ ...prev, jy: prev.jy + dir }));
    } else {
      shiftMonth(dir);
    }
  }

  const headerTitle =
    mode === 'day'
      ? formatJalaliDate(selectedIso, { withWeekday: true, persianDigits: pd })
      : mode === 'week'
        ? `${formatJalaliDate(weekDates[0], { withYear: false, persianDigits: pd })} تا ${formatJalaliDate(weekDates[6], { withYear: true, persianDigits: pd })}`
        : mode === 'year'
          ? `سال ${formatDigits(viewMonth.jy, pd)} شمسی`
          : `${JALALI_MONTH_NAMES[viewMonth.jm - 1]} ${formatDigits(viewMonth.jy, pd)}`;

  const j2gValid = isValidJalaliDate(Number(convJy), Number(convJm), Number(convJd));
  const j2gResult = j2gValid
    ? toGregorian(Number(convJy), Number(convJm), Number(convJd))
    : null;

  const gParts = convG.split('-').map(Number);
  const g2jValid = gParts.length === 3 && isValidGregorianDate(gParts[0], gParts[1], gParts[2]);
  const g2jResult = g2jValid ? toJalali(gParts[0], gParts[1], gParts[2]) : null;

  // Daily hourly slots for Day view
  const dayHours = Array.from({ length: 17 }, (_, i) => i + 6); // 06:00 .. 22:00

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            تقویم شمسی
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {headerTitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="well-inset-3d flex items-center gap-1 rounded-xl p-1"
            role="tablist"
            aria-label="نمای تقویم"
          >
            {(
              [
                { id: 'day', label: 'روز' },
                { id: 'week', label: 'هفته' },
                { id: 'month', label: 'ماه' },
                { id: 'year', label: 'سال' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => setMode(tab.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  mode === tab.id
                    ? 'keycap-active-3d'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowConverter((s) => !s)}
            className="btn-3d-secondary flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-medium"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            تبدیل تاریخ
          </button>

          <button
            type="button"
            onClick={() => onOpenNewEvent(selectedIso)}
            className="btn-3d-primary flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            برنامه جدید
          </button>
        </div>
      </div>

      {/* Inline Date Converter Drawer */}
      {showConverter && (
        <section className="surface-3d grid grid-cols-1 gap-4 rounded-3xl p-5 md:grid-cols-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              تبدیل شمسی به میلادی
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <input
                type="number"
                value={convJy}
                onChange={(e) => setConvJy(e.target.value)}
                aria-label="سال شمسی"
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <select
                value={convJm}
                onChange={(e) => setConvJm(e.target.value)}
                aria-label="ماه شمسی"
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {JALALI_MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={31}
                value={convJd}
                onChange={(e) => setConvJd(e.target.value)}
                aria-label="روز شمسی"
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              {j2gResult ? (
                <>
                  <span dir="ltr" className="inline-block font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                    {formatGregorianFull(jalaliToIso(Number(convJy), Number(convJm), Number(convJd)))}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectDate(jalaliToIso(Number(convJy), Number(convJm), Number(convJd)))}
                    className="text-xs font-medium text-slate-600 hover:underline dark:text-slate-300"
                  >
                    مشاهده در تقویم
                  </button>
                </>
              ) : (
                <span className="text-xs text-red-600 dark:text-red-400">تاریخ شمسی نامعتبر است.</span>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 md:border-r md:border-t-0 md:pr-4 md:pt-0 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              تبدیل میلادی به شمسی
            </h2>
            <div className="mt-3">
              <input
                type="date"
                value={convG}
                onChange={(e) => setConvG(e.target.value)}
                aria-label="تاریخ میلادی"
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              {g2jResult ? (
                <>
                  <span className="font-semibold text-teal-700 dark:text-teal-400">
                    {formatJalaliDate(convG, { withWeekday: true, persianDigits: pd })}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectDate(convG)}
                    className="text-xs font-medium text-slate-600 hover:underline dark:text-slate-300"
                  >
                    مشاهده در تقویم
                  </button>
                </>
              ) : (
                <span className="text-xs text-red-600 dark:text-red-400">تاریخ میلادی نامعتبر است.</span>
              )}
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Calendar Main Surface */}
        <section className={`surface-3d overflow-hidden rounded-3xl ${mode === 'year' ? 'xl:col-span-12' : 'xl:col-span-8'}`}>
          {/* Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepHeader(-1)}
                aria-label="بازه قبل"
                className="btn-3d-secondary flex h-9 w-9 items-center justify-center rounded-xl"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => stepHeader(1)}
                aria-label="بازه بعد"
                className="btn-3d-secondary flex h-9 w-9 items-center justify-center rounded-xl"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <h2 className="mr-2 text-base font-bold text-slate-900 dark:text-slate-100">
                {headerTitle}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goToToday}
                className="btn-3d-secondary whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400"
              >
                امروز
              </button>
            </div>
          </div>

          {/* DAY VIEW (Hourly Timeline) */}
          {mode === 'day' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {/* Unscheduled/All-day items */}
              {(() => {
                const untimedTasks = selectedTasks.filter((t) => !t.dueTime);
                const allDayEvents = selectedEvents.filter((e) => e.allDay);
                if (untimedTasks.length === 0 && allDayEvents.length === 0) return null;
                return (
                  <div className="bg-slate-50/70 px-5 py-3 dark:bg-slate-800/35">
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      تمام‌روز و بدون ساعت مشخص
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {allDayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onEditEvent(ev)}
                          className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                        >
                          {ev.title}
                        </button>
                      ))}
                      {untimedTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onEditTask(t)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <PriorityFlag priority={t.priority} />
                          <span className={t.status === 'done' ? 'line-through text-slate-400' : ''}>
                            {t.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {dayHours.map((h) => {
                const hh = `${h < 10 ? '0' : ''}${h}`;
                const hPrefix = `${hh}:`;
                const slotTime = `${hh}:00`;
                const hourEvents = selectedEvents.filter(
                  (e) => !e.allDay && e.startTime.startsWith(hPrefix)
                );
                const hourTasks = selectedTasks.filter(
                  (t) =>
                    (t.dueTime && t.dueTime.startsWith(hPrefix)) ||
                    (t.recurrenceRule?.times?.some((tm) => tm.startsWith(hPrefix)) ?? false)
                );
                const isEmpty = hourEvents.length === 0 && hourTasks.length === 0;
                return (
                  <div key={h} className="group flex min-h-[54px] items-stretch transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/25">
                    <div className="w-16 shrink-0 border-l border-slate-100 px-2 py-3 text-center text-xs font-semibold tabular-nums text-slate-400 dark:border-slate-800">
                      {formatDigits(slotTime, pd)}
                    </div>
                    <div className="flex flex-1 flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <div className="flex flex-1 flex-wrap items-center gap-2">
                        {hourEvents.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => onEditEvent(ev)}
                            className="flex items-center gap-2 rounded-xl bg-teal-700/12 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-700/20 dark:bg-teal-400/20 dark:text-teal-200"
                          >
                            <span dir="ltr" className="tabular-nums opacity-75">
                              {formatDigits(ev.startTime, pd)}
                            </span>
                            <span>{ev.title}</span>
                          </button>
                        ))}
                        {hourTasks.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => onEditTask(t)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          >
                            <PriorityFlag priority={t.priority} />
                            <span className={t.status === 'done' ? 'line-through text-slate-400' : ''}>
                              {t.title}
                            </span>
                            {isRecurringTask(t) && (
                              <Repeat className="h-3 w-3 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                            )}
                          </button>
                        ))}
                        {isEmpty && (
                          <button
                            type="button"
                            onClick={() => onOpenNewTask(selectedIso, slotTime)}
                            aria-label={`افزودن کار برای ساعت ${formatDigits(slotTime, pd)}`}
                            className="flex h-8 flex-1 items-center rounded-lg px-2 text-right text-[11px] text-transparent transition-colors group-hover:text-slate-400 hover:bg-teal-50/70 hover:text-teal-700 dark:hover:bg-teal-950/30 dark:hover:text-teal-300"
                          >
                            + گذاشتن کار برای ساعت {formatDigits(slotTime, pd)}
                          </button>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={() => onOpenNewTask(selectedIso, slotTime)}
                          aria-label={`کار جدید ساعت ${formatDigits(slotTime, pd)}`}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          + کار
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenNewEvent(selectedIso, slotTime)}
                          aria-label={`برنامه جدید ساعت ${formatDigits(slotTime, pd)}`}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-teal-700 hover:border-teal-500 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-400"
                        >
                          + برنامه
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* MONTH VIEW */}
          {mode === 'month' && (
            <>
              <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70 text-center text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
                {PERSIAN_WEEKDAYS.map((day, idx) => (
                  <div
                    key={day}
                    className={`py-2.5 ${idx === 6 ? 'text-red-600 dark:text-red-400' : ''}`}
                  >
                    <span className="hidden sm:inline">{day}</span>
                    <span className="sm:hidden">{day[0]}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-x-reverse divide-y divide-slate-100 dark:divide-slate-800">
                {cells.map((cell) => {
                  const isToday = cell.iso === todayIso;
                  const isSelected = cell.iso === selectedIso;
                  const isHoliday = cell.weekdayIndex === 6 || cell.holiday?.official;
                  const dayEvents = eventsByDate.get(cell.iso) ?? [];
                  const dayTasks = getTasksForIso(cell.iso);
                  const totalItems = dayEvents.length + dayTasks.length;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => handleSelectDate(cell.iso)}
                      aria-label={`${formatJalaliDate(cell.iso, { withWeekday: true, persianDigits: pd })}${cell.holiday ? ` - ${cell.holiday.title}` : ''}`}
                      className={`flex min-h-[72px] flex-col justify-between p-1.5 text-right transition-colors sm:min-h-[96px] sm:p-2 ${
                        isSelected
                          ? 'bg-teal-50/90 ring-1 ring-inset ring-teal-600 dark:bg-teal-950/40 dark:ring-teal-400'
                          : cell.inCurrentMonth
                            ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            : 'bg-slate-50/50 text-slate-400 hover:bg-slate-100/60 dark:bg-slate-950/40 dark:text-slate-600 dark:hover:bg-slate-800/20'
                      }`}
                    >
                      <div className="flex w-full items-start justify-between gap-1">
                        <span
                          className={`flex h-6 min-w-[24px] items-center justify-center rounded-lg px-1.5 text-xs font-bold tabular-nums sm:text-sm ${
                            isToday
                              ? 'keycap-active-3d'
                              : !cell.inCurrentMonth
                                ? 'text-slate-400 dark:text-slate-600'
                                : isHoliday
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {formatDigits(cell.jalali.jd, pd)}
                        </span>
                        <span className="hidden text-[10px] tabular-nums text-slate-400 sm:inline dark:text-slate-500">
                          {formatGregorianShort(cell.iso)}
                        </span>
                      </div>

                      <div className="mt-1 space-y-0.5 overflow-hidden">
                        {cell.holiday && (
                          <div className="hidden truncate text-[10px] font-medium text-red-600 sm:block dark:text-red-400">
                            {cell.holiday.title}
                          </div>
                        )}
                        {dayEvents.slice(0, 1).map((ev) => (
                          <div
                            key={ev.id}
                            className="hidden truncate rounded bg-teal-700/10 px-1 py-0.5 text-[10px] font-medium text-teal-800 sm:block dark:bg-teal-400/15 dark:text-teal-300"
                          >
                            {ev.title}
                          </div>
                        ))}
                        {totalItems > 0 && (
                          <div className="flex items-center justify-end gap-1 text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                            {dayTasks.length > 0 && <PriorityFlag priority={dayTasks[0].priority} />}
                            <span>{formatDigits(totalItems, pd)} مورد</span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* WEEK VIEW */}
          {mode === 'week' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {weekDates.map((iso, idx) => {
                const evs = eventsByDate.get(iso) ?? [];
                const tks = getTasksForIso(iso);
                const j = isoToJalali(iso);
                const occ = getSolarOccasion(j.jm, j.jd);
                const isSelected = iso === selectedIso;
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedIso(iso)}
                    className={`flex w-full items-start justify-between gap-4 px-5 py-4 text-right transition-colors ${
                      isSelected
                        ? 'bg-teal-50/70 dark:bg-teal-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="w-28 shrink-0">
                      <div
                        className={`text-sm font-bold ${
                          idx === 6 || occ?.official
                            ? 'text-red-600 dark:text-red-400'
                            : isToday
                              ? 'text-teal-700 dark:text-teal-400'
                              : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {PERSIAN_WEEKDAYS[idx]} {isToday ? '(امروز)' : ''}
                      </div>
                      <div className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatJalaliDate(iso, { withYear: false, persianDigits: pd })} ·{' '}
                        <span dir="ltr" className="inline-block">
                          {formatGregorianShort(iso)}
                        </span>
                      </div>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1 text-xs">
                      {occ && (
                        <div className="font-medium text-red-600 dark:text-red-400">{occ.title}</div>
                      )}
                      {evs.map((e) => (
                        <div key={e.id} className="truncate font-medium text-teal-800 dark:text-teal-300">
                          <span dir="ltr" className="inline-block tabular-nums">
                            {formatDigits(e.startTime, pd)}
                          </span>{' '}
                          · {e.title}
                        </div>
                      ))}
                      {tks.map((t) => (
                        <div
                          key={t.id}
                          className={`flex items-center gap-1.5 truncate ${
                            t.status === 'done'
                              ? 'text-slate-400 line-through'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <PriorityFlag priority={t.priority} />
                          <span className="truncate">{t.title}</span>
                          {isRecurringTask(t) && (
                            <Repeat className="h-3 w-3 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                          )}
                        </div>
                      ))}
                      {!occ && evs.length === 0 && tks.length === 0 && (
                        <div className="text-slate-400 dark:text-slate-500">آزاد</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* YEAR VIEW (12 Jalali Months Overview) */}
          {mode === 'year' && (
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:p-5">
              {JALALI_MONTH_NAMES.map((mName, mIdx) => {
                const jm = mIdx + 1;
                const monthCells = buildJalaliMonthGrid(viewMonth.jy, jm);
                const isCurrentMonth = viewMonth.jy === todayJ.jy && jm === todayJ.jm;
                return (
                  <div
                    key={mName}
                    className={`rounded-2xl border p-3 ${
                      isCurrentMonth
                        ? 'border-teal-500/50 bg-teal-50/40 dark:border-teal-400/40 dark:bg-teal-950/20'
                        : 'border-slate-200/70 bg-white/60 dark:border-slate-700/60 dark:bg-slate-900/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setViewMonth({ jy: viewMonth.jy, jm });
                        setMode('month');
                      }}
                      className="mb-2 flex w-full items-center justify-between text-xs font-extrabold text-slate-900 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-400"
                    >
                      <span>{mName}</span>
                      <span className="font-normal text-slate-400">
                        {formatDigits(jalaliMonthLength(viewMonth.jy, jm), pd)} روز
                      </span>
                    </button>
                    <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-medium text-slate-400">
                      {PERSIAN_WEEKDAYS_SHORT.map((d, idx) => (
                        <span key={d} className={idx === 6 ? 'text-red-500 dark:text-red-400' : ''}>
                          {d}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-0.5 text-center">
                      {monthCells.map((cell) => {
                        if (!cell.inCurrentMonth) {
                          return <span key={cell.iso} className="h-6" />;
                        }
                        const isTodayCell = cell.iso === todayIso;
                        const isSelectedCell = cell.iso === selectedIso;
                        const hasActivity =
                          (eventsByDate.get(cell.iso)?.length ?? 0) > 0 ||
                          data.tasks.some((t) => doesTaskOccurOnIso(t, cell.iso));
                        const isHol = cell.weekdayIndex === 6 || cell.holiday?.official;
                        return (
                          <button
                            key={cell.iso}
                            type="button"
                            onClick={() => {
                              handleSelectDate(cell.iso);
                              setMode('day');
                            }}
                            title={cell.holiday?.title}
                            className={`relative flex h-6 items-center justify-center rounded-md text-[11px] tabular-nums transition-colors ${
                              isTodayCell
                                ? 'keycap-active-3d font-bold'
                                : isSelectedCell
                                  ? 'bg-teal-100 font-bold text-teal-900 dark:bg-teal-900/60 dark:text-teal-200'
                                  : isHol
                                    ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30'
                                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                          >
                            {formatDigits(cell.jalali.jd, pd)}
                            {hasActivity && !isTodayCell && (
                              <span
                                aria-hidden="true"
                                className="absolute bottom-0.5 h-1 w-1 rounded-full bg-teal-600 dark:bg-teal-400"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Selected Day Agenda Detail Panel */}
        {mode !== 'year' && (
          <aside className="surface-3d flex flex-col rounded-3xl xl:col-span-4">
            <div className="border-b border-slate-100 p-5 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                جزئیات روز انتخاب‌شده ·{' '}
                <span dir="ltr" className="inline-block">
                  {formatGregorianFull(selectedIso)}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-slate-50">
                {formatJalaliDate(selectedIso, { withWeekday: true, persianDigits: pd })}
              </h2>
              {selectedOccasion && (
                <p
                  className={`mt-1.5 text-xs font-medium ${
                    selectedOccasion.official
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {selectedOccasion.title}
                  {selectedOccasion.official ? ' (تعطیل رسمی)' : ' (مناسبت فرهنگی)'}
                </p>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onOpenNewEvent(selectedIso)}
                  className="btn-3d-primary flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-xl px-3 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  برنامه
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewTask(selectedIso)}
                  className="btn-3d-secondary flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-xl px-3 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  کار در این روز
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 p-5">
              <div>
                <h3 className="mb-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                  برنامه‌ها ({formatDigits(selectedEvents.length, pd)})
                </h3>
                {selectedEvents.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500">برنامه‌ای نداری.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedEvents.map((ev) => (
                      <li key={ev.id} className="flex items-start justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {ev.title}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {ev.allDay ? (
                                'تمام‌روز'
                              ) : (
                                <span dir="ltr" className="inline-block">
                                  {formatDigits(ev.startTime, pd)}–{formatDigits(ev.endTime, pd)}
                                </span>
                              )}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{EVENT_CATEGORY_LABELS[ev.category]}</span>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onEditEvent(ev)}
                            aria-label={`ویرایش برنامه ${ev.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEvent(ev)}
                            aria-label={`حذف برنامه ${ev.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="mb-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                  کارهای این روز ({formatDigits(selectedTasks.length, pd)})
                </h3>
                {selectedTasks.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500">کاری برای این روز نداری.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedTasks.map((task) => {
                      const done = task.status === 'done';
                      return (
                        <li key={task.id} className="flex items-center justify-between gap-2 py-2.5">
                          <button
                            type="button"
                            onClick={() => onToggleTaskDone(task.id)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-right"
                          >
                            <span
                              className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                                done
                                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {done && <Check className="h-3 w-3" aria-hidden="true" />}
                            </span>
                            <PriorityFlag priority={task.priority} />
                            <div className="min-w-0 flex-1">
                              <div
                                className={`truncate text-sm ${
                                  done
                                    ? 'text-slate-400 line-through dark:text-slate-500'
                                    : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {task.title}
                              </div>
                              {isRecurringTask(task) && (
                                <div className="flex items-center gap-1 text-[10px] text-teal-700 dark:text-teal-400">
                                  <Repeat className="h-2.5 w-2.5" aria-hidden="true" />
                                  {formatRecurrenceSummary(task, pd)}
                                </div>
                              )}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            aria-label={`ویرایش کار ${task.title}`}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {selectedTransactions.length > 0 && (
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <h3 className="mb-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    خرج و دخل این روز
                  </h3>
                  <ul className="space-y-2 text-xs">
                    {selectedTransactions.map((tx) => (
                      <li key={tx.id} className="flex items-center justify-between gap-2">
                        <span className="truncate text-slate-700 dark:text-slate-300">{tx.title}</span>
                        <span
                          dir="ltr"
                          className={`inline-block shrink-0 font-semibold tabular-nums ${
                            tx.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '−'}
                          {formatNumber(tx.amount, pd)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
