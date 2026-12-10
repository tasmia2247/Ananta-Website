// Same-origin API client with CSRF header and friendly errors.
const csrf = () => document.cookie.split('; ').find((c) => c.startsWith('ananta_csrf='))?.split('=')[1];

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `Request failed (${status})`);
    this.status = status;
    this.errors = body?.errors || null;
    this.code = body?.code || null;
    this.references = body?.references || null;
    this.mfa = !!body?.mfa;
  }
}

let onAuthLost = () => {};
export const setAuthLostHandler = (fn) => { onAuthLost = fn; };

export async function ensureCsrf() {
  if (!csrf()) await fetch('/api/auth/csrf', { credentials: 'same-origin' });
}

export async function api(path, { method = 'GET', body, form, raw } = {}) {
  if (method !== 'GET') await ensureCsrf();
  const headers = {};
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

export const get = (p) => api(p);
export const post = (p, body) => api(p, { method: 'POST', body: body ?? {} });
export const put = (p, body) => api(p, { method: 'PUT', body });
export const patch = (p, body) => api(p, { method: 'PATCH', body });
export const del = (p) => api(p, { method: 'DELETE' });

export const qs = (o) => {
  const s = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') s.set(k, v); });
  const str = s.toString();
  return str ? `?${str}` : '';
};

export const download = (path) => { window.location.href = path; };

export const fmtDate = (d, withTime = false) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });
};

export const timeAgo = (d) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return fmtDate(d);
};

export const bytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
