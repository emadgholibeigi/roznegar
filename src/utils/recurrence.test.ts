import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeNextOccurrence,
  doesTaskOccurOnIso,
  formatRecurrenceSummary,
} from './recurrence.ts';
import type { Task } from '../types/app.ts';
import { jalaliToIso } from './jalali.ts';

function makeTask(partial: Partial<Task>): Task {
  return {
    id: 'test-1',
    title: 'Sample',
    description: '',
    dueDate: '2026-12-23', // 1405-10-02 (Wednesday, Iranian weekday 4)
    priority: 'p3',
    status: 'todo',
    category: 'work',
    project: 'Test',
    recurrence: 'none',
    subtasks: [],
    createdAt: '2026-12-23T00:00:00Z',
    ...partial,
  };
}

test('hourly recurrence advances hours and wraps past midnight', () => {
  const t = makeTask({
    dueDate: '2026-12-23',
    dueTime: '22:00',
    recurrence: 'hourly',
    recurrenceRule: { type: 'hourly', interval: 4 },
  });
  const next = computeNextOccurrence(t, '2026-12-23');
  assert.equal(next.dueDate, '2026-12-24');
  assert.equal(next.dueTime, '02:00');
});

test('daily interval recurrence matches expected days', () => {
  const t = makeTask({
    dueDate: '2026-12-23',
    recurrence: 'daily',
    recurrenceRule: { type: 'daily', interval: 3 },
  });
  assert.equal(doesTaskOccurOnIso(t, '2026-12-23'), true);
  assert.equal(doesTaskOccurOnIso(t, '2026-12-24'), false);
  assert.equal(doesTaskOccurOnIso(t, '2026-12-26'), true);
  assert.equal(computeNextOccurrence(t, '2026-12-23').dueDate, '2026-12-26');
});

test('weekly recurrence with specific Iranian weekdays advances within same week and next week', () => {
  // 2026-12-23 is Wednesday (Iranian weekday index 4). Weekdays: [0=Sat, 4=Wed, 6=Fri]
  const t = makeTask({
    dueDate: '2026-12-23',
    recurrence: 'weekly',
    recurrenceRule: { type: 'weekly', interval: 1, weekdays: [0, 4, 6] },
  });
  assert.equal(doesTaskOccurOnIso(t, '2026-12-25'), true); // Friday
  assert.equal(doesTaskOccurOnIso(t, '2026-12-26'), true); // Next Saturday
  assert.equal(doesTaskOccurOnIso(t, '2026-12-24'), false); // Thursday
  const next1 = computeNextOccurrence(t, '2026-12-23');
  assert.equal(next1.dueDate, '2026-12-25');
  const next2 = computeNextOccurrence({ ...t, dueDate: next1.dueDate }, '2026-12-23');
  assert.equal(next2.dueDate, '2026-12-26');
});

test('monthly recurrence clamps day 31 to month length in Jalali calendar', () => {
  const startIso = jalaliToIso(1405, 6, 31); // Shahrivar 31 (31 days)
  const t = makeTask({
    dueDate: startIso,
    recurrence: 'monthly',
    recurrenceRule: { type: 'monthly', interval: 1, monthDays: [31] },
  });
  const next = computeNextOccurrence(t, startIso);
  assert.equal(next.dueDate, jalaliToIso(1405, 7, 30)); // Mehr has 30 days
});

test('yearly recurrence formats Persian summary and advances year', () => {
  const startIso = jalaliToIso(1405, 1, 13);
  const t = makeTask({
    dueDate: startIso,
    recurrence: 'yearly',
    recurrenceRule: { type: 'yearly', interval: 1, yearMonths: [1], monthDays: [13], times: ['09:00'] },
  });
  const next = computeNextOccurrence(t, startIso);
  assert.equal(next.dueDate, jalaliToIso(1406, 1, 13));
  assert.equal(next.dueTime, '09:00');
  const summary = formatRecurrenceSummary(t, true);
  assert.match(summary, /هر سال/);
  assert.match(summary, /فروردین/);
});

test('hourly recurrence handles midnight 00:30 without defaulting to 08:00', () => {
  const t = makeTask({
    dueDate: '2026-12-23',
    dueTime: '00:30',
    recurrence: 'hourly',
    recurrenceRule: { type: 'hourly', interval: 2 },
  });
  const next = computeNextOccurrence(t, '2026-12-23');
  assert.equal(next.dueDate, '2026-12-23');
  assert.equal(next.dueTime, '02:30');
});

test('overdue daily and yearly tasks advance strictly past today', () => {
  const overdueDaily = makeTask({
    dueDate: '2026-12-20',
    recurrence: 'daily',
    recurrenceRule: { type: 'daily', interval: 1 },
  });
  const nextDaily = computeNextOccurrence(overdueDaily, '2026-12-23');
  assert.equal(nextDaily.dueDate, '2026-12-24');

  const overdueYearly = makeTask({
    dueDate: jalaliToIso(1405, 10, 1), // yesterday
    recurrence: 'yearly',
    recurrenceRule: { type: 'yearly', interval: 1, yearMonths: [10], monthDays: [1, 2] },
  });
  const todayIso = jalaliToIso(1405, 10, 2);
  const nextYearly = computeNextOccurrence(overdueYearly, todayIso);
  assert.equal(nextYearly.dueDate, jalaliToIso(1406, 10, 1));
});
