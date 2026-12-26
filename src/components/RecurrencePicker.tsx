import { useState } from 'react';
import { Clock, Plus, Repeat, X } from 'lucide-react';
import type { RecurrenceRule, RecurrenceType } from '../types/app';
import {
  JALALI_MONTH_NAMES,
  PERSIAN_WEEKDAYS_SHORT,
  formatDigits,
  getIranianWeekdayIndex,
  isoToJalali,
} from '../utils/jalali';
import { formatRecurrenceSummary } from '../utils/recurrence';

interface RecurrencePickerProps {
  value: RecurrenceRule;
  onChange: (rule: RecurrenceRule) => void;
  anchorDateIso: string;
  persianDigits: boolean;
}

const PRESETS: { id: RecurrenceType; label: string }[] = [
  { id: 'none', label: 'بدون تکرار' },
  { id: 'hourly', label: 'هر چند ساعت' },
  { id: 'daily', label: 'روزانه' },
  { id: 'weekly', label: 'هفتگی' },
  { id: 'monthly', label: 'ماهانه' },
  { id: 'yearly', label: 'سالانه' },
];

const INTERVAL_UNITS: Record<Exclude<RecurrenceType, 'none'>, string> = {
  hourly: 'ساعت',
  daily: 'روز',
  weekly: 'هفته',
  monthly: 'ماه',
  yearly: 'سال',
};

