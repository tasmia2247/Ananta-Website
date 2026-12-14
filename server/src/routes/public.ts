// Public, read-only API consumed by the website (port 35001).
// Only published content inside its publication window is ever returned.
import { Router } from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import { createReadStream, existsSync } from 'node:fs';
import rateLimit from 'express-rate-limit';
import { config } from '../config.ts';
import { ident, many, one, q } from '../db.ts';
import { MODULE_MAP } from '../modules.ts';
import { publicSettings, getSetting } from '../settings.ts';
import { validateEnquiry, ValidationError } from '../validate.ts';
import { hashIp, ipOf } from '../security.ts';
import { storeFile } from './media.ts';
import { sendMail } from '../notify.ts';
import { audit } from '../audit.ts';
import type { ModuleDef, Row } from '../types.ts';

/** A media asset as the website sees it. */
export interface MediaOut {
  id: number;
  url: string;
  kind: string;
  mime: string;
  width: number | null;
  height: number | null;
  alt: string;
  caption: string | null;
  variants: Record<string, string>;
  palette: unknown;
  /** Home hero panels: further photos the panel zooms into. */
  more?: MediaOut[];
}

interface NavNode {
  id: number | string;
  label: string;
  url: string;
  description: string | null;
  newTab?: boolean;
  media?: MediaOut | null;
  children: NavNode[];
}

interface ListOptions {
  where?: string;
  params?: unknown[];
  order?: string;
  limit?: number;
  offset?: number;
}

/** Claims of a signed draft-preview token. */
interface PreviewClaims {
  pv: unknown;
  module: string;
  id: number;
}

interface HomePhotos {
  panels?: MediaOut[];
  slides?: MediaOut[];
  [slot: string]: MediaOut | MediaOut[] | null | undefined;
}

interface SearchResult {
  type: string;
  title: string;
  summary: string;
  url: string;
  rank: number;
}

export const publicRouter = Router();

const PUBLIC_MODULES = new Set(['sliders', 'statistics', 'pages', 'milestones', 'people', 'business_units', 'office_locations', 'facilities', 'equipment',
  'product_categories', 'products', 'service_categories', 'services', 'buyers', 'certifications', 'awards', 'initiatives', 'investor_contents',
  'news_categories', 'news_articles', 'videos', 'download_documents', 'vacancies']);
const HIDDEN = new Set(['created_by', 'updated_by', 'published_by', 'owner', 'review_date', 'approval_note', 'approval_reference', 'logo_use_approved', 'download_count', 'legacy_url']);

export async function visibleSql(mod: ModuleDef): Promise<string> {
  const w = [`t.status = 'published'`];
  if (mod.publishWindow?.start) w.push(`(t.${ident(mod.publishWindow.start)} IS NULL OR t.${ident(mod.publishWindow.start)} <= now())`);
  if (mod.publishWindow?.end) w.push(`(t.${ident(mod.publishWindow.end)} IS NULL OR t.${ident(mod.publishWindow.end)} >= now())`);
  if (mod.publishDate) w.push(`t.${ident(mod.publishDate)} <= now()`);
  if (mod.publicExtra) w.push(mod.publicExtra.replace(/\b(approval_status)\b/g, 't.$1'));
  if (mod.key === 'certifications') w.push('(t.expiry_date IS NULL OR t.expiry_date >= current_date)');
  if (mod.key === 'download_documents') w.push(`t.visibility = 'public' AND t.is_active AND (t.expiry_date IS NULL OR t.expiry_date >= current_date)`);
  if (mod.featureFlag && !(await getSetting(mod.featureFlag))) w.push('false');
  if (mod.key === 'investor_contents' && !(await getSetting('modules.investor_enabled'))) w.push('false');
  return w.join(' AND ');
}

