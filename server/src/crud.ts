// Generic CRUD for every module in the registry:
// list/search/filter/paginate, view, create, edit, status workflow
// (draft → pending → published / unpublished / archived), duplicate, reorder,
// revisions, safe delete (blocked while referenced), CSV export, preview tokens.
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config.ts';
import { ident, many, one, q, tx } from './db.ts';
import { MODULE_MAP, MODULES, STATUSES, referencesTo } from './modules.ts';
import { can, requirePerm } from './security.ts';
import { validateRecord, ValidationError } from './validate.ts';
import { audit } from './audit.ts';
import { revalidate } from './notify.ts';
import type { AuthUser, ModuleDef, PermissionHolder, Row } from './types.ts';

const PAGE_MAX = 100;

/** A record that links to another record (see findReferences). */
interface Reference { module: string; label: string; id: number; title: string }
/** Governance fields accepted on create/update besides the module's own fields. */
interface GovernanceBody { owner?: unknown; review_date?: string; sort_order?: unknown }
/** The part of a pg DatabaseError the handlers look at. */
interface DbError { code?: string }

export function getModule(req: Request, res: Response, next: NextFunction) {
  const mod = MODULE_MAP[req.params.module as string];
  if (!mod) return res.status(404).json({ error: 'Unknown module.' });
  req.mod = mod;
  next();
}

const fieldNames = (mod: ModuleDef) => new Set(['id', 'status', 'sort_order', 'owner', 'review_date', 'created_at', 'updated_at', 'published_at', ...mod.fields.map((f) => f.name)]);

/** Find records that reference (module,id). Returns [{module,label,id,title}] */
export async function findReferences(targetKey: string, id: number): Promise<Reference[]> {
  const refs: Reference[] = [];
  for (const { module: m, field: f } of referencesTo(targetKey)) {
    const col = ident(f.name);
    const where = (f.type === 'refs' || f.type === 'media_multi') ? `$1 = ANY(${col})` : `${col} = $1`;
    const rows = await many(`SELECT id, ${ident(m.titleField)} AS title FROM ${ident(m.table)} WHERE ${where} LIMIT 20`, [id]);
    rows.forEach((r) => refs.push({ module: m.key, label: m.label, id: r.id, title: r.title }));
  }
  return refs;
}

function governanceInput(body: GovernanceBody, user: AuthUser | undefined, mod: ModuleDef) {
  const out: { owner?: string | null; review_date?: string | null; sort_order?: number } = {};
  if ('owner' in body) out.owner = body.owner ? String(body.owner).slice(0, 120) : null;
  if ('review_date' in body) out.review_date = /^\d{4}-\d{2}-\d{2}$/.test(body.review_date || '') ? body.review_date : null;
  if ('sort_order' in body && Number.isInteger(Number(body.sort_order))) out.sort_order = Number(body.sort_order);
  return out;
}

function statusAllowed(user: AuthUser | undefined, mod: ModuleDef, status: string): string | null {
  if (!STATUSES.includes(status)) return 'Unknown status.';
  if (status === 'published' || status === 'unpublished') {
    if (mod.approvalRequired && !can(user, mod.key, 'approve')) return 'This content needs approval. Submit it for review and an approver will publish it.';
    if (!can(user, mod.key, 'publish')) return 'You can save drafts or submit for review, but not publish.';
  }
  if (status === 'archived' && !can(user, mod.key, 'publish')) return 'You do not have permission to archive.';
  return null;
}

export const crudRouter = Router({ mergeParams: true });

