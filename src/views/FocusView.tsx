import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { AppData, FocusSession } from '../types/app';
import { generateId } from '../utils/analytics';
import { formatDigits, formatJalaliDate, pad2 } from '../utils/jalali';
import { playSound } from '../utils/sound';

interface FocusViewProps {
  data: AppData;
  todayIso: string;
  onLogSession: (session: FocusSession) => void;
  onToggleSound: () => void;
}

type TimerMode = 'focus' | 'short_break' | 'long_break';

const MODE_LABELS: Record<TimerMode, string> = {
  focus: 'تمرکز',
  short_break: 'استراحت کوتاه',
  long_break: 'استراحت بلند',
};

const BASE_DOC_TITLE = 'روزنگار — برنامه‌ریز روزمره و تقویم شمسی';

export function FocusView({
  data,
  todayIso,
  onLogSession,
  onToggleSound,
}: FocusViewProps) {
  const pd = data.settings.persianDigits;
  const durations = useMemo<Record<TimerMode, number>>(
    () => ({
      focus: data.settings.focusMinutes,
      short_break: data.settings.shortBreakMinutes,
      long_break: data.settings.longBreakMinutes,
    }),
    [data.settings.focusMinutes, data.settings.shortBreakMinutes, data.settings.longBreakMinutes]
  );

  const [mode, setMode] = useState<TimerMode>('focus');
  const [secondsLeft, setSecondsLeft] = useState(durations.focus * 60);
  const [running, setRunning] = useState(false);
  const [linkedTaskId, setLinkedTaskId] = useState<string>(
    data.tasks.find((t) => t.status !== 'done')?.id ?? ''
  );

  const onLogSessionRef = useRef(onLogSession);
  onLogSessionRef.current = onLogSession;
  const soundEnabledRef = useRef(data.settings.soundEnabled);
  soundEnabledRef.current = data.settings.soundEnabled;
  const tasksRef = useRef(data.tasks);
  tasksRef.current = data.tasks;
  const linkedTaskIdRef = useRef(linkedTaskId);
  linkedTaskIdRef.current = linkedTaskId;
  const endAtRef = useRef<number | null>(null);
  const modeDurationRef = useRef(durations[mode]);
  modeDurationRef.current = durations[mode];

  useEffect(() => {
    endAtRef.current = null;
    setRunning(false);
    setSecondsLeft(durations[mode] * 60);
  }, [mode, durations]);

  useEffect(() => {
    if (!running) {
      endAtRef.current = null;
      document.title = BASE_DOC_TITLE;
      return;
    }

    if (endAtRef.current === null) {
      endAtRef.current = Date.now() + secondsLeft * 1000;
    }

    const tick = () => {
      if (endAtRef.current === null) return;
      const remaining = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      document.title = `${formatDigits(`${pad2(m)}:${pad2(s)}`, pd)} · روزنگار`;

      if (remaining <= 0) {
        endAtRef.current = null;
        setRunning(false);
        document.title = BASE_DOC_TITLE;
        playSound('chime', soundEnabledRef.current);
        const task = tasksRef.current.find((t) => t.id === linkedTaskIdRef.current);
        onLogSessionRef.current({
          id: generateId('fs'),
          date: todayIso,
          durationMinutes: modeDurationRef.current,
          mode,
          taskId: task?.id,
          taskTitle: task?.title,
          completedAt: new Date().toISOString(),
        });
        setSecondsLeft(modeDurationRef.current * 60);
      }
    };

    tick();
    const timer = window.setInterval(tick, 500);
    return () => {
      window.clearInterval(timer);
      document.title = BASE_DOC_TITLE;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, mode, todayIso, pd]);

  const totalSeconds = durations[mode] * 60;
  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;
  const radius = 106;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const timeText = formatDigits(`${pad2(mins)}:${pad2(secs)}`, pd);

  const openTasks = data.tasks.filter((t) => t.status !== 'done');
  const todayFocusSessions = data.focusSessions.filter(
    (s) => s.date === todayIso && s.mode === 'focus'
  );
  const todayMinutes = todayFocusSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  function logQuickCompleted() {
    const task = data.tasks.find((t) => t.id === linkedTaskId);
    onLogSession({
      id: generateId('fs'),
      date: todayIso,
      durationMinutes: durations.focus,
      mode: 'focus',
      taskId: task?.id,
      taskTitle: task?.title,
      completedAt: new Date().toISOString(),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            تایمر تمرکز
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            امروز {formatDigits(todayMinutes, pd)} دقیقه تمرکز کردی ({formatDigits(todayFocusSessions.length, pd)} بار)
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          className="btn-3d-secondary flex min-h-[40px] items-center gap-1.5 self-start whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold"
        >
          {data.settings.soundEnabled ? (
            <Volume2 className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          ) : (
            <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
          )}
          {data.settings.soundEnabled ? 'زنگ پایان فعال' : 'زنگ پایان خاموش'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="surface-3d flex flex-col items-center rounded-3xl p-6 sm:p-8 lg:col-span-7">
          <div
            className="well-inset-3d flex items-center gap-1 rounded-xl p-1"
            role="tablist"
            aria-label="حالت تایمر"
          >
            {(Object.keys(MODE_LABELS) as TimerMode[]).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  mode === m
                    ? 'keycap-active-3d'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {MODE_LABELS[m]}
              </button>
            ))}
          </div>

          <div className="well-inset-3d relative my-8 flex h-[276px] w-[276px] items-center justify-center rounded-full p-2">
            <svg className="h-full w-full -rotate-90 drop-shadow-[0_6px_12px_rgba(15,118,110,0.18)]" viewBox="0 0 240 240" aria-hidden="true">
              <defs>
                <linearGradient id="focus-dial-grad-teal" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#5eead4" />
                  <stop offset="50%" stopColor="#14b8a6" />
                  <stop offset="100%" stopColor="#0f766e" />
                </linearGradient>
                <linearGradient id="focus-dial-grad-sky" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#7dd3fc" />
                  <stop offset="55%" stopColor="#0ea5e9" />
                  <stop offset="100%" stopColor="#0369a1" />
                </linearGradient>
              </defs>
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                strokeWidth="12"
                className="stroke-slate-200/80 dark:stroke-slate-800/90"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                stroke={mode === 'focus' ? 'url(#focus-dial-grad-teal)' : 'url(#focus-dial-grad-sky)'}
                className="transition-all duration-500"
              />
            </svg>
            <div className="surface-3d pointer-events-none absolute flex h-[196px] w-[196px] flex-col items-center justify-center rounded-full">
              <div className="text-5xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
                {timeText}
              </div>
              <div className="mt-2 text-xs font-semibold text-teal-700 dark:text-teal-300">
                {MODE_LABELS[mode]}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="btn-3d-primary flex min-h-[46px] min-w-[146px] items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold"
            >
              {running ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  توقف
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  شروع
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(durations[mode] * 60);
              }}
              aria-label="شروع از اول"
              className="btn-3d-secondary flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-6 w-full max-w-md border-t border-slate-100 pt-5 dark:border-slate-800">
            <label
              htmlFor="focus-task-select"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              این تمرکز برای کدوم کاره؟
            </label>
            <select
              id="focus-task-select"
              value={linkedTaskId}
              onChange={(e) => setLinkedTaskId(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">هیچ‌کدوم (آزاد)</option>
              {openTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={logQuickCompleted}
              className="mt-3 w-full rounded-lg py-2 text-xs font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/30"
            >
              یه بار تمرکز دستی اضافه کن ({formatDigits(durations.focus, pd)} دقیقه)
            </button>
          </div>
        </section>

        <section className="surface-3d rounded-3xl p-5 lg:col-span-5">
          <h2 className="border-b border-slate-200/70 pb-3 text-base font-bold text-slate-900 dark:border-slate-700/70 dark:text-slate-100">
            سابقه تمرکزها
          </h2>
          {data.focusSessions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              هنوز تمرکزی ثبت نشده.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {[...data.focusSessions]
                .slice(-10)
                .reverse()
                .map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {s.taskTitle || MODE_LABELS[s.mode]}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatJalaliDate(s.date, { withYear: false, persianDigits: pd })} ·{' '}
                        {MODE_LABELS[s.mode]}
                      </div>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                      {formatDigits(s.durationMinutes, pd)} دقیقه
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
