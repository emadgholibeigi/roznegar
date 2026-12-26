import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { Cloud, CloudOff, RefreshCw, LogOut } from 'lucide-react';
import type { SyncEngine } from '../sync/engine';
import type { Session } from '../sync/database';
import { request } from '../sync/api';
import { STORAGE_KEY, loadAppData } from '../utils/storage';

const labels = { idle: 'همگام‌سازی فعال', syncing: 'در حال همگام‌سازی…', offline: 'آفلاین؛ تغییرات روی دستگاه ذخیره می‌شوند', error: 'همگام‌سازی نیاز به بررسی دارد', expired: 'ورود دوباره لازم است' };
export function AccountPanel({ engine, onLogout, onSession }: { engine: SyncEngine; onLogout: () => Promise<void>; onSession: (session: Session) => Promise<void> }) {
  const { account, phase, error, saving } = useSyncExternalStore(engine.subscribe, engine.snapshot);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [conflictOpen, setConflictOpen] = useState<string | null>(null);
  const conflicts = Object.values(account.conflicts);
  async function password(event: FormEvent) {
    event.preventDefault(); setNotice('');
    if (next !== confirm || next.length < 8 || new TextEncoder().encode(next).length > 72) { setNotice('رمز جدید و تکرارش باید یکسان و حداقل ۸ نویسه باشند (حداکثر ۷۲ بایت).'); return; }
    setBusy(true);
    try { const session = await request<Session>('auth/password', { token: engine.session.token, body: { currentPassword: current, newPassword: next } }); await onSession(session); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'تغییر رمز انجام نشد.'); }
    finally { setBusy(false); setCurrent(''); setNext(''); setConfirm(''); }
  }
  const input = 'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800';
  return <section className="surface-3d space-y-5 rounded-3xl p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold">حساب و همگام‌سازی</h2><p dir="ltr" className="mt-1 text-right text-sm tabular-nums">{engine.session.user.phone}</p></div><button type="button" disabled={busy || saving} onClick={() => { setBusy(true); void onLogout().catch(e => setNotice(String(e))).finally(() => setBusy(false)); }} className="btn-3d-secondary flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs"><LogOut size={15} />{phase === 'expired' ? 'ورود مجدد' : 'خروج از حساب'}</button></div>
    <div role="status" className="space-y-2 text-xs leading-6"><p className="flex items-center gap-2">{phase === 'offline' ? <CloudOff size={17} /> : <Cloud size={17} />}{saving ? 'در حال ذخیره روی دستگاه…' : labels[phase]}</p><p>{account.pending.length ? `${account.pending.length} تغییر در صف ارسال` : 'تغییر ارسال‌نشده‌ای در صف نیست.'}</p>{account.lastSyncedAt && <p className="text-slate-500">آخرین اتصال موفق: {new Date(account.lastSyncedAt).toLocaleString('fa-IR')}</p>}{error && <p className="text-rose-600 dark:text-rose-400">{error}</p>}</div>
    <button type="button" disabled={phase === 'syncing' || phase === 'expired'} onClick={() => void engine.sync()} className="btn-3d-secondary flex min-h-11 items-center gap-2 rounded-xl px-4 text-xs disabled:opacity-50"><RefreshCw size={15} className={phase === 'syncing' ? 'animate-spin' : ''} />همگام‌سازی اکنون</button>
    {conflicts.length > 0 && <div className="space-y-3 rounded-xl border border-amber-300 p-3"><h3 className="text-sm font-bold">تغییر هم‌زمان در دو دستگاه ({conflicts.length})</h3><p className="text-xs leading-6">هر دو نسخه نگه داشته شده‌اند. نسخه‌ای را که می‌خواهید باقی بماند انتخاب کنید.</p>{conflicts.map(conflict => <div key={conflict.key} className="space-y-2 border-t border-amber-200 pt-2"><button className="break-all text-xs underline" onClick={() => setConflictOpen(conflictOpen === conflict.key ? null : conflict.key)} dir="ltr">{conflict.key}</button>{conflictOpen === conflict.key && <div className="grid gap-3 sm:grid-cols-2"><div><h4 className="text-xs font-bold">این دستگاه</h4><pre dir="ltr" className="max-h-52 overflow-auto whitespace-pre-wrap break-all p-2 text-[10px]">{conflict.local === null ? 'حذف شده' : JSON.stringify(conflict.local, null, 2)}</pre></div><div><h4 className="text-xs font-bold">سرور</h4><pre dir="ltr" className="max-h-52 overflow-auto whitespace-pre-wrap break-all p-2 text-[10px]">{conflict.remote.value === null ? 'حذف شده' : JSON.stringify(conflict.remote.value, null, 2)}</pre></div></div>}<div className="flex gap-2"><button type="button" onClick={() => engine.resolveConflict(conflict.key, 'local')} className="btn-3d-secondary min-h-11 rounded-lg px-3 text-xs">نگه‌داشتن این دستگاه</button><button type="button" onClick={() => engine.resolveConflict(conflict.key, 'remote')} className="btn-3d-secondary min-h-11 rounded-lg px-3 text-xs">دریافت نسخهٔ سرور</button></div></div>)}</div>}
    {localStorage.getItem(STORAGE_KEY) && <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-700"><button type="button" onClick={() => setImportOpen(!importOpen)} className="btn-3d-secondary min-h-11 rounded-xl px-3 text-xs">انتقال اطلاعات نسخهٔ قبلی</button>{importOpen && <div className="space-y-2"><p className="text-xs leading-6">اطلاعات قدیمی همین دستگاه جایگزین اطلاعات این حساب می‌شود و به سرور ارسال خواهد شد. پیش از انتقال، از بخش پایین فایل پشتیبان بگیرید.</p><button type="button" onClick={() => { engine.update(loadAppData()); setImportOpen(false); }} className="btn-3d-primary min-h-11 rounded-xl px-3 text-xs">تأیید جایگزینی و انتقال به این حساب</button></div>}</div>}
    <details className="border-t border-slate-200 pt-4 dark:border-slate-700"><summary className="cursor-pointer text-sm font-semibold">تغییر رمز عبور</summary><form onSubmit={password} className="mt-4 space-y-3"><label className="block space-y-1 text-xs"><span>رمز فعلی</span><input className={input} type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} required /></label><label className="block space-y-1 text-xs"><span>رمز جدید</span><input className={input} type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} minLength={8} required /></label><label className="block space-y-1 text-xs"><span>تکرار رمز جدید</span><input className={input} type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} minLength={8} required /></label><button disabled={busy} className="btn-3d-primary min-h-11 rounded-xl px-4 text-xs">{busy ? 'در حال ذخیره…' : 'ذخیرهٔ رمز جدید'}</button><p className="text-xs leading-6 text-slate-500">پس از تغییر رمز، نشست‌های دستگاه‌های دیگر بسته می‌شوند.</p></form></details>
    {notice && <p role="alert" className="text-xs leading-6 text-rose-600">{notice}</p>}
  </section>;
}
export function SyncIndicator({ engine, onClick }: { engine: SyncEngine; onClick: () => void }) {
  const { account, phase, saving } = useSyncExternalStore(engine.subscribe, engine.snapshot);
  const conflict = Object.keys(account.conflicts).length;
  const label = conflict ? `${conflict} تغییر هم‌زمان نیاز به انتخاب دارد` : saving ? 'در حال ذخیرهٔ محلی…' : phase === 'idle' ? account.pending.length ? `${account.pending.length} تغییر در صف` : 'اطلاعات همگام است' : labels[phase];
  return <button type="button" onClick={onClick} aria-label={`وضعیت حساب: ${label}`} className={`mx-auto mt-2 flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-[11px] ${conflict || phase === 'expired' || phase === 'error' ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}`}>{phase === 'syncing' ? <RefreshCw size={12} className="animate-spin" /> : phase === 'offline' ? <CloudOff size={12} /> : <Cloud size={12} />}{label}</button>;
}