const mediaOut = (m: Row | null | undefined): MediaOut | null => (m ? {
  id: m.id, url: m.path, kind: m.kind, mime: m.mime, width: m.width, height: m.height,
  alt: m.alt_text || m.title || '', caption: m.caption, variants: m.variants || {}, palette: m.palette || null,
} : null);

/** Expand media/document/ref ids into objects; strip internal columns. */
export async function hydrate(mod: ModuleDef, rows: Row[]): Promise<Row[]> {
  if (!rows.length) return rows;
  const mediaIds = new Set<number>(); const docIds = new Set<number>(); const refIds: Record<string, Set<number>> = {};
  for (const r of rows) {
    for (const f of mod.fields) {
      const v = r[f.name];
      if (v == null) continue;
      if (f.type === 'media') mediaIds.add(v);
      if (f.type === 'media_multi') v.forEach((x: number) => mediaIds.add(x));
      if (f.type === 'document') docIds.add(v);
      if (f.type === 'ref') (refIds[f.ref!] ||= new Set()).add(v);
      if (f.type === 'refs') v.forEach((x: number) => (refIds[f.ref!] ||= new Set()).add(x));
      if (f.type === 'blocks') (v || []).forEach((b: Row) => b.media_id && mediaIds.add(b.media_id));
    }
  }
  const docs = docIds.size ? await many(`SELECT t.id, t.title, t.version, t.language, t.media_id, m.size, m.mime FROM download_documents t JOIN media_assets m ON m.id=t.media_id
    WHERE t.id = ANY($1) AND ${await visibleSql(MODULE_MAP.download_documents)}`, [[...docIds]]) : [];
  const media = mediaIds.size ? await many(`SELECT * FROM media_assets WHERE id = ANY($1) AND NOT is_private AND status <> 'archived'`, [[...mediaIds]]) : [];
  const mm = new Map(media.map((m) => [m.id, mediaOut(m)]));
  const dm = new Map(docs.map((d) => [d.id, { id: d.id, title: d.title, version: d.version, language: d.language, size: d.size, mime: d.mime, url: `/api/public/download/${d.id}` }]));
  const rm: Record<string, Map<number, Row>> = {};
  for (const [key, ids] of Object.entries(refIds)) {
    const rmod = MODULE_MAP[key];
    const hasSlug = rmod.fields.some((f) => f.name === 'slug');
    const rr = await many(`SELECT t.id, t.${ident(rmod.titleField)} AS title ${hasSlug ? ', t.slug' : ''} FROM ${ident(rmod.table)} t WHERE t.id = ANY($1) AND ${await visibleSql(rmod)}`, [[...ids]]);
    rm[key] = new Map(rr.map((x) => [x.id, x]));
  }
  return rows.map((r) => {
    const o: Row = {};
    for (const [k, v] of Object.entries(r)) if (!HIDDEN.has(k)) o[k] = v;
    for (const f of mod.fields) {
      const v = r[f.name];
      const base = f.name.replace(/_ids?$/, '');
      if (f.type === 'media') o[base === f.name ? `${f.name}_media` : base] = v ? mm.get(v) || null : null;
      if (f.type === 'media_multi') o[f.name] = (v || []).map((x: number) => mm.get(x)).filter(Boolean);
      if (f.type === 'document') o[base] = v ? dm.get(v) || null : null;
      if (f.type === 'ref') o[base] = v ? rm[f.ref!]?.get(v) || null : null;
      if (f.type === 'refs') o[`${base}_items`] = (v || []).map((x: number) => rm[f.ref!]?.get(x)).filter(Boolean);
      if (f.type === 'blocks') o[f.name] = (v || []).map((b: Row) => (b.media_id ? { ...b, media: mm.get(b.media_id) || null } : b));
    }
    // A buyer's logo is only ever shown once its use has been explicitly approved.
    if (mod.key === 'buyers' && !r.logo_use_approved) { o.logo = null; o.display_mode = 'text'; }
    return o;
  });
}