// ── List ────────────────────────────────────────────────────────────────────
crudRouter.get('/:module', getModule, requirePerm((r) => r.params.module as string, 'view'), async (req, res) => {
  const mod = req.mod!;
  const { q: search, status, page = 1, pageSize = 25, sort, expiring } = req.query;
  const where: string[] = [];
  const params: unknown[] = [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };

  const col = (n: string) => `t.${ident(n)}`;
  if (status && status !== 'all') where.push(`t.status = ${p(String(status))}`);
  else if (!status) where.push(`t.status <> 'archived'`);
  if (search) {
    const cols = mod.fields.filter((f) => f.searchable).map((f) => `${col(f.name)}::text`);
    if (cols.length) where.push(`concat_ws(' ', ${cols.join(',')}) ILIKE ${p(`%${String(search).slice(0, 100)}%`)}`);
  }
  for (const f of mod.fields.filter((x) => x.filter)) {
    const v = req.query[`f_${f.name}`];
    if (v === undefined || v === '') continue;
    if (f.type === 'refs') where.push(`${p(Number(v))} = ANY(${col(f.name)})`);
    else if (f.type === 'bool') where.push(`${col(f.name)} = ${p(v === 'true')}`);
    else if (f.type === 'ref' || f.type === 'int') where.push(`${col(f.name)} = ${p(Number(v))}`);
    else where.push(`${col(f.name)} = ${p(String(v))}`);
  }
  if (mod.expiryField && expiring) {
    const days = Math.min(Number(expiring) || 60, 3650);
    if (expiring === 'expired') where.push(`${col(mod.expiryField)} < current_date`);
    else where.push(`${col(mod.expiryField)} BETWEEN current_date AND current_date + ${p(days)}::int`);
  }

  let order = mod.sortable ? 't.sort_order ASC, t.id ASC' : `t.${mod.defaultSort || 'updated_at desc'}`;
  if (sort) {
    const [c, dir] = String(sort).split(':');
    if (fieldNames(mod).has(c)) order = `${col(c)} ${dir === 'asc' ? 'ASC' : 'DESC'} NULLS LAST, t.id DESC`;
  }
  const size = Math.min(Math.max(Number(pageSize) || 25, 1), PAGE_MAX);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * size;
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [items, total, counts] = await Promise.all([
    many(`SELECT t.*, cu.name AS created_by_name, uu.name AS updated_by_name FROM ${ident(mod.table)} t
          LEFT JOIN users cu ON cu.id = t.created_by LEFT JOIN users uu ON uu.id = t.updated_by
          ${whereSql} ORDER BY ${order} LIMIT ${size} OFFSET ${offset}`, params),
    one<{ n: number }>(`SELECT count(*)::int AS n FROM ${ident(mod.table)} t ${whereSql}`, params),
    many<{ status: string; n: number }>(`SELECT status, count(*)::int AS n FROM ${ident(mod.table)} GROUP BY status`),
  ]);
  res.json({ items, total: total!.n, page: Number(page) || 1, pageSize: size, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) });
});

// ── Options for ref pickers ────────────────────────────────────────────────
crudRouter.get('/:module/options', getModule, async (req, res) => {
  const mod = req.mod!;
  // Any signed-in user may load labels for pickers, except for restricted modules.
  if (mod.restricted && !can(req.user, mod.key, 'view')) return res.status(403).json({ error: 'Restricted.' });
  const rows = await many(`SELECT id, ${ident(mod.titleField)} AS label, status FROM ${ident(mod.table)} WHERE status <> 'archived' ORDER BY ${mod.sortable ? 'sort_order, id' : `${ident(mod.titleField)}`} LIMIT 1000`);
  res.json(rows);
});

