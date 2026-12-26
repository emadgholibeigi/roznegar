import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyDraft, draftsToTasks, parseDraftLines } from './batchTasks';

test('parseDraftLines strips bullets, numbers, checkboxes, and empty lines', () => {
  const input = `
  - خرید نان و شیر
  * تماس با دکتر
  • ورزش عصر
  1. ارسال ایمیل پروژه
  2) پرداخت قبض آب
  [ ] مرتب کردن میز کار
  [x] خرید میوه

  `;
  assert.deepEqual(parseDraftLines(input), [
    'خرید نان و شیر',
    'تماس با دکتر',
    'ورزش عصر',
    'ارسال ایمیل پروژه',
    'پرداخت قبض آب',
    'مرتب کردن میز کار',
    'خرید میوه',
  ]);
});

test('draftsToTasks skips empty drafts and builds recurring rules cleanly', () => {
  const d1 = {
    ...createEmptyDraft({ dueDate: '2026-12-24', priority: 'p1', category: 'work' }),
    title: '  گزارش هفتگی  ',
    dueTime: '09:30',
    recurrence: 'weekly' as const,
  };
  const d2 = {
    ...createEmptyDraft({ dueDate: '2026-12-24' }),
    title: '   ',
  };
  const d3 = {
    ...createEmptyDraft({ dueDate: '2026-12-25', priority: 'p4', category: 'home' }),
    title: 'شستن ماشین',
    project: 'کارای خونه',
    description: 'کارواش سر خیابان',
  };

  const tasks = draftsToTasks([d1, d2, d3], [], '2026-12-24T08:00:00.000Z');
  assert.equal(tasks.length, 2);

  assert.equal(tasks[0].title, 'گزارش هفتگی');
  assert.equal(tasks[0].priority, 'p1');
  assert.equal(tasks[0].dueTime, '09:30');
  assert.equal(tasks[0].recurrence, 'weekly');
  assert.deepEqual(tasks[0].recurrenceRule, {
    type: 'weekly',
    interval: 1,
    times: ['09:30'],
  });
  assert.equal(tasks[0].project, 'کاری');

  assert.equal(tasks[1].title, 'شستن ماشین');
  assert.equal(tasks[1].project, 'کارای خونه');
  assert.equal(tasks[1].description, 'کارواش سر خیابان');
  assert.equal(tasks[1].recurrenceRule, undefined);
});