export function RecurrencePicker({
  value,
  onChange,
  anchorDateIso,
  persianDigits,
}: RecurrencePickerProps) {
  const [newTime, setNewTime] = useState('09:00');
  const [monthDayInput, setMonthDayInput] = useState('');

  const anchorJ = isoToJalali(anchorDateIso || '2026-12-23');
  const anchorWd = getIranianWeekdayIndex(anchorDateIso || '2026-12-23');

  function selectType(type: RecurrenceType) {
    if (type === 'none') {
      onChange({ type: 'none', interval: 1 });
      return;
    }
    if (type === 'hourly') {
      onChange({ type: 'hourly', interval: 2, times: value.times });
      return;
    }
    if (type === 'daily') {
      onChange({ type: 'daily', interval: 1, times: value.times });
      return;
    }
    if (type === 'weekly') {
      onChange({
        type: 'weekly',
        interval: 1,
        weekdays: value.weekdays && value.weekdays.length > 0 ? value.weekdays : [anchorWd],
        times: value.times,
      });
      return;
    }
    if (type === 'monthly') {
      onChange({
        type: 'monthly',
        interval: 1,
        monthDays: value.monthDays && value.monthDays.length > 0 ? value.monthDays : [anchorJ.jd],
        times: value.times,
      });
      return;
    }
    onChange({
      type: 'yearly',
      interval: 1,
      yearMonths: value.yearMonths && value.yearMonths.length > 0 ? value.yearMonths : [anchorJ.jm],
      monthDays: value.monthDays && value.monthDays.length > 0 ? value.monthDays : [anchorJ.jd],
      times: value.times,
    });
  }

  function toggleWeekday(wd: number) {
    const current = value.weekdays ?? [];
    const exists = current.includes(wd);
    const next = exists ? current.filter((d) => d !== wd) : [...current, wd].sort((a, b) => a - b);
    onChange({ ...value, weekdays: next.length > 0 ? next : [wd] });
  }

  function toggleMonthDay(day: number) {
    const current = value.monthDays ?? [];
    const exists = current.includes(day);
    const next = exists ? current.filter((d) => d !== day) : [...current, day].sort((a, b) => a - b);
    onChange({ ...value, monthDays: next.length > 0 ? next : [day] });
  }

  function addCustomMonthDay() {
    const d = Math.max(1, Math.min(31, Number(monthDayInput)));
    if (!Number.isFinite(d) || !monthDayInput) return;
    const current = value.monthDays ?? [];
    if (!current.includes(d)) {
      onChange({ ...value, monthDays: [...current, d].sort((a, b) => a - b) });
    }
    setMonthDayInput('');
  }

  function toggleYearMonth(jm: number) {
    const current = value.yearMonths ?? [];
    const exists = current.includes(jm);
    const next = exists ? current.filter((m) => m !== jm) : [...current, jm].sort((a, b) => a - b);
    onChange({ ...value, yearMonths: next.length > 0 ? next : [jm] });
  }

  function addTime() {
    if (!/^\d{2}:\d{2}$/.test(newTime)) return;
    const current = value.times ?? [];
    if (!current.includes(newTime)) {
      onChange({ ...value, times: [...current, newTime].sort() });
    }
  }

  function removeTime(t: string) {
    const next = (value.times ?? []).filter((x) => x !== t);
    onChange({ ...value, times: next.length > 0 ? next : undefined });
  }

  const summary = formatRecurrenceSummary(
    { recurrence: value.type, recurrenceRule: value },
    persianDigits
  );

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700/70 dark:bg-slate-800/40">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <Repeat className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          تکرار کار
        </span>
        {summary && (
          <span className="truncate text-[11px] font-medium text-teal-700 dark:text-teal-400">
            {summary}
          </span>
        )}
      </div>

      {/* Simple 1-tap preset row */}
      <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap" role="radiogroup" aria-label="چند وقت یه بار؟">
        {PRESETS.map((p) => {
          const active = value.type === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => selectType(p.id)}
              className={`min-h-[34px] whitespace-nowrap rounded-lg px-2 text-xs font-medium transition-all sm:px-2.5 ${
                active
                  ? 'keycap-active-3d'
                  : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Progressive details only when recurrence is enabled */}
      {value.type !== 'none' && (
        <div className="space-y-3 border-t border-slate-200/70 pt-3 dark:border-slate-700/60">
          {/* Interval */}
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <span>هر</span>
            <input
              type="number"
              min={1}
              max={value.type === 'hourly' ? 24 : 365}
              value={value.interval}
              onChange={(e) =>
                onChange({
                  ...value,
                  interval: Math.max(1, Number(e.target.value) || 1),
                })
              }
              aria-label="فاصله تکرار"
              className="h-8 w-16 rounded-lg border border-slate-200 bg-white px-2 text-center text-xs font-bold tabular-nums dark:border-slate-700 dark:bg-slate-900"
            />
            <span>{INTERVAL_UNITS[value.type]} یه بار</span>
          </div>

          {/* Weekly specific Iranian weekdays */}
          {value.type === 'weekly' && (
            <div>
              <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                کدوم روزای هفته؟
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {PERSIAN_WEEKDAYS_SHORT.map((label, idx) => {
                  const active = (value.weekdays ?? []).includes(idx);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleWeekday(idx)}
                      className={`h-8 rounded-lg text-xs font-bold transition-all ${
                        active
                          ? 'keycap-active-3d'
                          : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Monthly specific days */}
          {value.type === 'monthly' && (
            <div>
              <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                چندم ماه؟
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[1, 5, 10, 15, 20, 25, 30].map((d) => {
                  const active = (value.monthDays ?? []).includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleMonthDay(d)}
                      className={`h-7 min-w-[32px] rounded-md px-1.5 text-xs font-semibold tabular-nums transition-all ${
                        active
                          ? 'keycap-active-3d'
                          : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {formatDigits(d, persianDigits)}
                    </button>
                  );
                })}
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={monthDayInput}
                    onChange={(e) => setMonthDayInput(e.target.value)}
                    placeholder="روز..."
                    aria-label="افزودن روز دلخواه ماه"
                    className="h-7 w-14 rounded-md border border-slate-200 bg-white px-1.5 text-center text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={addCustomMonthDay}
                    aria-label="تأیید روز ماه"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {(value.monthDays ?? []).some((d) => ![1, 5, 10, 15, 20, 25, 30].includes(d)) && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {(value.monthDays ?? []).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleMonthDay(d)}
                      className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
                    >
                      روز {formatDigits(d, persianDigits)}
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Yearly specific months + day */}
          {value.type === 'yearly' && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                کدوم ماها؟
              </div>
              <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
                {JALALI_MONTH_NAMES.map((mName, idx) => {
                  const jm = idx + 1;
                  const active = (value.yearMonths ?? []).includes(jm);
                  return (
                    <button
                      key={mName}
                      type="button"
                      onClick={() => toggleYearMonth(jm)}
                      className={`h-7 rounded-md px-1 text-[11px] font-medium transition-all ${
                        active
                          ? 'keycap-active-3d'
                          : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {mName}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>در روز:</span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={(value.monthDays && value.monthDays[0]) ?? anchorJ.jd}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      monthDays: [Math.max(1, Math.min(31, Number(e.target.value) || 1))],
                    })
                  }
                  aria-label="روز سال"
                  className="h-7 w-16 rounded-md border border-slate-200 bg-white px-2 text-center text-xs font-bold tabular-nums dark:border-slate-700 dark:bg-slate-900"
                />
                <span>ماه</span>
              </div>
            </div>
          )}

          {/* Specific schedule times (optional) */}
          {value.type !== 'hourly' && (
            <div>
              <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <Clock className="h-3 w-3" aria-hidden="true" />
                چه ساعتی؟ (اگه خواستی)
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  aria-label="افزودن ساعت مشخص"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={addTime}
                  className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  افزودن ساعت
                </button>
                {(value.times ?? []).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => removeTime(t)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-teal-50 px-2 text-xs font-semibold tabular-nums text-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
                  >
                    {formatDigits(t, persianDigits)}
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