async function listPublic(key: string, { where = '', params = [], order, limit = 200, offset = 0 }: ListOptions = {}): Promise<Row[]> {
  const mod = MODULE_MAP[key];
  const ord = order || (mod.sortable ? 't.sort_order, t.id' : mod.publishDate ? `t.${ident(mod.publishDate)} DESC` : 't.updated_at DESC');
  const rows = await many(`SELECT t.* FROM ${ident(mod.table)} t WHERE ${await visibleSql(mod)} ${where ? `AND ${where}` : ''} ORDER BY ${ord} LIMIT ${Number(limit)} OFFSET ${Number(offset)}`, params);
  return hydrate(mod, rows);
}

function previewClaims(token: unknown): PreviewClaims | null {
  if (!token) return null;
  try { const c = jwt.verify(String(token), config.jwtSecret) as PreviewClaims; return c.pv ? c : null; } catch { return null; }
}

function navTree(items: Row[]): NavNode[] {
  const byParent = new Map<number, Row[]>();
  items.forEach((i) => { const k = i.parent_id || 0; byParent.set(k, [...(byParent.get(k) || []), i]); });
  const build = (pid: number): NavNode[] => (byParent.get(pid) || []).map((i) => ({ id: i.id, label: i.label, url: i.url, description: i.description, newTab: i.new_tab, children: build(i.id) }));
  return build(0);
}

// ── Site shell: settings, navigation, offices ─────────────────────────────
publicRouter.get('/site', async (req: Request, res: Response) => {
  const [settings, nav, offices, legal] = await Promise.all([
    publicSettings(),
    many(`SELECT * FROM navigation_items t WHERE status='published' ORDER BY sort_order, id`),
    listPublic('office_locations'),
    many(`SELECT title, slug FROM pages t WHERE status='published' AND page_type='legal' ORDER BY sort_order, title`),
  ]);
  const menus: Record<string, NavNode[]> = {};
  for (const m of [...new Set(nav.map((n) => n.menu))]) menus[m] = navTree(nav.filter((n) => n.menu === m));
  // The header's Products item gets a dropdown of the published product categories (managed in Admin → Products → Categories).
  const cats = await listPublic('product_categories');
  for (const item of menus.header || []) {
    if (item.url === '/products' && !item.children.length) {
      item.children = cats.map((c) => ({ id: `pc${c.id}`, label: c.name, url: `/products?category=${c.slug}`, description: c.description, media: c.media || null, children: [] }));
    }
  }
  if (settings['site.logo_media']) {
    const m = await one('SELECT * FROM media_assets WHERE id=$1 AND NOT is_private', [settings['site.logo_media']]);
    settings['site.logo'] = mediaOut(m);
  }
  // Inner-page header photos (Admin → Settings → Page headers)
  const heroes: Record<string, MediaOut | null> = {};
  for (const [k, v] of Object.entries(settings)) {
    if (!k.startsWith('pagehero.') || !Number(v)) continue;
    const m = await one('SELECT * FROM media_assets WHERE id=$1 AND NOT is_private', [Number(v)]);
    if (m) heroes[k.slice(9)] = mediaOut(m);
  }
  res.json({ settings, menus, offices, legal, heroes });
});

