import { useState, type FormEvent } from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { authenticate, API_URL, normalizePhone } from '../sync/api';
import type { Session } from '../sync/database';
export function AuthView({ onSuccess, message }: { onSuccess: (session: Session) => Promise<void>; message?: string }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!/^09\d{9}$/.test(normalizePhone(phone))) { setError('شماره موبایل را درست وارد کنید.'); return; }
    if (password.length < 8 || new TextEncoder().encode(password).length > 72) { setError('رمز باید حداقل ۸ نویسه و حداکثر ۷۲ بایت باشد.'); return; }
    if (mode === 'register' && password !== confirmation) { setError('رمز و تکرار آن یکسان نیستند.'); return; }
    setBusy(true);
    try { await onSuccess(await authenticate(mode, phone, password, name.trim())); setPassword(''); setConfirmation(''); }
    catch (error) { setError(error instanceof Error ? error.message : 'ارتباط با سرور برقرار نشد.'); }
    finally { setBusy(false); }
  }
  const input = 'min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white';
  return (
    <div dir="rtl" className="flex min-h-dvh flex-col items-center justify-center px-5 py-10 text-slate-900 dark:text-slate-100">
      <main className="surface-3d w-full max-w-sm space-y-6 rounded-3xl p-6">
        <div><h1 className="text-2xl font-extrabold">روزنگار</h1><p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">برنامهٔ روزانه‌ات، همیشه همراهت؛ روی گوشی و در حساب شخصی.</p></div>
        <div className="flex gap-2" role="group" aria-label="ورود یا ساخت حساب">
          {(['login', 'register'] as const).map(item => <button key={item} type="button" disabled={busy} aria-pressed={mode === item} onClick={() => { setMode(item); setError(''); }} className={`min-h-11 flex-1 rounded-xl text-sm font-bold ${mode === item ? 'keycap-active-3d' : 'btn-3d-secondary'}`}>{item === 'login' ? 'ورود' : 'ساخت حساب'}</button>)}
        </div>
        <form onSubmit={submit} className="space-y-4">
          {mode === 'register' && <label className="block space-y-1 text-xs"><span>نام شما</span><input className={input} value={name} onChange={event => setName(event.target.value)} autoComplete="name" maxLength={100} required /></label>}
          <label className="block space-y-1 text-xs"><span>شماره موبایل</span><input className={input} dir="ltr" type="tel" inputMode="tel" autoComplete="tel" placeholder="09123456789" value={phone} onChange={event => setPhone(event.target.value)} maxLength={20} required /></label>
          <label className="block space-y-1 text-xs"><span>رمز عبور</span><input className={input} type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} minLength={8} required /></label>
          {mode === 'register' && <label className="block space-y-1 text-xs"><span>تکرار رمز عبور</span><input className={input} type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} minLength={8} required /></label>}
          {(error || message) && <p role="alert" className="text-xs leading-6 text-rose-600 dark:text-rose-400">{error || message}</p>}
          {!API_URL && <p role="alert" className="text-xs leading-6 text-amber-700">نشانی سرور برای این نسخه تنظیم نشده است.</p>}
          <button type="submit" disabled={busy || !API_URL} className="btn-3d-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-50">{mode === 'login' ? <LogIn size={18} /> : <UserPlus size={18} />}{busy ? 'در حال اتصال…' : mode === 'login' ? 'ورود به روزنگار' : 'ساخت حساب و شروع'}</button>
        </form>
        <p className="text-[11px] leading-6 text-slate-500">پس از اولین ورود، بدون اینترنت هم می‌توانید از برنامه استفاده کنید. تغییرات با اتصال اینترنت همگام می‌شوند.</p>
      </main>
      <footer className="mt-6 text-center text-[10px] text-slate-500">توسعه <a href="https://exxastudio.ir" dir="ltr" className="inline-block">exxastudio.ir</a></footer>
    </div>
  );
}
