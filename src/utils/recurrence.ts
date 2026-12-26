import type { RecurrenceRule, RecurrenceType, Task } from '../types/app';
import {
  JALALI_MONTH_NAMES,
  PERSIAN_WEEKDAYS_SHORT,
  addDaysIso,
  diffDaysIso,
  formatDigits,
  getIranianWeekdayIndex,
  isoToJalali,
  jalaliMonthLength,
  jalaliToIso,
  pad2,
} from './jalali';

export const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  none: 'بدون تکرار',
  hourly: 'هر چند ساعت',
  daily: 'روزانه',
  weekly: 'هفتگی',
  monthly: 'ماهانه',
  yearly: 'سالانه',
};

export function normalizeRecurrenceRule(task: Pick<Task, 'recurrence' | 'recurrenceRule' | 'dueTime'>): RecurrenceRule {
  if (task.recurrenceRule && task.recurrenceRule.type) {
    return {
      ...task.recurrenceRule,
      interval: Math.max(1, Math.round(task.recurrenceRule.interval || 1)),
    };
  }
  return {
    type: task.recurrence || 'none',
    interval: 1,
    times: task.dueTime ? [task.dueTime] : undefined,
  };
}

export function isRecurringTask(task: Pick<Task, 'recurrence' | 'recurrenceRule'>): boolean {
  const type = task.recurrenceRule?.type ?? task.recurrence;
  return type !== 'none';
}

function normalizeTimes(times?: string[]): string[] {
  if (!times || times.length === 0) return [];
  return Array.from(new Set(times.filter((t) => /^\d{2}:\d{2}$/.test(t)))).sort();
}

/**
 * Checks whether a task (regular or recurring) should appear on a given ISO date.
 */
export function doesTaskOccurOnIso(task: Task, targetIso: string): boolean {
  if (!task.dueDate) return false;
  if (task.dueDate === targetIso) return true;

  const rule = normalizeRecurrenceRule(task);
  if (rule.type === 'none') return false;

  const diff = diffDaysIso(task.dueDate, targetIso);
  if (diff < 0) return false;

  const targetJ = isoToJalali(targetIso);
  const startJ = isoToJalali(task.dueDate);
  const interval = Math.max(1, rule.interval || 1);

  switch (rule.type) {
    case 'hourly':
      // Hourly tasks recur every day
      return true;
    case 'daily':
      return diff % interval === 0;
    case 'weekly': {
      const targetWd = getIranianWeekdayIndex(targetIso);
      const days = rule.weekdays && rule.weekdays.length > 0 ? rule.weekdays : [getIranianWeekdayIndex(task.dueDate)];
      if (!days.includes(targetWd)) return false;
      const startWeekStart = addDaysIso(task.dueDate, -getIranianWeekdayIndex(task.dueDate));
      const targetWeekStart = addDaysIso(targetIso, -targetWd);
      const weeksDiff = Math.round(diffDaysIso(startWeekStart, targetWeekStart) / 7);
      return weeksDiff >= 0 && weeksDiff % interval === 0;
    }
    case 'monthly': {
      const monthsDiff = (targetJ.jy - startJ.jy) * 12 + (targetJ.jm - startJ.jm);
      if (monthsDiff < 0 || monthsDiff % interval !== 0) return false;
      const monthLen = jalaliMonthLength(targetJ.jy, targetJ.jm);
      const rawDays = rule.monthDays && rule.monthDays.length > 0 ? rule.monthDays : [startJ.jd];
      return rawDays.some((d) => Math.min(d, monthLen) === targetJ.jd);
    }
    case 'yearly': {
      const yearsDiff = targetJ.jy - startJ.jy;
      if (yearsDiff < 0 || yearsDiff % interval !== 0) return false;
      const months = rule.yearMonths && rule.yearMonths.length > 0 ? rule.yearMonths : [startJ.jm];
      if (!months.includes(targetJ.jm)) return false;
      const monthLen = jalaliMonthLength(targetJ.jy, targetJ.jm);
      const rawDays = rule.monthDays && rule.monthDays.length > 0 ? rule.monthDays : [startJ.jd];
      return rawDays.some((d) => Math.min(d, monthLen) === targetJ.jd);
    }
    default:
      return false;
  }
}