// ── Home page bundle ──────────────────────────────────────────────────────
publicRouter.get('/home', async (req: Request, res: Response) => {
  const pv = previewClaims(req.query.preview);
  const [slides, stats, units, categories, services, buyers, certs, awards, news, docs, initiatives, milestones, facilities, settings] = await Promise.all([
    listPublic('sliders'),
    listPublic('statistics', { where: 't.show_on_home AND t.id IN (SELECT DISTINCT ON (metric_key) id FROM statistics s WHERE s.status=\'published\' ORDER BY metric_key, effective_date DESC)' }),
    listPublic('business_units'),
    listPublic('product_categories'),
    listPublic('services'),
    listPublic('buyers'),
    listPublic('certifications'),
    listPublic('awards', { order: 't.award_date DESC NULLS LAST', limit: 8 }),
    listPublic('news_articles', { limit: 6 }),
    listPublic('download_documents', { where: `t.category = 'company_profile'`, limit: 1 }),
    listPublic('initiatives', { limit: 6 }),
    listPublic('milestones', { order: 't.year, t.sort_order' }),
    listPublic('facilities', { limit: 12 }),
    publicSettings(),
  ]);
  // Photo slots chosen in Settings → Home (media ids) resolved to media objects.
  const photos: HomePhotos = {};
  for (const k of ['hero', 'capabilities', 'sustain', 'cta', 'showcase_denim', 'showcase_woven']) {
    const id = Number(settings[`home.${k}_image`]);
    if (id) photos[k] = mediaOut(await one('SELECT * FROM media_assets WHERE id=$1 AND NOT is_private', [id]));
  }
  photos.panels = [];
  for (const n of [1, 2, 3, 4]) {
    const id = Number(settings[`home.hero_panel_${n}`]);
    const m = id ? mediaOut(await one('SELECT * FROM media_assets WHERE id=$1 AND NOT is_private', [id])) : null;
    if (!m) continue;
    // further photos this panel zooms into and changes to
    m.more = [];
    for (const suf of ['b', 'c']) {
      const id2 = Number(settings[`home.hero_panel_${n}_${suf}`]);
      const m2 = id2 ? mediaOut(await one('SELECT * FROM media_assets WHERE id=$1 AND NOT is_private', [id2])) : null;
      if (m2) m.more.push(m2);
    }
    photos.panels.push(m);
  }
  // Hero background slideshow (zoom, then change): Settings → Home → Hero background slide 1–8
  photos.slides = [];
  for (let n = 1; n <= 8; n++) {
    const id = Number(settings[`home.hero_slide_${n}`]);
    const m = id ? mediaOut(await one('SELECT * FROM media_assets WHERE id=$1 AND NOT is_private', [id])) : null;
    if (m) photos.slides.push(m);
  }
  let finalSlides = slides;
  if (pv?.module === 'sliders') {
    const draft = await one('SELECT * FROM sliders WHERE id=$1', [pv.id]);
    if (draft) finalSlides = [...(await hydrate(MODULE_MAP.sliders, [draft])).map((s) => ({ ...s, preview: true })), ...slides.filter((s) => s.id !== draft.id)];
  }
  res.json({
    slides: finalSlides,
    fallbackHero: { title: settings['hero.fallback_title'], subtitle: settings['hero.fallback_subtitle'], cta_label: settings['hero.fallback_cta_label'], cta_url: settings['hero.fallback_cta_url'] },
    stats, units, categories, services, buyers, certifications: certs, awards, news, profile: docs[0] || null, initiatives, milestones, facilities, photos,
  });
});

