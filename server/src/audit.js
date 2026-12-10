import { q } from './db.js';
import { ipOf } from './security.js';

const SECRET_KEYS = /password|secret|token|smtp_pass|mfa/i;

function scrub(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const out = Array.isArray(obj) ? [] : {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = SECRET_KEYS.test(k) ? '[redacted]' : v;
  }
  return out;
}

/** Append an audit record. Never throws: auditing must not break the request. */
export async function audit(req, action, module, recordId = null, { before = null, after = null, summary = null, user = null } = {}) {
  const u = user || req?.user || null;
  try {
    await q(
      `INSERT INTO audit_logs (user_id, user_email, action, module, record_id, summary, before, after, ip, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [u?.id || null, u?.email || null, action, module, recordId == null ? null : String(recordId), summary,
        before ? JSON.stringify(scrub(before)) : null, after ? JSON.stringify(scrub(after)) : null,
        req ? ipOf(req) : null, req?.get?.('user-agent')?.slice(0, 300) || null],
    );
  } catch (e) {
    console.error('[audit] failed to write', e.message);
  }
}
