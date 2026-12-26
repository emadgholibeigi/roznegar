import type { Session } from './database';
export const API_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
export class ApiError extends Error {
  constructor(message: string, public status: number, public retryAfter = 0) { super(message); }
}
export function normalizePhone(phone: string): string {
  return phone.trim().replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[\s()-]/g, '').replace(/^(\+98|0098|98)(9\d{9})$/, '0$2');
}
export async function request<T>(route: string, options: { token?: string; body?: unknown; signal?: AbortSignal; query?: Record<string, string> } = {}): Promise<T> {
  if (!API_URL) throw new ApiError('نشانی سرور هنوز تنظیم نشده است.', 503);
  const base = new URL(API_URL);
  if (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname)) throw new ApiError('اتصال سرور باید امن باشد.', 400);
  base.searchParams.set('route', route);
  for (const [key, value] of Object.entries(options.query ?? {})) base.searchParams.set(key, value);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  options.signal?.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, 15000);
  try {
  const response = await fetch(base, {
    method: options.body === undefined ? 'GET' : 'POST',
    headers: { ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}), ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: controller.signal,
    cache: 'no-store', credentials: 'omit',
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(result.message || 'ارتباط با سرور برقرار نشد.', response.status, Number(response.headers.get('Retry-After')) || 0);
  return result as T;
  } finally { clearTimeout(timeout); options.signal?.removeEventListener('abort', cancel); }
}
export const authenticate = (mode: 'login' | 'register', phone: string, password: string, name: string) => request<Session>(`auth/${mode}`, { body: { phone: normalizePhone(phone), password, name } });
