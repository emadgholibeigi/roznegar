import { Flag } from 'lucide-react';
import type { TaskPriority } from '../types/app';
import { PRIORITY_KEYS, PRIORITY_META, normalizePriority } from '../utils/analytics';

interface PriorityFlagProps {
  priority: TaskPriority | string;
  showLabel?: boolean;
  size?: 'xs' | 'sm';
  className?: string;
}

export function PriorityFlag({
  priority,
  showLabel = false,
  size = 'xs',
  className = '',
}: PriorityFlagProps) {
  const key = normalizePriority(priority);
  const meta = PRIORITY_META[key];
  const iconSize = size === 'xs' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <span
      title={`اولویت: ${meta.label}`}
      className={`inline-flex items-center gap-1 font-medium ${meta.textClass} ${className}`}
    >
      <Flag className={`${iconSize} shrink-0 ${meta.flagClass}`} aria-hidden="true" />
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
}

interface PriorityFlagPickerProps {
  value: TaskPriority;
  onChange: (p: TaskPriority) => void;
  compact?: boolean;
}

/**
 * Clean 5-flag selector for fast 1-tap priority picking.
 */
export function PriorityFlagPicker({ value, onChange, compact = false }: PriorityFlagPickerProps) {
  const activeKey = normalizePriority(value);

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-xl border border-slate-200/70 bg-slate-100/80 p-1 dark:border-white/[0.06] dark:bg-white/[0.04] ${
        compact ? '' : 'w-full justify-between'
      }`}
      role="radiogroup"
      aria-label="چقدر مهمه؟"
    >
      {PRIORITY_KEYS.map((key) => {
        const meta = PRIORITY_META[key];
        const active = activeKey === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`اولویت ${meta.label}`}
            title={meta.label}
            onClick={() => onChange(key)}
            className={`flex items-center justify-center gap-1 rounded-lg transition-all duration-150 ${
              compact ? 'h-8 w-8' : 'min-h-[36px] flex-1 px-1.5 text-[11px] font-semibold'
            } ${
              active
                ? `bg-white shadow-sm ring-1 ${meta.ringClass} ${meta.textClass} dark:bg-slate-800`
                : 'text-slate-400 hover:bg-white/60 hover:text-slate-600 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Flag className={`h-3.5 w-3.5 shrink-0 ${meta.flagClass}`} aria-hidden="true" />
            {!compact && <span className="hidden sm:inline">{meta.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
