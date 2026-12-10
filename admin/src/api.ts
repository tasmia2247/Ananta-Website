import type { FieldErrors, Reference } from './types';

// Same-origin API client with CSRF header and friendly errors.
const csrf = () => document.cookie.split('; ').find((c) => c.startsWith('ananta_csrf='))?.split('=')[1];

/** JSON error body the server sends with non-2xx responses. */
export interface ApiErrorBody {
  error?: string;
  errors?: FieldErrors;
  code?: string;
  references?: Reference[];
  mfa?: boolean;
}

export class ApiError extends Error {
  status: number;
  errors: FieldErrors | null;
  code: string | null;
  references: Reference[] | null;
  mfa: boolean;

  constructor(status: number, body: ApiErrorBody | null) {
    super(body?.error || `Request failed (${status})`);
    this.status = status;
    this.errors = body?.errors || null;
    this.code = body?.code || null;
    this.references = body?.references || null;
    this.mfa = !!body?.mfa;
  }
}

export type AuthLostHandler = (err: ApiError) => void;
let onAuthLost: AuthLostHandler = () => {};
export const setAuthLostHandler = (fn: AuthLostHandler) => { onAuthLost = fn; };

export async function ensureCsrf() {
  if (!csrf()) await fetch('/api/auth/csrf', { credentials: 'same-origin' });
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiOptions {
  method?: HttpMethod;
  /** JSON body */
  body?: unknown;
  /** Multipart body (sent as-is) */
  form?: FormData;
  /** Return the raw Response instead of parsed JSON */
  raw?: boolean;
}

export async function api(path: string, opts: ApiOptions & { raw: true }): Promise<Response>;
export async function api<T = any>(path: string, opts?: ApiOptions): Promise<T>;
export async function api(path: string, { method = 'GET', body, form, raw }: ApiOptions = {}): Promise<unknown> {
  if (method !== 'GET') await ensureCsrf();
  const headers: Record<string, string> = {};
  if (method !== 'GET') headers['x-csrf-token'] = csrf() || '';
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(path, {
    method, headers, credentials: 'same-origin',
    body: form || (body !== undefined ? JSON.stringify(body) : undefined),
  });
  if (raw) return res;
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) {
    const err = new ApiError(res.status, data);
    if (res.status === 401 && !path.startsWith('/api/auth/login') && !path.startsWith('/api/auth/mfa')) onAuthLost(err);
    if (res.status === 403 && (err.code === 'password_change_required' || err.code === 'mfa_setup_required')) onAuthLost(err);
    throw err;
  }
  return data;
}

export const get = <T = any>(p: string) => api<T>(p);
export const post = <T = any>(p: string, body?: unknown) => api<T>(p, { method: 'POST', body: body ?? {} });
export const put = <T = any>(p: string, body?: unknown) => api<T>(p, { method: 'PUT', body });
export const patch = <T = any>(p: string, body?: unknown) => api<T>(p, { method: 'PATCH', body });
export const del = <T = any>(p: string) => api<T>(p, { method: 'DELETE' });

export type QueryValue = string | number | boolean | null | undefined;

export const qs = (o: Record<string, QueryValue>) => {
  const s = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') s.set(k, String(v)); });
  const str = s.toString();
  return str ? `?${str}` : '';
};

export const download = (path: string) => { window.location.href = path; };

export const fmtDate = (d: string | number | Date | null | undefined, withTime = false) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });
};

export const timeAgo = (d: string | number | Date | null | undefined) => {
  const s = (Date.now() - new Date(d as string | number | Date).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return fmtDate(d);
};

export const bytes = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
