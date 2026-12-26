import { lazy, Suspense, useEffect, useRef, useState } from 'react';
const App = lazy(() => import('../App'));
import { AuthView } from './AuthView';
import { SyncEngine } from '../sync/engine';
import { loadSession, saveSession, type Session } from '../sync/database';
import { request } from '../sync/api';

export function SessionGate() {
  const [engine, setEngine] = useState<SyncEngine | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const active = useRef<SyncEngine | null>(null);
  const mounted = useRef(true);
  async function activate(session: Session, persist = true) {
    setLoading(true); setError('');
    const old = active.current;
    if (old) { await old.close(); active.current = null; setEngine(null); }
    try {
      if (persist) await saveSession(session);
      const next = await SyncEngine.open(session);
      if (!mounted.current) { await next.close(); return; }
      active.current = next; setEngine(next); next.start();
    } catch (error) { setError(error instanceof Error ? error.message : 'باز کردن اطلاعات حساب انجام نشد.'); }
    finally { if (mounted.current) setLoading(false); }
  }
  useEffect(() => {
    mounted.current = true;
    void loadSession().then(async session => { if (!mounted.current) return; if (session) await activate(session, false); else setLoading(false); }).catch(error => { setError(String(error)); setLoading(false); });
    return () => { mounted.current = false; void active.current?.close(); };
  }, []);
  async function logout() {
    const current = active.current;
    await current?.close();
    await saveSession(null);
    active.current = null; setEngine(null); setError('');
    // Remote revocation is best effort when offline; local account data/outbox stay isolated for the next login.
    if (current && navigator.onLine) void request('auth/logout', { token: current.session.token, body: {} }).catch(() => {});
  }
  if (loading) return <div dir="rtl" role="status" className="flex min-h-dvh items-center justify-center p-8 text-sm text-slate-500">در حال باز کردن روزنگار…</div>;
  if (!engine) return <AuthView onSuccess={activate} message={error} />;
  return <Suspense fallback={<div role="status" className="p-8 text-center text-sm">در حال بارگذاری برنامه…</div>}><App key={engine.session.token} engine={engine} onLogout={logout} onSession={activate} /></Suspense>;
}
