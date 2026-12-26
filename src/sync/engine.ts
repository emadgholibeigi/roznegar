import type { AppData } from '../types/app';
import type { Session } from './database';
import { loadAccount, saveAccount } from './database';
import { ApiError, request } from './api';
import { batchOperations, edit, newState, receive, resolve, type AccountState, type RemoteRecord } from './model';

export interface SyncSnapshot { account: AccountState; phase: 'idle' | 'syncing' | 'offline' | 'error' | 'expired'; error: string | null; saving: boolean }
interface Page { records: RemoteRecord[]; cursor: number; hasMore: boolean }
interface Push { accepted: { id: string; record: RemoteRecord }[]; conflicts: RemoteRecord[] }
export class SyncEngine {
  private listeners = new Set<() => void>();
  private work: Promise<void> = Promise.resolve();
  private active?: Promise<void>;
  private timer?: ReturnType<typeof setTimeout>;
  private interval?: ReturnType<typeof setInterval>;
  private abort = new AbortController();
  private closed = false;
  private failures = 0;
  private retryAt = 0;
  private serverRetryAt = 0;
  private blocked = false;
  private release?: () => void;
  private view: SyncSnapshot;
  private writes = 0;
  private constructor(public readonly session: Session, account: AccountState) {
    this.view = { account, phase: navigator.onLine ? 'idle' : 'offline', error: null, saving: false };
  }
  static open(session: Session): Promise<SyncEngine> {
    return new Promise((ready, fail) => {
      if (!navigator.locks) { fail(new Error('برای ذخیرهٔ امن اطلاعات، WebView یا مرورگر دستگاه را به‌روز کنید.')); return; }
      navigator.locks.request(`roznegar-account-${session.user.id}`, { ifAvailable: true }, async lock => {
        if (!lock) { fail(new Error('این حساب در پنجرهٔ دیگری باز است. ابتدا آن پنجره را ببندید.')); return; }
        try {
          const state = await loadAccount(session.user.id) ?? newState(session.user.name);
          const engine = new SyncEngine(session, state);
          await new Promise<void>(release => { engine.release = release; ready(engine); });
        } catch (error) { fail(error); }
      }).catch(fail);
    });
  }
  snapshot = () => this.view;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private emit(patch: Partial<SyncSnapshot>) {
    this.view = { ...this.view, ...patch };
    for (const listener of this.listeners) listener();
  }
  private change(transform: (state: AccountState) => AccountState): Promise<void> {
    if (this.closed) return Promise.resolve();
    const task = this.work.then(async () => {
      const next = transform(this.view.account);
      await saveAccount(this.session.user.id, next);
      this.emit({ account: next });
    });
    this.work = task.catch(error => { this.emit({ phase: 'error', error: error instanceof Error ? error.message : 'ذخیرهٔ محلی انجام نشد.' }); });
    return task;
  }
  update = (action: AppData | ((prev: AppData) => AppData)) => {
    if (this.closed) return;
    this.writes++;
    this.emit({ saving: true });
    void this.change(state => edit(state, typeof action === 'function' ? action(state.data) : action))
      .then(() => { this.blocked = false; this.schedule(300); })
      .catch(() => {})
      .finally(() => { this.writes--; this.emit({ saving: this.writes > 0 }); });
  };
  resolveConflict = (key: string, choice: 'local' | 'remote') => {
    void this.change(state => resolve(state, key, choice)).then(() => this.schedule(0)).catch(() => {});
  };
  private schedule(delay: number) {
    if (this.closed || this.blocked || this.view.phase === 'expired') return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { void this.sync(false); }, Math.max(delay, this.retryAt - Date.now()));
  }
  private wake = () => { if (document.visibilityState === 'visible' && navigator.onLine) this.schedule(0); };
  private online = () => {
    // A restored connection should not wait for an old network backoff; server Retry-After still applies.
    this.retryAt = this.serverRetryAt;
    this.failures = 0;
    this.wake();
  };
  private offline = () => {
    this.abort.abort();
    this.abort = new AbortController();
    this.emit({ phase: 'offline' });
  };
  start() {
    window.addEventListener('online', this.online);
    window.addEventListener('offline', this.offline);
    document.addEventListener('visibilitychange', this.wake);
    this.interval = setInterval(this.wake, 15000);
    this.schedule(0);
  }
  private async pull(): Promise<void> {
    let more = true;
    while (more && !this.closed) {
      const page = await request<Page>('sync/pull', { token: this.session.token, signal: this.abort.signal, query: { cursor: String(this.view.account.cursor) } });
      await this.change(state => ({ ...receive(state, page.records), cursor: page.cursor }));
      more = page.hasMore;
    }
  }
  sync = (manual = true): Promise<void> => {
    if (this.closed || this.view.phase === 'expired') return Promise.resolve();
    if (manual) this.blocked = false;
    if (Date.now() < this.retryAt) { this.schedule(this.retryAt - Date.now()); return Promise.resolve(); }
    if (this.active) return this.active;
    if (!navigator.onLine) { this.emit({ phase: 'offline' }); return Promise.resolve(); }
    this.active = this.run().finally(() => { this.active = undefined; });
    return this.active;
  };
  private async run() {
    this.emit({ phase: 'syncing', error: null });
    try {
      await this.work;
      await this.pull();
      let batches = 0;
      while (!this.closed && batches++ < 20) {
        await this.work;
        const state = this.view.account;
        const operations = batchOperations(state);
        if (!operations.length) break;
        const response = await request<Push>('sync/push', { token: this.session.token, signal: this.abort.signal, body: { operations } });
        await this.change(latest => receive(latest, response.conflicts, response.accepted));
      }
      await this.pull();
      await this.change(state => ({ ...state, lastSyncedAt: new Date().toISOString() }));
      this.failures = 0;
      this.retryAt = 0;
      this.serverRetryAt = 0;
      this.emit({ phase: 'idle', error: null });
      if (this.view.account.pending.some(op => !this.view.account.conflicts[op.key])) this.schedule(300);
    } catch (error) {
      if (this.closed) return;
      const expired = error instanceof ApiError && error.status === 401;
      this.emit({ phase: expired ? 'expired' : navigator.onLine ? 'error' : 'offline', error: expired ? 'برای ادامهٔ همگام‌سازی دوباره وارد حساب شوید؛ اطلاعات محلی محفوظ است.' : error instanceof Error ? error.message : 'همگام‌سازی انجام نشد.' });
      this.blocked = error instanceof ApiError && [400, 403, 409, 413, 415, 422].includes(error.status);
      if (!expired && !this.blocked) {
        const retryAfter = error instanceof ApiError ? error.retryAfter * 1000 : 0;
        this.serverRetryAt = retryAfter ? Date.now() + retryAfter : 0;
        const delay = Math.max(retryAfter, Math.min(60000, 1000 * 2 ** Math.min(this.failures++, 6))) + Math.random() * 1000;
        this.retryAt = Date.now() + delay;
        this.schedule(delay);
      }
    }
  }
  async close() {
    this.closed = true;
    this.abort.abort();
    clearTimeout(this.timer);
    clearInterval(this.interval);
    window.removeEventListener('online', this.online);
    window.removeEventListener('offline', this.offline);
    document.removeEventListener('visibilitychange', this.wake);
    await this.work;
    this.release?.();
  }
}