// ── CSV export ─────────────────────────────────────────────────────────────
crudRouter.get('/:module/export.csv', getModule, requirePerm((r) => r.params.module as string, 'export'), async (req, res) => {
  const mod = req.mod!;
  const rows = await many(`SELECT * FROM ${ident(mod.table)} ORDER BY id`);
  const cols = ['id', ...mod.fields.filter((f) => f.type !== 'richtext' && f.type !== 'blocks').map((f) => f.name), 'status', 'updated_at'];
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return '';
    let s = Array.isArray(v) ? v.join('|') : typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // CSV injection guard
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  await audit(req, 'export', mod.key, null, { summary: `${rows.length} rows exported as CSV` });
  res.setHeader('content-type', 'text/csv; charset=utf-8');
  res.setHeader('content-disposition', `attachment; filename="${mod.key}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`﻿${csv}`);
});

// ── Reorder ────────────────────────────────────────────────────────────────
crudRouter.post('/:module/reorder', getModule, requirePerm((r) => r.params.module as string, 'edit'), async (req, res) => {
  const mod = req.mod!;
  const ids = (req.body?.ids || []).map(Number).filter(Number.isInteger);
  await tx(async (c) => {
    for (let i = 0; i < ids.length; i++) {
      await c.query(`UPDATE ${ident(mod.table)} SET sort_order = $2, updated_by = $3, updated_at = now() WHERE id = $1`, [ids[i], (i + 1) * 10, req.user!.id]);
    }
  });
  await audit(req, 'reorder', mod.key, null, { summary: `New order: ${ids.join(', ')}` });
  revalidate(mod.key);
  res.json({ ok: true });
});

// ── Read one ───────────────────────────────────────────────────────────────
crudRouter.get('/:module/:id', getModule, requirePerm((r) => r.params.module as string, 'view'), async (req, res) => {
  const mod = req.mod!;
  const row = await one(`SELECT t.*, cu.name AS created_by_name, uu.name AS updated_by_name, pu.name AS published_by_name
    FROM ${ident(mod.table)} t LEFT JOIN users cu ON cu.id=t.created_by LEFT JOIN users uu ON uu.id=t.updated_by LEFT JOIN users pu ON pu.id=t.published_by
    WHERE t.id = $1`, [Number(req.params.id)]);
  if (!row) return res.status(404).json({ error: 'Not found.' });
  const [revisions, references] = await Promise.all([
    mod.revisions ? many('SELECT r.id, r.created_at, u.name AS by FROM revisions r LEFT JOIN users u ON u.id=r.created_by WHERE module=$1 AND record_id=$2 ORDER BY r.created_at DESC LIMIT 30', [mod.key, row.id]) : [],
    findReferences(mod.key, row.id),
  ]);
  res.json({ item: row, revisions, references });
});

async function insertRecord(mod: ModuleDef, data: Record<string, unknown>, user: AuthUser | undefined): Promise<Row> {
  const cols = Object.keys(data);
  const vals = Object.values(data);
  const sql = `INSERT INTO ${ident(mod.table)} (${cols.map(ident).join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`;
  return one(sql, vals) as Promise<Row>; // INSERT … RETURNING always yields the row
}

function uniqueError(e: unknown, res: Response) {
  if ((e as DbError).code === '23505') { res.status(409).json({ error: 'Another record already uses that value (e.g. slug).', errors: { slug: 'Already in use.' } }); return true; }
  if ((e as DbError).code === '23503') { res.status(422).json({ error: 'A linked record no longer exists. Refresh and choose again.' }); return true; }
  return false;
}

// ── Create ─────────────────────────────────────────────────────────────────
crudRouter.post('/:module', getModule, requirePerm((r) => r.params.module as string, 'create'), async (req, res) => {
  const mod = req.mod!;
  try {
    const data = validateRecord(mod, req.body || {}, { canField: (f) => can(req.user, mod.key, f.perm!) });
    Object.assign(data, governanceInput(req.body || {}, req.user, mod));
    const status = req.body?.status || 'draft';
    const why = statusAllowed(req.user, mod, status);
    if (why) return res.status(403).json({ error: why });
    data.status = status;
    data.created_by = req.user!.id; data.updated_by = req.user!.id;
    if (status === 'published') { data.published_by = req.user!.id; data.published_at = new Date(); }
    if (mod.sortable && data.sort_order === undefined) {
      const m = await one<{ n: number }>(`SELECT COALESCE(max(sort_order),0)+10 AS n FROM ${ident(mod.table)}`);
      data.sort_order = m!.n;
    }
    const row = await insertRecord(mod, data, req.user);
    await audit(req, 'create', mod.key, row.id, { after: row, summary: `${mod.singular} "${row[mod.titleField]}" created as ${status}` });
    if (status === 'published') revalidate(mod.key);
    res.status(201).json({ item: row });
  } catch (e) {
    if (e instanceof ValidationError) return res.status(422).json({ error: e.message, errors: e.errors });
    if (uniqueError(e, res)) return;
    throw e;
  }
});

// ── Update ─────────────────────────────────────────────────────────────────
crudRouter.put('/:module/:id', getModule, requirePerm((r) => r.params.module as string, 'edit'), async (req, res) => {
  const mod = req.mod!;
  const id = Number(req.params.id);
  const before = await one(`SELECT * FROM ${ident(mod.table)} WHERE id = $1`, [id]);
  if (!before) return res.status(404).json({ error: 'Not found.' });
  try {
    // Optimistic concurrency: reject if someone else saved in the meantime
    if (req.body?._updated_at && new Date(req.body._updated_at).getTime() !== new Date(before.updated_at).getTime()) {
      return res.status(409).json({ error: 'Someone else saved this record after you opened it. Reload to see their changes.' });
    }
    const data = validateRecord(mod, req.body || {}, { partial: true, canField: (f) => can(req.user, mod.key, f.perm!) });
    Object.assign(data, governanceInput(req.body || {}, req.user, mod));
    if (req.body?.status && req.body.status !== before.status) {
      const why = statusAllowed(req.user, mod, req.body.status);
      if (why) return res.status(403).json({ error: why });
      data.status = req.body.status;
      if (data.status === 'published') { data.published_by = req.user!.id; data.published_at = new Date(); }
    } else if (before.status === 'published' && mod.approvalRequired && !can(req.user, mod.key, 'approve')) {
      data.status = 'pending'; // edits to approved content go back for approval
    }
    data.updated_by = req.user!.id;
    data.updated_at = new Date();
    if (mod.revisions) await q('INSERT INTO revisions (module, record_id, data, created_by) VALUES ($1,$2,$3,$4)', [mod.key, id, JSON.stringify(before), req.user!.id]);
    const cols = Object.keys(data);
    const row = await one(`UPDATE ${ident(mod.table)} SET ${cols.map((c, i) => `${ident(c)} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`, [id, ...Object.values(data)]) as Row;
    await audit(req, data.status && data.status !== before.status ? `status:${data.status}` : 'update', mod.key, id,
      { before, after: row, summary: `${mod.singular} "${row[mod.titleField]}" updated` });
    if (before.status === 'published' || row.status === 'published') revalidate(mod.key);
    res.json({ item: row });
  } catch (e) {
    if (e instanceof ValidationError) return res.status(422).json({ error: e.message, errors: e.errors });
    if (uniqueError(e, res)) return;
    throw e;
  }
});

// ── Status transitions (publish / unpublish / archive / submit / restore) ──
crudRouter.post('/:module/:id/status', getModule, requirePerm((r) => r.params.module as string, 'edit'), async (req, res) => {
  const mod = req.mod!;
  const id = Number(req.params.id);
  const status = String(req.body?.status || '');
  const why = statusAllowed(req.user, mod, status);
  if (why) return res.status(403).json({ error: why });
  const before = await one(`SELECT * FROM ${ident(mod.table)} WHERE id = $1`, [id]);
  if (!before) return res.status(404).json({ error: 'Not found.' });
  if (status === 'published') {
    // Re-validate the stored record before it goes public
    try { validateRecord(mod, before); } catch (e) { if (e instanceof ValidationError) return res.status(422).json({ error: 'Complete the required fields before publishing.', errors: e.errors }); throw e; }
  }
  const row = await one(`UPDATE ${ident(mod.table)} SET status = $2, updated_by = $3, updated_at = now()
     ${status === 'published' ? ', published_by = $3, published_at = now()' : ''} WHERE id = $1 RETURNING *`, [id, status, req.user!.id]) as Row;
  await audit(req, `status:${status}`, mod.key, id, { before: { status: before.status }, after: { status }, summary: `${mod.singular} "${row[mod.titleField]}" → ${status}` });
  revalidate(mod.key);
  res.json({ item: row });
});

// ── Duplicate ──────────────────────────────────────────────────────────────
crudRouter.post('/:module/:id/duplicate', getModule, requirePerm((r) => r.params.module as string, 'create'), async (req, res) => {
  const mod = req.mod!;
  const src = await one(`SELECT * FROM ${ident(mod.table)} WHERE id = $1`, [Number(req.params.id)]);
  if (!src) return res.status(404).json({ error: 'Not found.' });
  const data: Record<string, unknown> = {};
  for (const f of mod.fields) {
    let v = src[f.name];
    if (['keyvalue', 'blocks', 'json'].includes(f.type)) v = JSON.stringify(v ?? []);
    data[f.name] = v;
  }
  data[mod.titleField] = `${src[mod.titleField]} (copy)`.slice(0, 200);
  const slugF = mod.fields.find((f) => f.type === 'slug');
  if (slugF) data[slugF.name] = `${src[slugF.name]}-copy-${Date.now().toString(36)}`;
  for (const f of mod.fields.filter((x) => x.unique && x.type !== 'slug')) data[f.name] = `${src[f.name]}-copy-${Date.now().toString(36)}`;
  Object.assign(data, { status: 'draft', sort_order: (src.sort_order || 0) + 1, created_by: req.user!.id, updated_by: req.user!.id });
  const row = await insertRecord(mod, data, req.user);
  await audit(req, 'duplicate', mod.key, row.id, { summary: `Duplicated from #${src.id}` });
  res.status(201).json({ item: row });
});

// ── Revisions ──────────────────────────────────────────────────────────────
crudRouter.get('/:module/:id/revisions/:rev', getModule, requirePerm((r) => r.params.module as string, 'view'), async (req, res) => {
  const r = await one('SELECT * FROM revisions WHERE id=$1 AND module=$2 AND record_id=$3', [Number(req.params.rev), req.mod!.key, Number(req.params.id)]);
  if (!r) return res.status(404).json({ error: 'Revision not found.' });
  res.json(r);
});

crudRouter.post('/:module/:id/revisions/:rev/restore', getModule, requirePerm((r) => r.params.module as string, 'edit'), async (req, res) => {
  const mod = req.mod!;
  const id = Number(req.params.id);
  const r = await one('SELECT * FROM revisions WHERE id=$1 AND module=$2 AND record_id=$3', [Number(req.params.rev), mod.key, id]);
  if (!r) return res.status(404).json({ error: 'Revision not found.' });
  const before = await one(`SELECT * FROM ${ident(mod.table)} WHERE id=$1`, [id]) as Row;
  await q('INSERT INTO revisions (module, record_id, data, created_by) VALUES ($1,$2,$3,$4)', [mod.key, id, JSON.stringify(before), req.user!.id]);
  const data: Record<string, unknown> = {};
  for (const f of mod.fields) {
    let v = r.data[f.name];
    if (['keyvalue', 'blocks', 'json'].includes(f.type)) v = JSON.stringify(v ?? []);
    data[f.name] = v ?? null;
  }
  data.status = before.status === 'published' && !can(req.user, mod.key, 'publish') ? 'pending' : before.status;
  data.updated_by = req.user!.id; data.updated_at = new Date();
  const cols = Object.keys(data);
  const row = await one(`UPDATE ${ident(mod.table)} SET ${cols.map((c, i) => `${ident(c)} = $${i + 2}`).join(', ')} WHERE id=$1 RETURNING *`, [id, ...Object.values(data)]);
  await audit(req, 'restore_revision', mod.key, id, { before, after: row, summary: `Restored revision #${r.id}` });
  revalidate(mod.key);
  res.json({ item: row });
});

// ── Delete (hard delete only when nothing references the record) ───────────
crudRouter.delete('/:module/:id', getModule, requirePerm((r) => r.params.module as string, 'delete'), async (req, res) => {
  const mod = req.mod!;
  const id = Number(req.params.id);
  const before = await one(`SELECT * FROM ${ident(mod.table)} WHERE id = $1`, [id]);
  if (!before) return res.status(404).json({ error: 'Not found.' });
  const refs = await findReferences(mod.key, id);
  if (refs.length) {
    return res.status(409).json({ error: `This ${mod.singular.toLowerCase()} is used by ${refs.length} other record(s). Archive it instead, or remove those links first.`, references: refs });
  }
  try {
    await q(`DELETE FROM ${ident(mod.table)} WHERE id = $1`, [id]);
  } catch (e) {
    if ((e as DbError).code === '23503') return res.status(409).json({ error: 'This record is still referenced. Archive it instead.' });
    throw e;
  }
  await q('DELETE FROM revisions WHERE module=$1 AND record_id=$2', [mod.key, id]);
  await audit(req, 'delete', mod.key, id, { before, summary: `${mod.singular} "${before[mod.titleField]}" deleted` });
  if (before.status === 'published') revalidate(mod.key);
  res.json({ ok: true });
});

// ── Preview token (lets the website render a draft for 20 minutes) ─────────
crudRouter.post('/:module/:id/preview', getModule, requirePerm((r) => r.params.module as string, 'view'), async (req, res) => {
  const mod = req.mod!;
  const row = await one(`SELECT * FROM ${ident(mod.table)} WHERE id=$1`, [Number(req.params.id)]);
  if (!row) return res.status(404).json({ error: 'Not found.' });
  const token = jwt.sign({ pv: 1, module: mod.key, id: row.id }, config.jwtSecret, { expiresIn: '20m' });
  const path = (mod.previewPath || '/').replace('{id}', row.id).replace('{slug}', row.slug || row.id);
  const sep = path.includes('?') ? '&' : '?';
  res.json({ url: `${config.websiteUrl}${path}${sep}preview=${encodeURIComponent(token)}` });
});

export function moduleMeta(user: PermissionHolder | null | undefined) {
  return MODULES.filter((m) => can(user, m.key, 'view')).map((m) => ({
    key: m.key, label: m.label, singular: m.singular, group: m.group, icon: m.icon,
    titleField: m.titleField, sortable: !!m.sortable, duplicable: !!m.duplicable, revisions: !!m.revisions,
    preview: !!m.previewPath, expiryField: m.expiryField || null, approvalRequired: !!m.approvalRequired,
    restricted: !!m.restricted, featureFlag: m.featureFlag || null,
    fields: m.fields.map((f) => ({ ...f, perm: undefined, editable: !f.perm || can(user, m.key, f.perm) })),
    can: Object.fromEntries(['view', 'create', 'edit', 'publish', 'delete', 'export', 'approve'].map((a) => [a, can(user, m.key, a)])),
  }));
}
