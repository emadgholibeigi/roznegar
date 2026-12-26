import { useRef, useState } from 'react';
import { Download, Moon, Plus, RotateCcw, Sun, Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import type {
  AppData,
  AppSettings,
  CustomCategory,
  ToggleableFeatureKey,
} from '../types/app';
import {
  CATEGORY_COLORS,
  csvEscape,
  generateId,
  validateBackupPayload,
} from '../utils/analytics';
import { formatDigits, formatJalaliNumeric } from '../utils/jalali';
import { playSound } from '../utils/sound';

interface SettingsViewProps {
  data: AppData;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportData: (nextData: AppData) => void;
  onRequestReset: () => void;
  onRequestLoadSeed: () => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const FEATURE_TOGGLE_ITEMS: { key: ToggleableFeatureKey; label: string; desc: string }[] = [
  { key: 'calendar', label: 'تقویم شمسی', desc: 'روز، هفته، ماه، سال و تبدیل تاریخ' },
  { key: 'tasks', label: 'کارها', desc: 'لیست، ستون‌ها و بخش‌بندی کارها' },
  { key: 'habits', label: 'عادت‌ها', desc: 'تیک زدن عادت‌های هر روز' },
  { key: 'finance', label: 'خرج و دخل', desc: 'پولایی که اومده و رفته، حد خرج و قبض‌ها' },
  { key: 'goals', label: 'هدف‌ها', desc: 'برنامه بلندمدت و قدم‌های کوچیکش' },
  { key: 'notes', label: 'یادداشت‌ها', desc: 'نوشته‌ها و روزنوشت' },
  { key: 'focus', label: 'تایمر تمرکز', desc: 'زمان‌سنج کار و استراحت' },
  { key: 'wellness', label: 'آب و حالم', desc: 'شمردن لیوان آب و حال روزانه' },
];

const COLOR_OPTIONS: CustomCategory['color'][] = [
  'teal',
  'sky',
  'indigo',
  'amber',
  'rose',
  'emerald',
  'slate',
];

export function SettingsView({
  data,
  onUpdateSettings,
  onImportData,
  onRequestReset,
  onRequestLoadSeed,
}: SettingsViewProps) {
  const { settings } = data;
  const pd = settings.persianDigits;
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatColor, setNewCatColor] = useState<CustomCategory['color']>('teal');

  function toggleFeature(key: ToggleableFeatureKey) {
    const next = {
      ...settings.enabledFeatures,
      [key]: !settings.enabledFeatures[key],
    };
    onUpdateSettings({ enabledFeatures: next });
    playSound('pop', settings.soundEnabled);
  }

  function handleAddCategory() {
    const label = newCatLabel.trim();
    if (!label) return;
    const cat: CustomCategory = { id: generateId('cat'), label, color: newCatColor };
    onUpdateSettings({ customCategories: [...settings.customCategories, cat] });
    setNewCatLabel('');
    playSound('taskAdd', settings.soundEnabled);
  }

  function handleRemoveCategory(id: string) {
    onUpdateSettings({
      customCategories: settings.customCategories.filter((c) => c.id !== id),
    });
    playSound('delete', settings.soundEnabled);
  }

  function exportJson() {
    downloadFile(
      'rooznegar-backup.json',
      JSON.stringify(data, null, 2),
      'application/json;charset=utf-8'
    );
    setMessage({ type: 'ok', text: 'فایل پشتیبان با موفقیت آماده و دانلود شد.' });
  }

  function exportTasksCsv() {
    const header = ['عنوان', 'وضعیت', 'اولویت', 'دسته', 'پروژه', 'تاریخ شمسی'].join(',');
    const rows = data.tasks.map((t) =>
      [
        csvEscape(t.title),
        csvEscape(t.status),
        csvEscape(t.priority),
        csvEscape(t.category),
        csvEscape(t.project),
        csvEscape(t.dueDate ? formatJalaliNumeric(t.dueDate, false) : ''),
      ].join(',')
    );
    downloadFile(
      'rooznegar-tasks.csv',
      `\uFEFF${header}\n${rows.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    setMessage({ type: 'ok', text: 'خروجی اکسل (CSV) کارها دانلود شد.' });
  }

  function exportFinanceCsv() {
    const header = ['عنوان', 'نوع', 'مبلغ (تومان)', 'دسته‌بندی', 'تاریخ شمسی'].join(',');
    const rows = data.transactions.map((tx) =>
      [
        csvEscape(tx.title),
        csvEscape(tx.type === 'income' ? 'درآمد' : 'هزینه'),
        csvEscape(tx.amount),
        csvEscape(tx.category),
        csvEscape(formatJalaliNumeric(tx.date, false)),
      ].join(',')
    );
    downloadFile(
      'rooznegar-finance.csv',
      `\uFEFF${header}\n${rows.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    setMessage({ type: 'ok', text: 'خروجی اکسل (CSV) تراکنش‌ها دانلود شد.' });
  }

  function handleImportFile(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        if (!validateBackupPayload(parsed)) {
          setMessage({ type: 'error', text: 'ساختار فایل پشتیبان معتبر نیست.' });
          return;
        }
        onImportData(parsed);
        setMessage({ type: 'ok', text: 'اطلاعات پشتیبان با موفقیت بازیابی شد.' });
      } catch {
        setMessage({ type: 'error', text: 'خطا در خواندن فایل JSON.' });
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          تنظیمات
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          رنگ برنامه، عددها، صدا و ذخیره کردن اطلاعاتت
        </p>
      </div>

      {message && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            message.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Profile & Preferences */}
      <section className="surface-3d space-y-5 rounded-3xl p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          تنظیمات من
        </h2>

        <div>
          <label
            htmlFor="setting-username"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            اسمت چیه؟
          </label>
          <input
            id="setting-username"
            type="text"
            value={settings.userName}
            onChange={(e) => onUpdateSettings({ userName: e.target.value })}
            className="min-h-[42px] w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              رنگ برنامه
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              روشن یا تیره
            </div>
          </div>
          <div className="well-inset-3d flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                settings.theme === 'light'
                  ? 'keycap-active-3d'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              روشن
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                settings.theme === 'dark'
                  ? 'keycap-active-3d'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              تاریک
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/70 pt-4 dark:border-slate-700/70">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              شکل عددها
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              فارسی ({formatDigits('1405/10/02', true)}) یا انگلیسی (1405/10/02)
            </div>
          </div>
          <div className="well-inset-3d flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => onUpdateSettings({ persianDigits: true })}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                settings.persianDigits
                  ? 'keycap-active-3d'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              فارسی
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ persianDigits: false })}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                !settings.persianDigits
                  ? 'keycap-active-3d'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              انگلیسی
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 dark:border-slate-800">
          <div>
            <label htmlFor="water-goal" className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
              هدف آب (لیوان)
            </label>
            <input
              id="water-goal"
              type="number"
              min={1}
              max={20}
              value={settings.dailyWaterGoal}
              onChange={(e) =>
                onUpdateSettings({ dailyWaterGoal: Math.max(1, Math.min(20, Number(e.target.value) || 8)) })
              }
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="focus-dur" className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
              تمرکز (دقیقه)
            </label>
            <input
              id="focus-dur"
              type="number"
              min={5}
              max={90}
              value={settings.focusMinutes}
              onChange={(e) =>
                onUpdateSettings({ focusMinutes: Math.max(5, Math.min(90, Number(e.target.value) || 25)) })
              }
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="short-dur" className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
              استراحت کوتاه
            </label>
            <input
              id="short-dur"
              type="number"
              min={1}
              max={30}
              value={settings.shortBreakMinutes}
              onChange={(e) =>
                onUpdateSettings({ shortBreakMinutes: Math.max(1, Math.min(30, Number(e.target.value) || 5)) })
              }
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="long-dur" className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
              استراحت بلند
            </label>
            <input
              id="long-dur"
              type="number"
              min={5}
              max={60}
              value={settings.longBreakMinutes}
              onChange={(e) =>
                onUpdateSettings({ longBreakMinutes: Math.max(5, Math.min(60, Number(e.target.value) || 15)) })
              }
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
        {/* Sound effects switch */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/70 pt-4 dark:border-slate-700/70">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              صداهای برنامه
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              صدای آروم موقع تیک زدن کارها، عادت‌ها و تموم شدن تایمر
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playSound('taskDone', true)}
              className="btn-3d-secondary h-9 rounded-xl px-3 text-xs font-medium"
            >
              تست صدا
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !settings.soundEnabled;
                onUpdateSettings({ soundEnabled: next });
                if (next) playSound('taskDone', true);
              }}
              className={`flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-all ${
                settings.soundEnabled ? 'keycap-active-3d' : 'btn-3d-secondary'
              }`}
            >
              {settings.soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {settings.soundEnabled ? 'فعال' : 'خاموش'}
            </button>
          </div>
        </div>
      </section>

      {/* Feature / Section Toggles */}
      <section className="surface-3d space-y-4 rounded-3xl p-6">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            کدوم بخش‌ها باشن؟
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            هر بخشی که لازمت نیست خاموش کن تا اپ برات خلوت و راحت‌تر باشه.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {FEATURE_TOGGLE_ITEMS.map((item) => {
            const on = settings.enabledFeatures[item.key];
            return (
              <button
                key={item.key}
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggleFeature(item.key)}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-right transition-all ${
                  on
                    ? 'border-teal-500/40 bg-teal-50/40 dark:border-teal-400/30 dark:bg-teal-950/20'
                    : 'border-slate-200/70 bg-slate-50/60 opacity-75 dark:border-slate-700/70 dark:bg-slate-800/30'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {item.label}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`relative flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    on ? 'bg-teal-600 dark:bg-teal-400' : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                      on ? '-translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom Categories Manager */}
      <section className="surface-3d space-y-4 rounded-3xl p-6">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            دسته‌های خودت
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            علاوه بر دسته‌های آماده (کاری، شخصی، سلامتی، مالی، یادگیری، خانه)، دسته خودتو بساز.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newCatLabel}
            onChange={(e) => setNewCatLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCategory();
              }
            }}
            placeholder="نام دسته جدید (مثلاً: دانشگاه، فروشگاه...)"
            aria-label="نام دسته دلخواه جدید"
            className="min-h-[40px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <div className="flex items-center gap-1.5">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewCatColor(c)}
                aria-label={`رنگ ${c}`}
                className={`h-6 w-6 rounded-full ${CATEGORY_COLORS[c].dot} ${
                  newCatColor === c ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={handleAddCategory}
            className="btn-3d-primary flex min-h-[40px] items-center gap-1 rounded-xl px-4 text-xs font-bold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            افزودن
          </button>
        </div>

        {settings.customCategories.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {settings.customCategories.map((c) => (
              <div
                key={c.id}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <span className={`h-2.5 w-2.5 rounded-full ${CATEGORY_COLORS[c.color].dot}`} />
                <span>{c.label}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveCategory(c.id)}
                  aria-label={`حذف دسته ${c.label}`}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Backup & Export */}
      <section className="surface-3d space-y-4 rounded-3xl p-6">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            ذخیره و فایل خروجی
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            اطلاعات روی دستگاه ذخیره می‌شود و با اتصال اینترنت به حساب شما در سرور همگام می‌شود. از اینجا هم می‌توانید فایل پشتیبان بگیرید.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportJson}
            className="btn-3d-primary flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-bold"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            دانلود فایل ذخیره
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn-3d-secondary flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            برگردوندن فایل ذخیره
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              handleImportFile(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={exportTasksCsv}
            className="btn-3d-secondary min-h-[42px] rounded-xl px-4 text-xs font-semibold"
          >
            فایل اکسل کارها
          </button>
          <button
            type="button"
            onClick={exportFinanceCsv}
            className="btn-3d-secondary min-h-[42px] rounded-xl px-4 text-xs font-semibold"
          >
            فایل اکسل خرج و دخل
          </button>
        </div>

        <div className="border-t border-slate-200/70 pt-4 text-xs text-slate-500 dark:border-slate-700/70 dark:text-slate-400">
          چی تو برنامه داری: {formatDigits(data.tasks.length, pd)} کار ·{' '}
          {formatDigits(data.events.length, pd)} برنامه ·{' '}
          {formatDigits(data.habits.length, pd)} عادت ·{' '}
          {formatDigits(data.transactions.length, pd)} خرج و دخل ·{' '}
          {formatDigits(data.notes.length, pd)} یادداشت
        </div>
      </section>

      {/* Danger Zone */}
      <section className="surface-3d rounded-3xl p-6 ring-1 ring-red-200/80 dark:ring-red-900/50">
        <h2 className="text-base font-bold text-red-700 dark:text-red-400">شروع دوباره</h2>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onRequestLoadSeed}
            className="btn-3d-secondary flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            برگردوندن مثال‌ها
          </button>
          <button
            type="button"
            onClick={onRequestReset}
            className="min-h-[40px] rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-semibold text-red-700 shadow-sm hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
          >
            پاک کردن همه چیز
          </button>
        </div>
      </section>
    </div>
  );
}
