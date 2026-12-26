import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGoalProgress,
  computeHabitLongestStreak,
  computeHabitStreak,
  computeHabitWeeklyRate,
  computeMonthlyFinanceSummary,
  computeSubtaskProgress,
  groupTasksEisenhower,
  sortTasks,
  validateBackupPayload,
} from './analytics';
import { createSeedData } from './storage';
import { getJalaliMonthKey } from './jalali';
import type { Habit, Task } from '../types/app';

test('habit streak and weekly rate calculate accurately', () => {
  const habit: Habit = {
    id: 'h1',
    title: 'مطالعه',
    category: 'learning',
    targetPerWeek: 5,
    completedDates: ['2026-12-23', '2026-12-22', '2026-12-21', '2026-12-19', '2026-12-18'],
    createdAt: '2026-12-01T00:00:00Z',
  };

  assert.equal(computeHabitStreak(habit, '2026-12-23'), 3);
  assert.equal(computeHabitLongestStreak(habit), 3);

  // If today is not yet checked, streak still counts ending yesterday
  const habitPendingToday: Habit = {
    ...habit,
    completedDates: ['2026-12-22', '2026-12-21'],
  };
  assert.equal(computeHabitStreak(habitPendingToday, '2026-12-23'), 2);

  // Iranian week of 2026-12-23 starts on Sat 2026-12-19 and ends Fri 2026-12-25
  const rate = computeHabitWeeklyRate(habit, '2026-12-23');
  assert.equal(rate.done, 4);
  assert.equal(rate.target, 5);
  assert.equal(rate.percent, 80);
});

test('task sorting, subtask progress, and Eisenhower matrix grouping', () => {
  const tasks: Task[] = [
    {
      id: '1',
      title: 'Low',
      description: '',
      dueDate: '2026-12-28',
      priority: 'p5',
      status: 'todo',
      category: 'personal',
      project: 'P',
      recurrence: 'none',
      subtasks: [],
      createdAt: '2026-12-20T00:00:00Z',
    },
    {
      id: '2',
      title: 'Urgent',
      description: '',
      dueDate: '2026-12-23',
      priority: 'p1',
      status: 'todo',
      category: 'work',
      project: 'P',
      recurrence: 'none',
      subtasks: [
        { id: 's1', title: 'a', done: true },
        { id: 's2', title: 'b', done: false },
      ],
      createdAt: '2026-12-21T00:00:00Z',
    },
    {
      id: '3',
      title: 'Done urgent',
      description: '',
      dueDate: '2026-12-23',
      priority: 'p1',
      status: 'done',
      category: 'work',
      project: 'P',
      recurrence: 'none',
      subtasks: [],
      createdAt: '2026-12-19T00:00:00Z',
    },
  ];

  const sorted = sortTasks(tasks, 'priority');
  assert.equal(sorted[0].id, '2');
  assert.equal(sorted[sorted.length - 1].id, '3');
  assert.deepEqual(computeSubtaskProgress(tasks[1]), { done: 1, total: 2, percent: 50 });

  const matrix = groupTasksEisenhower(tasks, '2026-12-23');
  assert.equal(matrix.doFirst.length, 1);
  assert.equal(matrix.eliminate.length, 1);
});

test('monthly finance summary and budget statuses compute properly', () => {
  const today = '2026-12-23';
  const key = getJalaliMonthKey(today);
  const summary = computeMonthlyFinanceSummary(
    [
      { id: '1', title: 'حقوق', type: 'income', amount: 10000000, category: 'salary', date: today },
      { id: '2', title: 'خوراک', type: 'expense', amount: 4500000, category: 'food', date: today },
      { id: '3', title: 'آموزش', type: 'expense', amount: 2200000, category: 'education', date: today },
    ],
    [
      { category: 'food', limit: 5000000 }, // 90% warning
      { category: 'education', limit: 2000000 }, // 110% over
    ],
    key
  );

  assert.equal(summary.income, 10000000);
  assert.equal(summary.expense, 6700000);
  assert.equal(summary.net, 3300000);
  assert.equal(summary.savingsRate, 33);
  assert.equal(summary.budgetStatuses.find((b) => b.category === 'food')?.status, 'warning');
  assert.equal(summary.budgetStatuses.find((b) => b.category === 'education')?.status, 'over');
});

test('goal progress and backup validation work', () => {
  const seed = createSeedData('2026-12-23');
  assert.equal(validateBackupPayload(seed), true);
  assert.equal(validateBackupPayload({ tasks: [] }), false);
  assert.deepEqual(computeGoalProgress(seed.goals[0]), { done: 2, total: 4, percent: 50 });
});
