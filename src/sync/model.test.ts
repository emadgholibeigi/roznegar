import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { batchOperations, edit, equal, flatten, inflate, newState, receive, resolve } from './model';
import type { Task } from '../types/app';
const task = (id: string, title: string): Task => ({ id, title, description: '', dueDate: '', priority: 'p3', status: 'todo', category: 'personal', project: '', recurrence: 'none', subtasks: [], createdAt: '2026-12-27T00:00:00Z' });

test('all collections round-trip, including category budgets and keyed journals', () => {
  const state = newState(); state.data.tasks = [task('a', 'first')];
  state.data.budgets = [{ category: 'food', limit: 500 }];
  state.data.journalEntries['2026-12-27'] = { date: '2026-12-27', gratitude: ['one'], highlight: '', tomorrowFocus: '', freeform: '', updatedAt: '' };
  assert.deepEqual(inflate(flatten(state.data)), state.data);
});
test('offline queue coalesces repeated edits and persists deletions as tombstones', () => {
  let state = newState(); state = edit(state, { ...state.data, tasks: [task('a', 'first')] }, () => 'op1');
  state = edit(state, { ...state.data, tasks: [task('a', 'second')] }, () => 'op2');
  assert.equal(state.pending.length, 1); assert.equal(state.pending[0].id, 'op2');
  state = edit(state, { ...state.data, tasks: [] }, () => 'op3');
  assert.equal(state.pending[0].value, null); assert.equal(state.pending[0].baseRevision, 0);
});
test('acknowledging an old in-flight edit preserves a newer local edit and rebases its revision', () => {
  let state = newState(); state = edit(state, { ...state.data, tasks: [task('a', 'first')] }, () => 'sent');
  state = edit(state, { ...state.data, tasks: [task('a', 'typed while sending')] }, () => 'new');
  state = receive(state, [], [{ id: 'sent', record: { key: 'tasks/a', value: JSON.parse(JSON.stringify(task('a', 'first'))), revision: 1 } }]);
  assert.equal(state.pending[0].id, 'new'); assert.equal(state.pending[0].baseRevision, 1);
  assert.equal(state.data.tasks[0].title, 'typed while sending'); assert.equal(Object.keys(state.conflicts).length, 0);
});
test('different device edits become explicit conflicts with both versions retained', () => {
  let state = newState();
  state = receive(state, [{ key: 'tasks/a', value: JSON.parse(JSON.stringify(task('a', 'original'))), revision: 1 }]);
  state = edit(state, { ...state.data, tasks: [task('a', 'local')] }, () => 'local-op');
  state = receive(state, [{ key: 'tasks/a', value: JSON.parse(JSON.stringify(task('a', 'remote'))), revision: 2 }]);
  assert.equal(state.data.tasks[0].title, 'local'); assert.equal(Object.keys(state.conflicts).length, 1);
  const remote = resolve(state, 'tasks/a', 'remote'); assert.equal(remote.pending.length, 0); assert.equal(remote.data.tasks[0].title, 'remote');
  const local = resolve(state, 'tasks/a', 'local'); assert.equal(local.pending[0].baseRevision, 2); assert.equal(Object.keys(local.conflicts).length, 0);
});
test('server tombstones delete records and do not resurrect after a replayed acknowledgement', () => {
  let state = newState();
  state = receive(state, [{ key: 'tasks/a', value: JSON.parse(JSON.stringify(task('a', 'original'))), revision: 1 }]);
  state = receive(state, [{ key: 'tasks/a', value: null, revision: 2 }]);
  state = receive(state, [], [{ id: 'old', record: { key: 'tasks/a', value: JSON.parse(JSON.stringify(task('a', 'original'))), revision: 1 } }]);
  assert.equal(state.data.tasks.length, 0); assert.equal(state.baseline['tasks/a'].revision, 2);
});
test('matching remote value clears redundant local work; other pending records stay local', () => {
  let state = newState(); state = edit(state, { ...state.data, tasks: [task('a', 'same'), task('b', 'offline')] });
  const records = flatten(state.data);
  state = receive(state, [{ key: 'tasks/a', value: records['tasks/a'], revision: 1 }]);
  assert.equal(state.pending.length, 1); assert.equal(state.pending[0].key, 'tasks/b'); assert.equal(state.data.tasks.length, 2);
});
test('independent settings do not conflict and accounts start without another account data', () => {
  let state = newState('one'); state = edit(state, { ...state.data, settings: { ...state.data.settings, theme: 'dark' } });
  state = receive(state, [{ key: 'settings/focusMinutes', value: 30, revision: 1 }]);
  assert.equal(state.data.settings.theme, 'dark'); assert.equal(state.data.settings.focusMinutes, 30); assert.equal(Object.keys(state.conflicts).length, 0);
  assert.equal(newState('two').pending.length, 0); assert.equal(newState('two').data.tasks.length, 0);
  assert.ok(equal(flatten(inflate(flatten(state.data))), flatten(state.data)));
});

test('batches respect both the record count and the request byte budget', () => {
  const state = newState();
  state.pending = Array.from({ length: 60 }, (_, i) => ({ id: String(i), key: `notes/n${i}`, value: { content: 'آ'.repeat(25000) }, baseRevision: 0 }));
  const batch = batchOperations(state);
  assert.ok(batch.length < 40); assert.ok(batch.length > 10);
  assert.ok(new TextEncoder().encode(JSON.stringify({ operations: batch })).length < 1000000);
});