function advanceSingleStep(
  currentIso: string,
  currentTime: string | undefined,
  rule: RecurrenceRule
): { dueDate: string; dueTime?: string } {
  const interval = Math.max(1, rule.interval || 1);
  const times = normalizeTimes(rule.times);

  // If multiple specific times are set for the same day, advance to next time before advancing date
  if (times.length > 1 && currentTime) {
    const nextTimeSameDay = times.find((t) => t > currentTime);
    if (nextTimeSameDay) {
      return { dueDate: currentIso, dueTime: nextTimeSameDay };
    }
  }

  const nextTime = times[0] ?? currentTime;

  if (rule.type === 'daily') {
    return { dueDate: addDaysIso(currentIso, interval), dueTime: nextTime };
  }

  if (rule.type === 'weekly') {
    const sortedDays =
      rule.weekdays && rule.weekdays.length > 0
        ? Array.from(new Set(rule.weekdays)).sort((a, b) => a - b)
        : [getIranianWeekdayIndex(currentIso)];
    const currentWd = getIranianWeekdayIndex(currentIso);
    const nextWdSameWeek = sortedDays.find((d) => d > currentWd);
    if (nextWdSameWeek !== undefined) {
      return { dueDate: addDaysIso(currentIso, nextWdSameWeek - currentWd), dueTime: nextTime };
    }
    const startOfCurrentWeek = addDaysIso(currentIso, -currentWd);
    const nextWeekStart = addDaysIso(startOfCurrentWeek, interval * 7);
    return { dueDate: addDaysIso(nextWeekStart, sortedDays[0]), dueTime: nextTime };
  }

  if (rule.type === 'monthly') {
    const startJ = isoToJalali(currentIso);
    const days =
      rule.monthDays && rule.monthDays.length > 0
        ? Array.from(new Set(rule.monthDays)).sort((a, b) => a - b)
        : [startJ.jd];
    const laterInSameMonth = days.find((d) => d > startJ.jd && d <= jalaliMonthLength(startJ.jy, startJ.jm));
    if (laterInSameMonth !== undefined) {
      return { dueDate: jalaliToIso(startJ.jy, startJ.jm, laterInSameMonth), dueTime: nextTime };
    }
    const total = startJ.jy * 12 + (startJ.jm - 1) + interval;
    const ny = Math.floor(total / 12);
    const nm = ((total % 12) + 12) % 12 + 1;
    const nd = Math.min(days[0], jalaliMonthLength(ny, nm));
    return { dueDate: jalaliToIso(ny, nm, nd), dueTime: nextTime };
  }

  if (rule.type === 'yearly') {
    const startJ = isoToJalali(currentIso);
    const months =
      rule.yearMonths && rule.yearMonths.length > 0
        ? Array.from(new Set(rule.yearMonths)).sort((a, b) => a - b)
        : [startJ.jm];
    const days =
      rule.monthDays && rule.monthDays.length > 0
        ? Array.from(new Set(rule.monthDays)).sort((a, b) => a - b)
        : [startJ.jd];

    // Check remaining days in current month or later selected months in same year
    const sameMonthDay = days.find(
      (d) => months.includes(startJ.jm) && d > startJ.jd && d <= jalaliMonthLength(startJ.jy, startJ.jm)
    );
    if (sameMonthDay !== undefined) {
      return { dueDate: jalaliToIso(startJ.jy, startJ.jm, sameMonthDay), dueTime: nextTime };
    }
    const laterMonth = months.find((m) => m > startJ.jm);
    if (laterMonth !== undefined) {
      const nd = Math.min(days[0], jalaliMonthLength(startJ.jy, laterMonth));
      return { dueDate: jalaliToIso(startJ.jy, laterMonth, nd), dueTime: nextTime };
    }
    const ny = startJ.jy + interval;
    const nm = months[0];
    const nd = Math.min(days[0], jalaliMonthLength(ny, nm));
    return { dueDate: jalaliToIso(ny, nm, nd), dueTime: nextTime };
  }

  return { dueDate: currentIso, dueTime: nextTime };
}

/**
 * Computes the next scheduled dueDate / dueTime when a recurring task is completed.
 */
