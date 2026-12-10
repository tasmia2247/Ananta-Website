import { Router } from 'express';
import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { ident, many, one, q, tx } from '../db.ts';
import { MODULES, ACTIONS } from '../modules.ts';
import { can, passwordProblems, requirePerm, tempPassword } from '../security.ts';
import { audit } from '../audit.ts';
import { plain } from '../validate.ts';
import { bustSettings } from '../settings.ts';
import { revalidate } from '../notify.ts';
import { moduleMeta } from '../crud.ts';
import type { AuthUser, Row } from '../types.ts';

/** Query-string style filters (req.query plus server-added keys). */
type Filters = Record<string, unknown>;

interface Dashboard {
  counts: Row[];
  pendingApproval: Row[];
  expiring: Row[];
  reviewsDue: Row[];
  enquiries: Row | null;
  activity: Row[];
  recent: Row[];
  health: Row | null;
}

export const systemRouter = Router();

const csvEsc = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const sendCsv = (res: Response, name: string, cols: string[], rows: Row[]) => {
  res.setHeader('content-type', 'text/csv; charset=utf-8');
  res.setHeader('content-disposition', `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`﻿${[cols.join(','), ...rows.map((r) => cols.map((c) => csvEsc(r[c])).join(','))].join('\n')}`);
};

// ── Meta: modules the user can see + system screens ────────────────────────
systemRouter.get('/meta', async (req: Request, res: Response) => {
  const u = req.user;
  res.json({
    modules: moduleMeta(u),
    system: {
      dashboard: true,
      media: can(u, 'media', 'view'),
      enquiries: can(u, 'enquiries', 'view'),
      users: can(u, 'users', 'view'),
      roles: can(u, 'roles', 'view'),
      audit: can(u, 'audit', 'view'),
      settings: can(u, 'settings', 'view'),
    },
    can: Object.fromEntries(['media', 'enquiries', 'users', 'roles', 'audit', 'settings'].map((k) => [k, Object.fromEntries(ACTIONS.map((a) => [a, can(u, k, a)]))])),
  });
});

// ── Dashboard ──────────────────────────────────────────────────────────────
systemRouter.get('/dashboard', async (req: Request, res: Response) => {
  const u = req.user;
  const visible = MODULES.filter((m) => can(u, m.key, 'view'));
  const counts = await Promise.all(visible.map(async (m) => {
    const rows = await many(`SELECT status, count(*)::int n FROM ${ident(m.table)} GROUP BY status`);
    return { key: m.key, label: m.label, group: m.group, ...Object.fromEntries(rows.map((r) => [r.status, r.n])) };
  }));
  const pendingApproval: Row[] = [];
  for (const m of visible) {
    const rows = await many(`SELECT id, ${ident(m.titleField)} AS title, updated_at FROM ${ident(m.table)} WHERE status='pending' ORDER BY updated_at DESC LIMIT 5`);
    rows.forEach((r) => pendingApproval.push({ module: m.key, label: m.singular, ...r }));
  }
  const days = Math.min(Number(req.query.days) || 30, 365);
  const out: Dashboard = {
    counts,
    pendingApproval: pendingApproval.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 10),
    expiring: can(u, 'certifications', 'view') ? await many(`SELECT id, name, expiry_date, status FROM certifications WHERE expiry_date IS NOT NULL AND expiry_date <= current_date + 90 AND status <> 'archived' ORDER BY expiry_date LIMIT 10`) : [],
    reviewsDue: [],
    enquiries: null,
    activity: can(u, 'audit', 'view') ? await many(`SELECT id, user_email, action, module, record_id, summary, created_at FROM audit_logs WHERE created_at > now() - ($1 || ' days')::interval ORDER BY id DESC LIMIT 12`, [days]) : [],
    recent: [],
    health: null,
  };
  for (const m of visible) {
    const r = await many(`SELECT id, ${ident(m.titleField)} AS title, review_date FROM ${ident(m.table)} WHERE review_date IS NOT NULL AND review_date <= current_date + 14 AND status='published' LIMIT 5`);
    r.forEach((x) => out.reviewsDue.push({ module: m.key, label: m.singular, ...x }));
    const recent = await many(`SELECT id, ${ident(m.titleField)} AS title, status, updated_at FROM ${ident(m.table)} ORDER BY updated_at DESC LIMIT 3`);
    recent.forEach((x) => out.recent.push({ module: m.key, label: m.singular, ...x }));
  }
  out.recent = out.recent.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 8);
  if (can(u, 'enquiries', 'view')) {
    out.enquiries = await one(`SELECT count(*) FILTER (WHERE status='new')::int AS new, count(*) FILTER (WHERE status IN ('assigned','in_progress'))::int AS open,
      count(*) FILTER (WHERE created_at > now() - ($1 || ' days')::interval)::int AS period FROM enquiries WHERE status <> 'spam'`, [days]);
    out.enquiries!.byType = await many(`SELECT type, count(*)::int n FROM enquiries WHERE created_at > now() - ($1 || ' days')::interval AND status <> 'spam' GROUP BY type`, [days]);
  }
  if (can(u, 'settings', 'view')) {
    out.health = await one(`SELECT (SELECT count(*)::int FROM email_outbox WHERE status='failed') AS failed_emails,
      (SELECT count(*)::int FROM email_outbox WHERE status='queued') AS queued_emails,
      (SELECT count(*)::int FROM audit_logs WHERE action IN ('login_failed','account_locked') AND created_at > now() - interval '24 hours') AS failed_logins_24h`);
  }
  res.json(out);
});

// ── Enquiry inbox ──────────────────────────────────────────────────────────
const ENQ_STATUSES = ['new', 'assigned', 'in_progress', 'replied', 'closed', 'spam'];

function enquiryWhere(qs: Filters) {
  const where: string[] = []; const params: unknown[] = [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  if (qs.status && qs.status !== 'all') where.push(`e.status = ${p(qs.status)}`);
  else if (!qs.status) where.push(`e.status <> 'spam'`);
  if (qs.type) where.push(`e.type = ${p(qs.type)}`);
  if (qs.assigned === 'me' && qs._uid) where.push(`e.assigned_to = ${p(qs._uid)}`);
  else if (qs.assigned) where.push(`e.assigned_to = ${p(Number(qs.assigned))}`);
  if (qs.from) where.push(`e.created_at >= ${p(qs.from)}::date`);
  if (qs.to) where.push(`e.created_at < (${p(qs.to)}::date + 1)`);
  if (qs.q) where.push(`concat_ws(' ', e.name, e.email, e.company, e.subject, e.message) ILIKE ${p(`%${String(qs.q).slice(0, 100)}%`)}`);
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

systemRouter.get('/enquiries', requirePerm('enquiries', 'view'), async (req: Request, res: Response) => {
  const { sql, params } = enquiryWhere({ ...req.query, _uid: req.user!.id });
  const size = Math.min(Number(req.query.pageSize) || 25, 100);
  const off = (Math.max(Number(req.query.page) || 1, 1) - 1) * size;
  const [items, total, counts] = await Promise.all([
    many(`SELECT e.id, e.type, e.name, e.company, e.email, e.subject, e.status, e.created_at, e.email_status, u.name AS assigned_name
          FROM enquiries e LEFT JOIN users u ON u.id = e.assigned_to ${sql} ORDER BY e.created_at DESC LIMIT ${size} OFFSET ${off}`, params),
    one(`SELECT count(*)::int n FROM enquiries e ${sql}`, params),
    many(`SELECT status, count(*)::int n FROM enquiries GROUP BY status`),
  ]);
  res.json({ items, total: total!.n, page: Number(req.query.page) || 1, pageSize: size, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) });
});

systemRouter.get('/enquiries/export.csv', requirePerm('enquiries', 'export'), async (req: Request, res: Response) => {
  const { sql, params } = enquiryWhere({ ...req.query, _uid: req.user!.id });
  const rows = await many(`SELECT e.*, u.name AS assigned_name FROM enquiries e LEFT JOIN users u ON u.id = e.assigned_to ${sql} ORDER BY e.created_at DESC`, params);
  await audit(req, 'export', 'enquiries', null, { summary: `${rows.length} enquiries exported (${JSON.stringify(req.query).slice(0, 200)})` });
  sendCsv(res, 'enquiries', ['id', 'created_at', 'type', 'status', 'assigned_name', 'name', 'company', 'country', 'email', 'phone', 'subject', 'product_interest', 'estimated_requirement', 'material_category', 'position', 'message'], rows);
});

systemRouter.get('/enquiries/:id', requirePerm('enquiries', 'view'), async (req: Request, res: Response) => {
  const item = await one(`SELECT e.*, u.name AS assigned_name, m.original_name AS cv_name FROM enquiries e
    LEFT JOIN users u ON u.id=e.assigned_to LEFT JOIN media_assets m ON m.id=e.cv_media_id WHERE e.id=$1`, [Number(req.params.id)]);
  if (!item) return res.status(404).json({ error: 'Not found.' });
  const events = await many(`SELECT ev.*, u.name AS user_name FROM enquiry_events ev LEFT JOIN users u ON u.id=ev.user_id WHERE enquiry_id=$1 ORDER BY ev.created_at`, [item.id]);
  const assignees = await many(`SELECT u.id, u.name FROM users u JOIN roles r ON r.id=u.role_id WHERE u.status='active' ORDER BY u.name`);
  res.json({ item, events, assignees: assignees.filter(() => true) });
});

systemRouter.patch('/enquiries/:id', requirePerm('enquiries', 'edit'), async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const before = await one('SELECT * FROM enquiries WHERE id=$1', [id]);
  if (!before) return res.status(404).json({ error: 'Not found.' });
  const { status, assigned_to: assignedTo } = req.body || {};
  await tx(async (c) => {
    if (status && status !== before.status) {
      if (!ENQ_STATUSES.includes(status)) throw Object.assign(new Error('Unknown status'), { status: 400 });
      await c.query('UPDATE enquiries SET status=$2, updated_at=now() WHERE id=$1', [id, status]);
      await c.query(`INSERT INTO enquiry_events (enquiry_id, user_id, kind, from_value, to_value) VALUES ($1,$2,'status',$3,$4)`, [id, req.user!.id, before.status, status]);
    }
    if (assignedTo !== undefined && Number(assignedTo || 0) !== Number(before.assigned_to || 0)) {
      const to = assignedTo ? await one('SELECT id, name FROM users WHERE id=$1 AND status=\'active\'', [Number(assignedTo)]) : null;
      await c.query(`UPDATE enquiries SET assigned_to=$2, status=CASE WHEN status='new' AND $2::int IS NOT NULL THEN 'assigned' ELSE status END, updated_at=now() WHERE id=$1`, [id, to?.id || null]);
      await c.query(`INSERT INTO enquiry_events (enquiry_id, user_id, kind, from_value, to_value) VALUES ($1,$2,'assign',$3,$4)`, [id, req.user!.id, String(before.assigned_to || ''), to?.name || 'Unassigned']);
    }
  });
  const after = await one('SELECT * FROM enquiries WHERE id=$1', [id]);
  await audit(req, 'update', 'enquiries', id, { before: { status: before.status, assigned_to: before.assigned_to }, after: { status: after!.status, assigned_to: after!.assigned_to } });
  res.json({ item: after });
});

systemRouter.post('/enquiries/:id/notes', requirePerm('enquiries', 'edit'), async (req: Request<{ id: string }>, res: Response) => {
  const body = plain(req.body?.body || '').slice(0, 4000);
  if (!body) return res.status(422).json({ error: 'Write a note first.' });
  const row = await one(`INSERT INTO enquiry_events (enquiry_id, user_id, kind, body) VALUES ($1,$2,'note',$3) RETURNING *`, [Number(req.params.id), req.user!.id, body]);
  await audit(req, 'note', 'enquiries', req.params.id, { summary: 'Internal note added' });
  res.status(201).json({ item: row });
});

systemRouter.delete('/enquiries/:id', requirePerm('enquiries', 'delete'), async (req: Request, res: Response) => {
  const before = await one('SELECT * FROM enquiries WHERE id=$1', [Number(req.params.id)]);
  if (!before) return res.status(404).json({ error: 'Not found.' });
  await q('DELETE FROM enquiries WHERE id=$1', [before.id]);
  await audit(req, 'delete', 'enquiries', before.id, { before: { ...before, message: '[removed]' }, summary: `Enquiry from ${before.email}` });
  res.json({ ok: true });
});

// ── Users ──────────────────────────────────────────────────────────────────
const isSuper = (u: AuthUser) => !!u.permissions?.__all;

systemRouter.get('/users', requirePerm('users', 'view'), async (req: Request, res: Response) => {
  const items = await many(`SELECT u.id, u.name, u.email, u.status, u.last_login_at, u.mfa_enabled, u.locked_until, u.must_change_password, u.created_at,
    r.id AS role_id, r.label AS role_label, r.name AS role FROM users u JOIN roles r ON r.id=u.role_id ORDER BY u.name`);
  const roles = await many('SELECT id, name, label FROM roles ORDER BY id');
  res.json({ items, roles });
});

async function roleGuard(req: Request, roleId: unknown): Promise<string | null> {
  const role = await one('SELECT * FROM roles WHERE id=$1', [Number(roleId)]);
  if (!role) return 'Choose a role.';
  if (role.permissions?.__all && !isSuper(req.user!)) return 'Only a super administrator can grant super administrator access.';
  return null;
}

systemRouter.post('/users', requirePerm('users', 'create'), async (req: Request, res: Response) => {
  const name = plain(req.body?.name || '').slice(0, 120);
  const email = String(req.body?.email || '').trim().toLowerCase();
  const errors: Record<string, string> = {};
  if (!name) errors.name = 'Required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Enter a valid email.';
  const why = await roleGuard(req, req.body?.role_id);
  if (why) errors.role_id = why;
  if (Object.keys(errors).length) return res.status(422).json({ error: 'Please correct the highlighted fields.', errors });
  if (await one('SELECT 1 FROM users WHERE lower(email)=$1', [email])) return res.status(409).json({ error: 'A user with this email already exists.', errors: { email: 'Already in use.' } });
  const temp = tempPassword();
  const row = await one(`INSERT INTO users (name, email, password_hash, role_id, must_change_password, created_by) VALUES ($1,$2,$3,$4,true,$5) RETURNING id, name, email`,
    [name, email, await bcrypt.hash(temp, 12), Number(req.body.role_id), req.user!.id]);
  await audit(req, 'create', 'users', row!.id, { after: { name, email, role_id: req.body.role_id }, summary: `User ${email} created` });
  res.status(201).json({ item: row, tempPassword: temp });
});

systemRouter.put('/users/:id', requirePerm('users', 'edit'), async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const before = await one('SELECT u.*, r.permissions FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1', [id]);
  if (!before) return res.status(404).json({ error: 'Not found.' });
  if (before.permissions?.__all && !isSuper(req.user!)) return res.status(403).json({ error: 'Only a super administrator can change another super administrator.' });
  const name = req.body?.name !== undefined ? plain(req.body.name).slice(0, 120) : before.name;
  const status = ['active', 'inactive'].includes(req.body?.status) ? req.body.status : before.status;
  let roleId = before.role_id;
  if (req.body?.role_id && Number(req.body.role_id) !== before.role_id) {
    const why = await roleGuard(req, req.body.role_id);
    if (why) return res.status(403).json({ error: why });
    roleId = Number(req.body.role_id);
  }
  if (id === req.user!.id && (status !== 'active' || roleId !== before.role_id)) return res.status(400).json({ error: 'You cannot deactivate yourself or change your own role.' });
  if (before.permissions?.__all && (status !== 'active' || roleId !== before.role_id)) {
    const supers = await one(`SELECT count(*)::int n FROM users u JOIN roles r ON r.id=u.role_id WHERE (r.permissions->>'__all')::boolean AND u.status='active'`);
    if (supers!.n <= 1) return res.status(400).json({ error: 'At least one active super administrator is required.' });
  }
  await q('UPDATE users SET name=$2, status=$3, role_id=$4, updated_at=now() WHERE id=$1', [id, name, status, roleId]);
  if (status !== 'active') await q('UPDATE sessions SET revoked=true WHERE user_id=$1', [id]);
  await audit(req, roleId !== before.role_id ? 'permission_change' : 'update', 'users', id,
    { before: { name: before.name, status: before.status, role_id: before.role_id }, after: { name, status, role_id: roleId } });
  res.json({ ok: true });
});

systemRouter.post('/users/:id/reset', requirePerm('users', 'edit'), async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const u = await one('SELECT u.*, r.permissions FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1', [id]);
  if (!u) return res.status(404).json({ error: 'Not found.' });
  if (u.permissions?.__all && !isSuper(req.user!)) return res.status(403).json({ error: 'Only a super administrator can reset another super administrator.' });
  const what = req.body?.what || 'password';
  let temp = null;
  if (what === 'password') {
    temp = tempPassword();
    await q('UPDATE users SET password_hash=$2, must_change_password=true, failed_attempts=0, locked_until=NULL WHERE id=$1', [id, await bcrypt.hash(temp, 12)]);
  } else if (what === 'mfa') {
    await q('UPDATE users SET mfa_enabled=false, mfa_secret=NULL WHERE id=$1', [id]);
  } else if (what === 'unlock') {
    await q('UPDATE users SET failed_attempts=0, locked_until=NULL WHERE id=$1', [id]);
  }
  await q('UPDATE sessions SET revoked=true WHERE user_id=$1', [id]);
  await audit(req, `reset_${what}`, 'users', id, { summary: `${what} reset for ${u.email}` });
  res.json({ ok: true, tempPassword: temp });
});

// ── Roles ──────────────────────────────────────────────────────────────────
systemRouter.get('/roles', requirePerm('roles', 'view'), async (req: Request, res: Response) => {
  const items = await many(`SELECT r.*, (SELECT count(*)::int FROM users u WHERE u.role_id=r.id) AS users FROM roles r ORDER BY id`);
  const modules = [
    ...MODULES.map((m) => ({ key: m.key, label: m.label, group: m.group, restricted: !!m.restricted })),
    ...['media', 'enquiries', 'users', 'roles', 'audit', 'settings'].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1), group: 'System', restricted: k !== 'media' })),
  ];
  res.json({ items, modules, actions: ACTIONS });
});

function cleanPerms(p: unknown): Record<string, string[]> {
  const valid = new Set([...MODULES.map((m) => m.key), 'media', 'enquiries', 'users', 'roles', 'audit', 'settings', '*']);
  const out: Record<string, string[]> = {};
  for (const [k, v] of Object.entries((p || {}) as Record<string, unknown>)) {
    if (!valid.has(k) || !Array.isArray(v)) continue;
    out[k] = v.filter((a) => ACTIONS.includes(a));
  }
  return out;
}

systemRouter.post('/roles', requirePerm('roles', 'create'), async (req: Request, res: Response) => {
  const label = plain(req.body?.label || '').slice(0, 120);
  if (!label) return res.status(422).json({ error: 'Name the role.', errors: { label: 'Required.' } });
  const name = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 50);
  const row = await one('INSERT INTO roles (name, label, description, permissions) VALUES ($1,$2,$3,$4) RETURNING *',
    [name, label, plain(req.body.description || '').slice(0, 300), JSON.stringify(cleanPerms(req.body.permissions))]).catch((e) => { if (e.code === '23505') return null; throw e; });
  if (!row) return res.status(409).json({ error: 'A role with that name exists.' });
  await audit(req, 'permission_change', 'roles', row.id, { after: row, summary: `Role ${label} created` });
  res.status(201).json({ item: row });
});

systemRouter.put('/roles/:id', requirePerm('roles', 'edit'), async (req: Request, res: Response) => {
  const before = await one('SELECT * FROM roles WHERE id=$1', [Number(req.params.id)]);
  if (!before) return res.status(404).json({ error: 'Not found.' });
  if (before.permissions?.__all) return res.status(400).json({ error: 'The super administrator role always has full access.' });
  const row = (await one('UPDATE roles SET label=$2, description=$3, permissions=$4, updated_at=now() WHERE id=$1 RETURNING *',
    [before.id, plain(req.body?.label || before.label).slice(0, 120), plain(req.body?.description ?? before.description ?? '').slice(0, 300), JSON.stringify(cleanPerms(req.body?.permissions))]))!;
  await audit(req, 'permission_change', 'roles', row.id, { before: before.permissions, after: row.permissions, summary: `Role ${row.label} permissions changed` });
  res.json({ item: row });
});

systemRouter.delete('/roles/:id', requirePerm('roles', 'delete'), async (req: Request, res: Response) => {
  const r = await one('SELECT r.*, (SELECT count(*)::int FROM users u WHERE u.role_id=r.id) AS n FROM roles r WHERE id=$1', [Number(req.params.id)]);
  if (!r) return res.status(404).json({ error: 'Not found.' });
  if (r.is_system) return res.status(400).json({ error: 'Built-in roles cannot be deleted.' });
  if (r.n) return res.status(409).json({ error: `${r.n} user(s) still have this role.` });
  await q('DELETE FROM roles WHERE id=$1', [r.id]);
  await audit(req, 'permission_change', 'roles', r.id, { before: r, summary: `Role ${r.label} deleted` });
  res.json({ ok: true });
});

// ── Audit log (read-only) ──────────────────────────────────────────────────
function auditWhere(qs: Filters) {
  const where: string[] = []; const params: unknown[] = [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  if (qs.module) where.push(`module = ${p(qs.module)}`);
  if (qs.action) where.push(`action ILIKE ${p(`${qs.action}%`)}`);
  if (qs.user) where.push(`user_email ILIKE ${p(`%${qs.user}%`)}`);
  if (qs.record) where.push(`record_id = ${p(String(qs.record))}`);
  if (qs.from) where.push(`created_at >= ${p(qs.from)}::date`);
  if (qs.to) where.push(`created_at < (${p(qs.to)}::date + 1)`);
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

systemRouter.get('/audit', requirePerm('audit', 'view'), async (req: Request, res: Response) => {
  const { sql, params } = auditWhere(req.query);
  const size = Math.min(Number(req.query.pageSize) || 50, 200);
  const off = (Math.max(Number(req.query.page) || 1, 1) - 1) * size;
  const [items, total] = await Promise.all([
    many(`SELECT * FROM audit_logs ${sql} ORDER BY id DESC LIMIT ${size} OFFSET ${off}`, params),
    one(`SELECT count(*)::int n FROM audit_logs ${sql}`, params),
  ]);
  res.json({ items, total: total!.n, page: Number(req.query.page) || 1, pageSize: size });
});

systemRouter.get('/audit/export.csv', requirePerm('audit', 'export'), async (req: Request, res: Response) => {
  const { sql, params } = auditWhere(req.query);
  const rows = await many(`SELECT * FROM audit_logs ${sql} ORDER BY id DESC LIMIT 50000`, params);
  await audit(req, 'export', 'audit', null, { summary: `${rows.length} audit rows exported` });
  sendCsv(res, 'audit-log', ['id', 'created_at', 'user_email', 'action', 'module', 'record_id', 'summary', 'ip', 'before', 'after'], rows);
});

// ── Settings ───────────────────────────────────────────────────────────────
systemRouter.get('/settings', requirePerm('settings', 'view'), async (req: Request, res: Response) => {
  const seeSensitive = isSuper(req.user!);
  const rows = await many(`SELECT key, value, grp, label, type, help, sensitive, sort_order, updated_at FROM site_settings ${seeSensitive ? '' : 'WHERE NOT sensitive'} ORDER BY grp, sort_order, key`);
  res.json({ items: rows });
});

systemRouter.put('/settings', requirePerm('settings', 'edit'), async (req: Request, res: Response) => {
  const updates = req.body?.values || {};
  const keys = Object.keys(updates);
  const rows = await many('SELECT * FROM site_settings WHERE key = ANY($1)', [keys]);
  const errors: Record<string, string> = {};
  await tx(async (c) => {
    for (const r of rows) {
      if (r.sensitive && !isSuper(req.user!)) continue;
      let v = updates[r.key];
      if (r.type === 'number') { v = Number(v); if (!Number.isFinite(v)) { errors[r.key] = 'Must be a number.'; continue; } }
      else if (r.type === 'bool') v = !!v;
      else if (r.type === 'list') v = Array.isArray(v) ? v.map((x) => plain(x)).filter(Boolean) : String(v || '').split(',').map((x) => plain(x)).filter(Boolean);
      else if (r.type === 'media') v = v ? Number(v) : null;
      else if (r.type === 'email') { v = String(v || '').trim(); if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { errors[r.key] = 'Invalid email.'; continue; } }
      else if (r.type === 'url') { v = String(v || '').trim(); if (v && !/^(https?:\/\/|\/)/.test(v)) { errors[r.key] = 'Use https:// or a /path.'; continue; } }
      else v = plain(v ?? '').slice(0, 2000);
      if (JSON.stringify(v) === JSON.stringify(r.value)) continue;
      await c.query('UPDATE site_settings SET value=$2, updated_by=$3, updated_at=now() WHERE key=$1', [r.key, JSON.stringify(v), req.user!.id]);
      await audit(req, 'settings_change', 'settings', r.key, { before: { value: r.sensitive ? '[hidden]' : r.value }, after: { value: r.sensitive ? '[hidden]' : v } });
    }
  });
  bustSettings();
  revalidate('settings');
  if (Object.keys(errors).length) return res.status(422).json({ error: 'Some settings were not saved.', errors });
  res.json({ ok: true });
});

// ── Email outbox (monitoring) ──────────────────────────────────────────────
systemRouter.get('/outbox', requirePerm('settings', 'view'), async (req: Request, res: Response) => {
  res.json({ items: await many('SELECT id, to_addr, subject, status, error, attempts, related, created_at, sent_at FROM email_outbox ORDER BY id DESC LIMIT 100') });
});

systemRouter.post('/users/me/password-check', async (req: Request, res: Response) => {
  res.json({ problems: passwordProblems(req.body?.password || '', req.user) });
});
