import { useEffect, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  JALALI_MONTH_NAMES,
  PERSIAN_WEEKDAYS_SHORT,
  buildJalaliMonthGrid,
  formatDigits,
  formatJalaliDate,
  getTodayIso,
  isoToJalali,
  shiftJalaliMonth,
} from '../utils/jalali';

interface JalaliDateInputProps {
  label?: string;
  value: string; // Gregorian ISO YYYY-MM-DD or ''
  onChange: (iso: string) => void;
  persianDigits?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  id?: string;
}

export function JalaliDateInput({
  label,
  value,
  onChange,
  persianDigits = true,
  allowClear = true,
  placeholder = 'انتخاب تاریخ شمسی',
  id,
}: JalaliDateInputProps) {
  const todayIso = getTodayIso();
  const initialJ = isoToJalali(value || todayIso);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<{ jy: number; jm: number }>({
    jy: initialJ.jy,
    jm: initialJ.jm,
  });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const j = isoToJalali(value || todayIso);
    setView({ jy: j.jy, jm: j.jm });
  }, [open, value, todayIso]);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const cells = buildJalaliMonthGrid(view.jy, view.jm);

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
        >
          {label}
        </label>
      )}
      <div className="flex items-center gap-1.5">
        <button
          id={id}
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 transition-colors hover:border-teal-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-teal-400"
        >
          <span className={value ? '' : 'text-slate-400 dark:text-slate-500'}>
            {value ? formatJalaliDate(value, { persianDigits }) : placeholder}
          </span>
          <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </button>
        {allowClear && value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="پاک کردن تاریخ"
            className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="انتخابگر تاریخ شمسی"
          className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setView((v) => shiftJalaliMonth(v.jy, v.jm, -1))}
              aria-label="ماه قبل"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {JALALI_MONTH_NAMES[view.jm - 1]} {formatDigits(view.jy, persianDigits)}
            </div>
            <button
              type="button"
              onClick={() => setView((v) => shiftJalaliMonth(v.jy, v.jm, 1))}
              aria-label="ماه بعد"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {PERSIAN_WEEKDAYS_SHORT.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const selected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              const isHoliday = cell.weekdayIndex === 6 || cell.holiday?.official;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                  className={`flex h-8 items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-colors ${
                    selected
                      ? 'bg-teal-700 text-white dark:bg-teal-400 dark:text-slate-950'
                      : isToday
                        ? 'border border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-300'
                        : !cell.inCurrentMonth
                          ? 'text-slate-300 hover:bg-slate-100 dark:text-slate-600 dark:hover:bg-slate-800'
                          : isHoliday
                            ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {formatDigits(cell.jalali.jd, persianDigits)}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              انتخاب امروز
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
