import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  Flame,
  NotebookPen,
  Search,
  Target,
  Wallet,
} from 'lucide-react';
import type { AppData, CalendarEvent, RouteId, Task, ToggleableFeatureKey } from '../types/app';
import { formatJalaliDate, formatNumber } from '../utils/jalali';
import { Modal } from './Modal';
import { PriorityFlag } from './PriorityFlag';

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  data: AppData;
  onNavigate: (route: RouteId) => void;
  onOpenTask: (task: Task) => void;
  onOpenEvent: (event: CalendarEvent) => void;
}

interface SearchResult {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  route: RouteId;
  icon: typeof CheckSquare;
  priority?: Task['priority'];
  onSelect: () => void;
}

export function QuickSearchModal({
  open,
  onClose,
  data,
  onNavigate,
  onOpenTask,
  onOpenEvent,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pd = data.settings.persianDigits;
  const feat = data.settings.enabledFeatures;

  const isEnabled = (key: ToggleableFeatureKey) => feat[key] !== false;

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const items: SearchResult[] = [];

    if (isEnabled('tasks')) {
      for (const task of data.tasks) {
        if (
          !q ||
          task.title.toLowerCase().includes(q) ||
          task.description.toLowerCase().includes(q) ||
          task.project.toLowerCase().includes(q)
        ) {
          items.push({
            id: `task-${task.id}`,
            group: 'کارها',
            title: task.title,
            subtitle: task.dueDate
              ? formatJalaliDate(task.dueDate, { withYear: false, persianDigits: pd })
              : 'بدون تاریخ',
            route: 'tasks',
            icon: CheckSquare,
            priority: task.priority,
            onSelect: () => {
              onClose();
              onOpenTask(task);
            },
          });
        }
      }
    }

    if (isEnabled('calendar')) {
      for (const ev of data.events) {
        if (
          !q ||
          ev.title.toLowerCase().includes(q) ||
          (ev.location ?? '').toLowerCase().includes(q) ||
          (ev.description ?? '').toLowerCase().includes(q)
        ) {
          items.push({
            id: `ev-${ev.id}`,
            group: 'برنامه‌ها',
            title: ev.title,
            subtitle: `${formatJalaliDate(ev.date, { withYear: false, persianDigits: pd })}${
              ev.allDay ? ' · تمام‌روز' : ` · ${ev.startTime}`
            }`,
            route: 'calendar',
            icon: CalendarDays,
            onSelect: () => {
              onClose();
              onOpenEvent(ev);
            },
          });
        }
      }
    }

    if (isEnabled('notes')) {
      for (const n of data.notes) {
        if (
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        ) {
          items.push({
            id: `note-${n.id}`,
            group: 'یادداشت‌ها',
            title: n.title || 'بدون عنوان',
            subtitle: n.content.trim().slice(0, 48) || 'یادداشت',
            route: 'notes',
            icon: NotebookPen,
            onSelect: () => {
              onClose();
              onNavigate('notes');
            },
          });
        }
      }
    }

    if (isEnabled('habits')) {
      for (const h of data.habits.filter((x) => !x.archived)) {
        if (!q || h.title.toLowerCase().includes(q)) {
          items.push({
            id: `habit-${h.id}`,
            group: 'عادت‌ها',
            title: h.title,
            subtitle: 'رفتن به بخش عادت‌ها',
            route: 'habits',
            icon: Flame,
            onSelect: () => {
              onClose();
              onNavigate('habits');
            },
          });
        }
      }
    }

    if (isEnabled('goals')) {
      for (const g of data.goals) {
        if (!q || g.title.toLowerCase().includes(q) || g.description.toLowerCase().includes(q)) {
          items.push({
            id: `goal-${g.id}`,
            group: 'هدف‌ها',
            title: g.title,
            subtitle: `تا ${formatJalaliDate(g.targetDate, { withYear: false, persianDigits: pd })}`,
            route: 'goals',
            icon: Target,
            onSelect: () => {
              onClose();
              onNavigate('goals');
            },
          });
        }
      }
    }

    if (isEnabled('finance')) {
      for (const tx of data.transactions) {
        if (!q || tx.title.toLowerCase().includes(q) || (tx.note ?? '').toLowerCase().includes(q)) {
          items.push({
            id: `tx-${tx.id}`,
            group: 'خرج و دخل',
            title: tx.title,
            subtitle: `${tx.type === 'income' ? '+' : '−'}${formatNumber(tx.amount, pd)} تومان · ${formatJalaliDate(tx.date, { withYear: false, persianDigits: pd })}`,
            route: 'finance',
            icon: Wallet,
            onSelect: () => {
              onClose();
              onNavigate('finance');
            },
          });
        }
      }
    }

    return q ? items.slice(0, 24) : items.slice(0, 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, data, pd]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="جست‌وجو تو همه چیز"
      subtitle="کار، برنامه، یادداشت، عادت، هدف یا خرج و دخل"
      maxWidth="md"
    >
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="دنبال چی می‌گردی؟"
            aria-label="جست‌وجو در همه بخش‌ها"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        {results.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            هیچ چیزی پیدا نشد.
          </p>
        ) : (
          <ul className="max-h-[55vh] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {results.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={item.onSelect}
                    className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-right transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {item.priority && <PriorityFlag priority={item.priority} />}
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.group} · {item.subtitle}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