// ── Generic list ──────────────────────────────────────────────────────────
publicRouter.get('/list/:module', async (req: Request<{ module: string }>, res: Response) => {
  const key = req.params.module;
  if (!PUBLIC_MODULES.has(key)) return res.status(404).json({ error: 'Not found.' });
  const mod = MODULE_MAP[key];
  const where: string[] = []; const params: unknown[] = [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  for (const f of mod.fields) {
    const v = req.query[f.name];
    if (v === undefined || v === '' || !['ref', 'refs', 'select', 'bool', 'int', 'string'].includes(f.type)) continue;
    if (f.type === 'refs') where.push(`${p(Number(v))} = ANY(t.${ident(f.name)})`);
    else if (f.type === 'bool') where.push(`t.${ident(f.name)} = ${p(v === 'true')}`);
    else if (f.type === 'ref' || f.type === 'int') where.push(`t.${ident(f.name)} = ${p(Number(v))}`);
    else where.push(`t.${ident(f.name)} = ${p(String(v))}`);
  }
  const limit = Math.min(Number(req.query.limit) || 60, 200);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const w = where.join(' AND ');
  const [items, total] = await Promise.all([
    listPublic(key, { where: w, params, limit, offset: (page - 1) * limit }),
    one(`SELECT count(*)::int n FROM ${ident(mod.table)} t WHERE ${await visibleSql(mod)} ${w ? `AND ${w}` : ''}`, params),
  ]);
  res.json({ items, total: total!.n, page, limit });
});

// ── Single item by slug or id (with draft preview) ────────────────────────
publicRouter.get('/item/:module/:key', async (req: Request<{ module: string; key: string }>, res: Response) => {
  const key = req.params.module;
  if (!PUBLIC_MODULES.has(key)) return res.status(404).json({ error: 'Not found.' });
  const mod = MODULE_MAP[key];
  const hasSlug = mod.fields.some((f) => f.name === 'slug');
  const pv = previewClaims(req.query.preview);
  const byId = /^\d+$/.test(req.params.key);
  const col = hasSlug && !byId ? 't.slug' : 't.id';
  const val = hasSlug && !byId ? req.params.key : Number(req.params.key);
  let row;
  if (pv && pv.module === key) row = await one(`SELECT t.* FROM ${ident(mod.table)} t WHERE t.id = $1`, [pv.id]);
  if (!row) row = await one(`SELECT t.* FROM ${ident(mod.table)} t WHERE ${col} = $1 AND ${await visibleSql(mod)}`, [val]);
  if (!row) return res.status(404).json({ error: 'Not found.' });
  const [item] = await hydrate(mod, [row]);
  const related: Record<string, Row[]> = {};
  if (key === 'business_units') {
    const id = row.id;
    Object.assign(related, {
      products: await listPublic('products', { where: `${id} = ANY(t.business_unit_ids)` }),
      services: await listPublic('services', { where: `${id} = ANY(t.business_unit_ids)` }),
      certifications: await listPublic('certifications', { where: `t.business_unit_id = ${id}` }),
      facilities: await listPublic('facilities', { where: `t.business_unit_id = ${id}` }),
      equipment: await listPublic('equipment', { where: `t.business_unit_id = ${id}` }),
      offices: await listPublic('office_locations', { where: `t.business_unit_id = ${id}` }),
      awards: await listPublic('awards', { where: `t.business_unit_id = ${id}` }),
      news: await listPublic('news_articles', { where: `${id} = ANY(t.business_unit_ids)`, limit: 6 }),
      buyers: await listPublic('buyers', { where: `${id} = ANY(t.business_unit_ids)` }),
    });
  }
  if (key === 'news_articles') {
    related.more = row.related_ids?.length
      ? await listPublic('news_articles', { where: 't.id = ANY($1)', params: [row.related_ids] })
      : await listPublic('news_articles', { where: 't.id <> $1', params: [row.id], limit: 3 });
  }
  if (key === 'products') {
    related.more = await listPublic('products', { where: 't.id <> $1 AND (t.id = ANY($2) OR t.category_ids && $3)', params: [row.id, row.related_ids || [], row.category_ids || []], limit: 4 });
  }
  res.json({ item: { ...item, preview: !!pv }, related });
});

// ── Search ────────────────────────────────────────────────────────────────
publicRouter.get('/search', async (req: Request, res: Response) => {
  const term = String(req.query.q || '').trim().slice(0, 80);
  if (term.length < 2) return res.json({ results: [] });
  const groups: [string, string, string, (r: Row) => string][] = [
    // 'careers-intro' is the text block of /careers, not a page of its own
    ['pages', 'title', 'summary', (r) => (r.slug === 'careers-intro' ? '/careers' : `/${r.slug}`)],
    ['business_units', 'name', 'tagline', (r) => `/business-units#${r.slug}`],
    ['products', 'name', 'summary', (r) => `/products/${r.slug}`],
    ['services', 'name', 'summary', () => '/capabilities'],
    ['news_articles', 'title', 'summary', (r) => `/news/${r.slug}`],
    ['initiatives', 'title', 'summary', () => '/sustainability'],
  ];
  const results: SearchResult[] = [];
  for (const [key, title, sub, url] of groups) {
    const mod = MODULE_MAP[key];
    const cols = mod.fields.filter((f) => f.searchable).map((f) => `coalesce(t.${ident(f.name)}::text,'')`).join(" || ' ' || ");
    const rows = await many(`SELECT t.id, t.slug, t.${ident(title)} AS title, t.${ident(sub)} AS sub,
        ts_rank(to_tsvector('simple', ${cols}), plainto_tsquery('simple', $1)) AS rank
      FROM ${ident(mod.table)} t WHERE ${await visibleSql(mod)} AND (${cols}) ILIKE $2 ORDER BY rank DESC LIMIT 8`, [term, `%${term}%`]);
    rows.forEach((r) => results.push({ type: mod.singular, title: r.title, summary: (r.sub || '').replace(/<[^>]+>/g, '').slice(0, 180), url: url(r), rank: Number(r.rank) }));
  }
  res.json({ results: results.sort((a, b) => b.rank - a.rank) });
});

publicRouter.get('/redirects', async (req: Request, res: Response) => {
  res.json(await many(`SELECT from_path, to_path, status_code FROM redirects WHERE status='published'`));
});

publicRouter.get('/sitemap', async (req: Request, res: Response) => {
  const pick = async (key: string, prefix: string) => (await many(`SELECT t.slug, t.updated_at FROM ${ident(MODULE_MAP[key].table)} t WHERE ${await visibleSql(MODULE_MAP[key])}`)).map((r) => ({ path: `${prefix}${r.slug}`, updated: r.updated_at }));
  res.json([
    ...(await pick('pages', '/')), ...(await pick('products', '/products/')),
    ...(await pick('news_articles', '/news/')), ...(await pick('vacancies', '/careers/')),
  ]);
});

// ── Downloads (counted) ───────────────────────────────────────────────────
publicRouter.get('/download/:id', async (req: Request, res: Response) => {
  const mod = MODULE_MAP.download_documents;
  const d = await one(`SELECT t.*, m.path, m.mime, m.original_name, m.is_private FROM download_documents t JOIN media_assets m ON m.id = t.media_id
    WHERE t.id = $1 AND ${await visibleSql(mod)}`, [Number(req.params.id)]);
  if (!d || d.is_private) return res.status(404).send('Not found');
  const abs = path.join(config.uploadDir, d.path.replace(/^\/uploads\//, ''));
  if (!abs.startsWith(config.uploadDir) || !existsSync(abs)) return res.status(404).send('Not found');
  q('UPDATE download_documents SET download_count = download_count + 1 WHERE id=$1', [d.id]).catch(() => {});
  q('INSERT INTO download_events (document_id, ip_hash) VALUES ($1,$2)', [d.id, hashIp(ipOf(req))]).catch(() => {});
  const ext = path.extname(d.path);
  const name = `${d.title.replace(/[^\w\- ]+/g, '').trim() || 'document'}${d.version ? ` v${d.version}` : ''}${ext}`;
  res.setHeader('content-type', d.mime);
  res.setHeader('content-disposition', `${d.mime === 'application/pdf' ? 'inline' : 'attachment'}; filename="${name}"`);
  createReadStream(abs).pipe(res);
});

// ── Enquiries ─────────────────────────────────────────────────────────────
const enquiryLimiter = rateLimit({ windowMs: 10 * 60_000, limit: 6, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many submissions from your network. Please try again in a few minutes.' } });
const cvUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const TYPES = ['buyer', 'investor', 'supplier', 'career', 'general'];

publicRouter.post('/enquiries', enquiryLimiter, cvUpload.single('cv'), async (req: Request, res: Response) => {
  const b = req.body || {};
  const type = TYPES.includes(b.type) ? b.type : 'general';
  // Spam protection: honeypot field + minimum fill time
  const started = Number(b._t || 0);
  if (b.website || (started && Date.now() - started < 2500)) return res.json({ ok: true });
  if (type === 'career' && !(await getSetting('modules.careers_enabled'))) return res.status(400).json({ error: 'Career applications are not open at the moment.' });
  if (type === 'investor' && !(await getSetting('modules.investor_enabled'))) return res.status(400).json({ error: 'Investor enquiries are not available yet. Please use a general enquiry.' });
  let data;
  try { data = validateEnquiry(type, b); } catch (e) {
    if (e instanceof ValidationError) return res.status(422).json({ error: e.message, errors: e.errors });
    throw e;
  }
  const spammy = /(https?:\/\/[^\s]+.*){4,}|viagra|casino|crypto ?invest/i.test(data.message || '');
  let cvId = null;
  if (type === 'career' && req.file) {
    const okExt = /\.(pdf|docx)$/i.test(req.file.originalname);
    if (!okExt) return res.status(422).json({ error: 'Upload your CV as PDF or DOCX (max 5 MB).', errors: { cv: 'PDF or DOCX only.' } });
    try {
      const m = await storeFile(req.file.buffer, req.file.originalname, { isPrivate: true, category: 'cv', title: `CV – ${data.name}` });
      if (m.kind !== 'document') return res.status(422).json({ error: 'CV must be a PDF or DOCX document.' });
      cvId = m.id;
    } catch (e) { return res.status(422).json({ error: (e as Error).message, errors: { cv: (e as Error).message } }); }
  }
  const row = (await one(`INSERT INTO enquiries (type, name, company, country, email, phone, subject, product_interest, estimated_requirement, material_category, position, vacancy_id, message, cv_media_id, consent, status, source_page, ip, user_agent)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id`,
  [type, data.name, data.company || null, data.country || null, data.email, data.phone, data.subject || null, data.product_interest || null,
    data.estimated_requirement || null, data.material_category || null, data.position || null, data.vacancy_id || null, data.message, cvId,
    data.consent, spammy ? 'spam' : 'new', String(b.source || '').slice(0, 300), ipOf(req), req.get('user-agent')?.slice(0, 300)]))!;
  await audit(req, 'enquiry_received', 'enquiries', row.id, { summary: `${type} enquiry${spammy ? ' (flagged spam)' : ''}`, user: { id: null, email: 'public' } });

  // Notifications never block or lose the stored enquiry.
  if (!spammy) {
    (async () => {
      const internal = (await getSetting(`forms.notify_${type}`)) || (await getSetting('forms.notify_email'));
      const ack = await getSetting('forms.ack_enabled');
      const results: Awaited<ReturnType<typeof sendMail>>[] = [];
      if (internal) results.push(await sendMail({ to: internal, subject: `[Website] New ${type} enquiry #${row.id}: ${data.subject || data.name}`, text: `A new ${type} enquiry was received.\n\nFrom: ${data.name} <${data.email}>\nCompany: ${data.company || '-'}\n\nOpen it in the admin panel: ${config.adminUrl}/enquiries/${row.id}`, related: `enquiry:${row.id}` }));
      if (ack) results.push(await sendMail({ to: data.email, subject: 'We received your message – Ananta Companies', text: `Dear ${data.name},\n\nThank you for contacting Ananta Companies. Your ${type} enquiry (reference #${row.id}) has been received and our team will respond soon.\n\nAnanta Companies\nhttps://www.ananta.com.bd`, related: `enquiry:${row.id}` }));
      const status = results.every((r) => r.sent) && results.length ? 'sent' : results.some((r) => r.error) ? 'failed' : 'queued';
      await q('UPDATE enquiries SET email_status=$2 WHERE id=$1', [row.id, status]);
    })().catch((e) => console.error('[enquiry mail]', e.message));
  }
  res.status(201).json({ ok: true, reference: row.id });
});