export function computeNextOccurrence(
  task: Pick<Task, 'dueDate' | 'dueTime' | 'recurrence' | 'recurrenceRule'>,
  fallbackTodayIso: string
): { dueDate: string; dueTime?: string } {
  const baseIso = task.dueDate || fallbackTodayIso;
  const rule = normalizeRecurrenceRule(task);
  const interval = Math.max(1, rule.interval || 1);

  if (rule.type === 'hourly') {
    const [hhStr = '', mmStr = ''] = (task.dueTime || '08:00').split(':');
    const parsedH = hhStr.trim() !== '' ? Number(hhStr) : NaN;
    const parsedM = mmStr.trim() !== '' ? Number(mmStr) : NaN;
    const startH = Number.isFinite(parsedH) && parsedH >= 0 && parsedH <= 23 ? parsedH : 8;
    const startM = Number.isFinite(parsedM) && parsedM >= 0 && parsedM <= 59 ? parsedM : 0;
    const totalMinutes = startH * 60 + startM + interval * 60;
    const dayShift = Math.floor(totalMinutes / 1440);
    const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
    const nextH = Math.floor(wrapped / 60);
    const nextM = wrapped % 60;
    const nextDate = addDaysIso(baseIso, dayShift);
    // If an hourly task was overdue by multiple days, jump to today with the computed time
    const finalDate = nextDate < fallbackTodayIso ? fallbackTodayIso : nextDate;
    return {
      dueDate: finalDate,
      dueTime: `${pad2(nextH)}:${pad2(nextM)}`,
    };
  }

  let next = advanceSingleStep(baseIso, task.dueTime, rule);

  // If the completed task was overdue, advance cleanly until its next occurrence is strictly in the future
  if (task.dueDate && task.dueDate < fallbackTodayIso) {
    let guard = 0;
    while (next.dueDate <= fallbackTodayIso && guard < 400) {
      const stepped = advanceSingleStep(next.dueDate, next.dueTime, rule);
      if (stepped.dueDate === next.dueDate && stepped.dueTime === next.dueTime) break;
      next = stepped;
      guard += 1;
    }
  }

  return next;
}

/**
 * Generates a concise Persian human-readable summary for a recurrence rule.
 */
export function formatRecurrenceSummary(
  task: Pick<Task, 'recurrence' | 'recurrenceRule' | 'dueTime'>,
  persianDigits = true
): string {
  const rule = normalizeRecurrenceRule(task);
  if (rule.type === 'none') return '';

  const interval = Math.max(1, rule.interval || 1);
  const times = normalizeTimes(rule.times);
  const timeSuffix =
    times.length > 0
      ? ` (${times.map((t) => formatDigits(t, persianDigits)).join('، ')})`
      : '';

  if (rule.type === 'hourly') {
    const label =
      interval === 1 ? 'هر ساعت' : `هر ${formatDigits(interval, persianDigits)} ساعت`;
    return `${label}${timeSuffix}`;
  }

  if (rule.type === 'daily') {
    const label =
      interval === 1 ? 'هر روز' : `هر ${formatDigits(interval, persianDigits)} روز`;
    return `${label}${timeSuffix}`;
  }

  if (rule.type === 'weekly') {
    const head =
      interval === 1 ? 'هر هفته' : `هر ${formatDigits(interval, persianDigits)} هفته`;
    const dayLabels =
      rule.weekdays && rule.weekdays.length > 0
        ? ` · ${rule.weekdays
            .slice()
            .sort((a, b) => a - b)
            .map((d) => PERSIAN_WEEKDAYS_SHORT[d])
            .join(' ')}`
        : '';
    return `${head}${dayLabels}${timeSuffix}`;
  }

  if (rule.type === 'monthly') {
    const head =
      interval === 1 ? 'هر ماه' : `هر ${formatDigits(interval, persianDigits)} ماه`;
    const dayLabels =
      rule.monthDays && rule.monthDays.length > 0
        ? ` (روز ${rule.monthDays
            .slice()
            .sort((a, b) => a - b)
            .map((d) => formatDigits(d, persianDigits))
            .join('، ')})`
        : '';
    return `${head}${dayLabels}${timeSuffix}`;
  }

  if (rule.type === 'yearly') {
    const head =
      interval === 1 ? 'هر سال' : `هر ${formatDigits(interval, persianDigits)} سال`;
    const monthLabels =
      rule.yearMonths && rule.yearMonths.length > 0
        ? ` ${rule.yearMonths
            .slice()
            .sort((a, b) => a - b)
            .map((m) => JALALI_MONTH_NAMES[m - 1])
            .join('، ')}`
        : '';
    const dayLabel =
      rule.monthDays && rule.monthDays.length > 0
        ? ` روز ${rule.monthDays.map((d) => formatDigits(d, persianDigits)).join('، ')}`
        : '';
    return `${head}${monthLabels}${dayLabel}${timeSuffix}`;
  }

  return '';
}
