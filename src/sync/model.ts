import type { AppData } from '../types/app';
import { DEFAULT_SETTINGS } from '../utils/storage';

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export interface RemoteRecord { key: string; value: Json; revision: number }
export interface Mutation { id: string; key: string; value: Json; baseRevision: number }
export interface Conflict { key: string; local: Json; remote: RemoteRecord }
export interface AccountState {
  data: AppData;
  baseline: Record<string, RemoteRecord>;
  pending: Mutation[];
  conflicts: Record<string, Conflict>;
  cursor: number;
  lastSyncedAt: string | null;
}
const arrays = ['tasks', 'events', 'habits', 'transactions', 'budgets', 'recurringBills', 'notes', 'goals', 'focusSessions'] as const;
const maps = ['wellnessLogs', 'journalEntries'] as const;
export function emptyData(name = ''): AppData {
  return { version: 1, tasks: [], events: [], habits: [], transactions: [], budgets: [], recurringBills: [], notes: [], goals: [], focusSessions: [], wellnessLogs: {}, journalEntries: {}, settings: { ...structuredClone(DEFAULT_SETTINGS), userName: name } };
}
export function flatten(data: AppData): Record<string, Json> {
  const records: Record<string, Json> = {};
  for (const collection of arrays) {
    for (const item of data[collection]) {
      const id = 'id' in item ? item.id : item.category;
      records[`${collection}/${id}`] = JSON.parse(JSON.stringify(item));
    }
  }
  for (const collection of maps) {
    for (const [id, value] of Object.entries(data[collection])) records[`${collection}/${id}`] = JSON.parse(JSON.stringify(value));
  }
  for (const [key, value] of Object.entries(data.settings)) records[`settings/${key}`] = JSON.parse(JSON.stringify(value));
  return records;
}
export function inflate(records: Record<string, Json>): AppData {
  const result = emptyData();
  for (const [key, value] of Object.entries(records)) {
    if (value === null) continue;
    const slash = key.indexOf('/');
    const collection = key.slice(0, slash);
    const id = key.slice(slash + 1);
    if ((arrays as readonly string[]).includes(collection)) (result[collection as typeof arrays[number]] as unknown as Json[]).push(value);
    else if ((maps as readonly string[]).includes(collection)) (result[collection as typeof maps[number]] as unknown as Record<string, Json>)[id] = value;
    else if (collection === 'settings' && Object.hasOwn(result.settings, id)) (result.settings as unknown as Record<string, Json>)[id] = value;
  }
  return result;
}
export const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function newState(name = ''): AccountState {
  return { data: emptyData(name), baseline: {}, pending: [], conflicts: {}, cursor: 0, lastSyncedAt: null };
}
export function edit(state: AccountState, data: AppData, id: () => string = () => crypto.randomUUID()): AccountState {
  const before = flatten(state.data);
  const after = flatten(data);
  const pending = new Map(state.pending.map(op => [op.key, op]));
  const conflicts = { ...state.conflicts };
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const value = after[key] ?? null;
    if (equal(before[key] ?? null, value)) continue;
    pending.set(key, { id: id(), key, value, baseRevision: state.baseline[key]?.revision ?? 0 });
    if (conflicts[key]) conflicts[key] = { ...conflicts[key], local: value };
  }
  return { ...state, data, pending: [...pending.values()], conflicts };
}
// Pull never replaces a local edit. A differing remote revision becomes an explicit conflict.
export function receive(state: AccountState, records: RemoteRecord[], acknowledgements: { id: string; record: RemoteRecord }[] = []): AccountState {
  const pending = new Map(state.pending.map(op => [op.key, op]));
  const baseline = { ...state.baseline };
  const conflicts = { ...state.conflicts };
  for (const ack of acknowledgements) {
    const local = pending.get(ack.record.key);
    if (local?.id === ack.id) { pending.delete(ack.record.key); delete conflicts[ack.record.key]; }
    else if (local) pending.set(local.key, { ...local, baseRevision: ack.record.revision });
  }
  for (const record of [...acknowledgements.map(ack => ack.record), ...records]) {
    if ((baseline[record.key]?.revision ?? 0) > record.revision) continue;
    baseline[record.key] = record;
    const local = pending.get(record.key);
    if (local && local.baseRevision !== record.revision) {
      if (equal(local.value, record.value)) { pending.delete(record.key); delete conflicts[record.key]; }
      else conflicts[record.key] = { key: record.key, local: local.value, remote: record };
    }
  }
  const values = Object.fromEntries(Object.values(baseline).map(record => [record.key, record.value]));
  // Preserve default settings and untouched local values until the first upload completes.
  const visible = { ...flatten(state.data), ...values };
  for (const op of pending.values()) visible[op.key] = op.value;
  return { ...state, baseline, pending: [...pending.values()], conflicts, data: inflate(visible) };
}
export function resolve(state: AccountState, key: string, choice: 'local' | 'remote'): AccountState {
  const conflict = state.conflicts[key];
  if (!conflict) return state;
  const conflicts = { ...state.conflicts };
  delete conflicts[key];
  const pending = state.pending.filter(op => op.key !== key);
  if (choice === 'local') pending.push({ id: crypto.randomUUID(), key, value: conflict.local, baseRevision: conflict.remote.revision });
  const values = flatten(state.data);
  values[key] = choice === 'local' ? conflict.local : conflict.remote.value;
  return { ...state, pending, conflicts, data: inflate(values) };
}

// Bound request bytes as well as record count, so large notes cannot exceed the API body limit.
export function batchOperations(state: AccountState): Mutation[] {
  const batch: Mutation[] = []; let bytes = 100;
  for (const op of state.pending) {
    if (state.conflicts[op.key]) continue;
    const size = new TextEncoder().encode(JSON.stringify(op)).length + 1;
    if (batch.length && bytes + size > 900000) break;
    batch.push(op); bytes += size;
    if (batch.length === 40) break;
  }
  return batch;
}
