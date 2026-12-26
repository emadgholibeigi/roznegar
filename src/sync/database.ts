import type { AccountState } from './model';
export interface Session { user: { id: string; phone: string; name: string }; token: string; expiresAt: string }
let opened: Promise<IDBDatabase> | undefined;
function database(): Promise<IDBDatabase> {
  return opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('roznegar-cloud-v1', 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('accounts'); request.result.createObjectStore('session'); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('حافظهٔ دستگاه در دسترس نیست. فضای خالی دستگاه را بررسی کنید.'));
    request.onblocked = () => reject(new Error('برای به‌روزرسانی حافظه، پنجره‌های دیگر روزنگار را ببندید.'));
  });
}
async function read<T>(store: string, key: string): Promise<T | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const request = tx.objectStore(store).get(key);
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
  });
}
async function write(store: string, key: string, value: unknown): Promise<void> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    if (value === null) tx.objectStore(store).delete(key); else tx.objectStore(store).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(new Error('ذخیرهٔ محلی انجام نشد؛ فضای خالی دستگاه را بررسی کنید.'));
  });
}
export const loadAccount = (id: string) => read<AccountState>('accounts', id);
export const saveAccount = (id: string, state: AccountState) => write('accounts', id, state);
export const loadSession = () => read<Session>('session', 'current');
export const saveSession = (session: Session | null) => write('session', 'current', session);
