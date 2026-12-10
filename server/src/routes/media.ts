// Media library: upload (magic-byte checked, size-limited), optimise images,
// replace in place, metadata edit, usage references, safe delete.
import { Router } from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { extractPalette } from '../palette.ts';
import { fileTypeFromBuffer } from 'file-type';
import { config } from '../config.ts';
import { ident, many, one, q } from '../db.ts';
import { MODULES } from '../modules.ts';
import { requirePerm, can } from '../security.ts';
import { audit } from '../audit.ts';
import { plain } from '../validate.ts';
import { revalidate } from '../notify.ts';
import type { Row } from '../types.ts';

type MediaKind = 'image' | 'document' | 'video';
/** Error carrying the HTTP status (or pg error code) the route answers with. */
type HttpError = Error & { status?: number; code?: string };

export interface StoreFileOptions {
  isPrivate?: boolean;
  category?: string | null;
  title?: string | null;
  alt?: string | null;
  userId?: number | null;
  replaceId?: number | null;
}

export interface MediaUsageRef {
  module: string;
  label: string;
  id: number | string;
  title: string;
  field: string;
}

const ALLOWED: Record<string, MediaKind> = {
  'image/jpeg': 'image', 'image/png': 'image', 'image/webp': 'image', 'image/gif': 'image', 'image/avif': 'image',
  'application/pdf': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'document',
  'video/mp4': 'video', 'video/webm': 'video',
};
const LIMIT_MB: Record<MediaKind, number> = { image: config.upload.maxImageMB, document: config.upload.maxDocumentMB, video: config.upload.maxVideoMB };
const WIDTHS = [480, 960, 1600, 2400];

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.upload.maxVideoMB * 1024 * 1024, files: 20 } });

export async function storeFile(buffer: Buffer, originalName: string, { isPrivate = false, category = null, title = null, alt = null, userId = null, replaceId = null }: StoreFileOptions = {}): Promise<Row> {
  const ft = await fileTypeFromBuffer(buffer);
  let mime = ft?.mime;
  // OOXML files are zip containers; file-type identifies them by content
  if (!mime || !ALLOWED[mime]) {
    const e: HttpError = new Error(`"${originalName}" is not an allowed file type. Use JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, PPTX, MP4 or WebM.`);
    e.status = 415; throw e;
  }
  const kind = ALLOWED[mime];
  if (buffer.length > LIMIT_MB[kind] * 1024 * 1024) {
    const e: HttpError = new Error(`"${originalName}" is larger than the ${LIMIT_MB[kind]} MB limit for ${kind}s.`); e.status = 413; throw e;
  }
  const month = new Date().toISOString().slice(0, 7);
  const dir = path.join(config.uploadDir, isPrivate ? 'private' : 'public', month);
  await fs.mkdir(dir, { recursive: true });
  const id = crypto.randomBytes(10).toString('hex');
  const base = (path.parse(originalName).name || 'file').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50).replace(/^-|-$/g, '') || 'file';
  let width: number | null | undefined = null; let height: number | null | undefined = null;
  const variants: Record<number, string> = {}; let palette: Awaited<ReturnType<typeof extractPalette>> | null = null;
  let filename: string; let outBuf = buffer;

  if (kind === 'image' && mime !== 'image/gif') {
    // Re-encode: strips metadata (EXIF/GPS) and neutralises polyglot payloads.
    const img = sharp(buffer, { failOn: 'error' }).rotate();
    const meta = await img.metadata();
    width = meta.width; height = meta.height;
    const keepPng = mime === 'image/png' && meta.hasAlpha;
    filename = `${base}-${id}.${keepPng ? 'png' : 'jpg'}`;
    outBuf = keepPng ? await img.png({ compressionLevel: 9 }).toBuffer() : await img.jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    for (const w of WIDTHS) {
      if (width && w >= width && w !== WIDTHS[0]) continue;
      const vname = `${base}-${id}-${w}.webp`;
      await sharp(outBuf).resize({ width: Math.min(w, width || w), withoutEnlargement: true }).webp({ quality: 88, smartSubsample: true, effort: 5 }).toFile(path.join(dir, vname));
      variants[w] = `/uploads/${isPrivate ? 'private' : 'public'}/${month}/${vname}`;
    }
    try { palette = await extractPalette(outBuf); } catch { palette = null; }
    mime = keepPng ? 'image/png' : 'image/jpeg';
  } else {
    filename = `${base}-${id}.${ft!.ext}`;
  }
  await fs.writeFile(path.join(dir, filename), outBuf);
  const rel = `/uploads/${isPrivate ? 'private' : 'public'}/${month}/${filename}`;
  if (replaceId) {
    return one(`UPDATE media_assets SET filename=$2, original_name=$3, path=$4, mime=$5, kind=$6, size=$7, width=$8, height=$9, variants=$10,
      replaced_at=now(), updated_by=$11, updated_at=now(), palette=$12 WHERE id=$1 RETURNING *`,
    [replaceId, filename, originalName.slice(0, 250), rel, mime, kind, outBuf.length, width, height, JSON.stringify(variants), userId, palette && JSON.stringify(palette)]) as Promise<Row>;
  }
  return one(`INSERT INTO media_assets (filename, original_name, path, mime, kind, size, width, height, variants, title, alt_text, category, is_private, created_by, updated_by, palette)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14,$15) RETURNING *`,
  [filename, originalName.slice(0, 250), rel, mime, kind, outBuf.length, width, height, JSON.stringify(variants),
    title || path.parse(originalName).name.replace(/[-_]+/g, ' ').slice(0, 200), alt, category, isPrivate, userId, palette && JSON.stringify(palette)]) as Promise<Row>;
}

export async function mediaUsage(id: number): Promise<MediaUsageRef[]> {
  const out: MediaUsageRef[] = [];
  for (const m of MODULES) {
    for (const f of m.fields.filter((x) => x.type === 'media' || x.type === 'media_multi')) {
      const where = f.type === 'media_multi' ? `$1 = ANY(${ident(f.name)})` : `${ident(f.name)} = $1`;
      const rows = await many(`SELECT id, ${ident(m.titleField)} AS title FROM ${ident(m.table)} WHERE ${where} LIMIT 20`, [id]);
      rows.forEach((r) => out.push({ module: m.key, label: m.label, id: r.id, title: r.title, field: f.label }));
    }
    // Images embedded in rich text and blocks
    for (const f of m.fields.filter((x) => x.type === 'richtext' || x.type === 'blocks')) {
      const asset = await one('SELECT path FROM media_assets WHERE id=$1', [id]);
      if (!asset) continue;
      const rows = await many(`SELECT id, ${ident(m.titleField)} AS title FROM ${ident(m.table)} WHERE ${ident(f.name)}::text LIKE $1 OR ${ident(f.name)}::text LIKE $2 LIMIT 20`,
        [`%${asset.path}%`, `%"media_id": ${id}%`]);
      rows.forEach((r) => out.push({ module: m.key, label: m.label, id: r.id, title: r.title, field: f.label }));
    }
  }
  const s = await many(`SELECT key FROM site_settings WHERE value::text = $1`, [String(id)]);
  s.forEach((r) => out.push({ module: 'settings', label: 'Settings', id: r.key, title: r.key, field: 'value' }));
  const e = await many('SELECT id, name FROM enquiries WHERE cv_media_id = $1', [id]);
  e.forEach((r) => out.push({ module: 'enquiries', label: 'Enquiries', id: r.id, title: r.name, field: 'CV' }));
  return out;
}

export const mediaRouter = Router();

mediaRouter.get('/', requirePerm('media', 'view'), async (req: Request, res: Response) => {
  const { q: search, kind, category, page = 1, pageSize = 48 } = req.query;
  const where = ['status <> \'archived\''];
  const params: unknown[] = [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  if (req.query.status === 'archived') where[0] = 'status = \'archived\'';
  if (!can(req.user, 'enquiries', 'view')) where.push('NOT is_private');
  if (search) where.push(`concat_ws(' ', title, alt_text, original_name, caption) ILIKE ${p(`%${String(search).slice(0, 100)}%`)}`);
  if (kind) where.push(`kind = ${p(String(kind))}`);
  if (category) where.push(`category = ${p(String(category))}`);
  const size = Math.min(Number(pageSize) || 48, 200);
  const off = (Math.max(Number(page) || 1, 1) - 1) * size;
  const w = `WHERE ${where.join(' AND ')}`;
  const [items, total, cats] = await Promise.all([
    many(`SELECT * FROM media_assets ${w} ORDER BY created_at DESC, id DESC LIMIT ${size} OFFSET ${off}`, params),
    one(`SELECT count(*)::int n FROM media_assets ${w}`, params),
    many(`SELECT DISTINCT category FROM media_assets WHERE category IS NOT NULL ORDER BY 1`),
  ]);
  res.json({ items, total: total!.n, page: Number(page), pageSize: size, categories: cats.map((c) => c.category) });
});

mediaRouter.get('/:id', requirePerm('media', 'view'), async (req: Request, res: Response) => {
  const item = await one('SELECT m.*, u.name AS created_by_name FROM media_assets m LEFT JOIN users u ON u.id=m.created_by WHERE m.id=$1', [Number(req.params.id)]);
  if (!item) return res.status(404).json({ error: 'Not found.' });
  res.json({ item, usage: await mediaUsage(item.id) });
});

// Private files (CVs, private documents) are only reachable through this authenticated route.
mediaRouter.get('/:id/file', async (req: Request, res: Response) => {
  const item = await one('SELECT * FROM media_assets WHERE id=$1', [Number(req.params.id)]);
  if (!item) return res.status(404).end();
  if (item.is_private && !(can(req.user, 'enquiries', 'view') || can(req.user, 'download_documents', 'view'))) return res.status(403).end();
  if (!can(req.user, 'media', 'view') && !item.is_private) return res.status(403).end();
  const abs = path.join(config.uploadDir, item.path.replace(/^\/uploads\//, ''));
  if (!abs.startsWith(config.uploadDir)) return res.status(400).end();
  await audit(req, 'file_access', 'media', item.id, { summary: item.original_name });
  res.setHeader('content-type', item.mime);
  res.setHeader('content-disposition', `attachment; filename="${encodeURIComponent(item.original_name || item.filename)}"`);
  createReadStream(abs).pipe(res);
});

mediaRouter.post('/', requirePerm('media', 'create'), upload.array('files', 20), async (req: Request, res: Response) => {
  const files = (req.files as Express.Multer.File[] | undefined) || [];
  if (!files.length) return res.status(400).json({ error: 'Choose at least one file.' });
  const created: Row[] = []; const errors: string[] = [];
  for (const f of files) {
    try {
      const row = await storeFile(f.buffer, f.originalname, { category: plain(req.body.category || '') || null, userId: req.user!.id, isPrivate: req.body.private === 'true' });
      created.push(row);
      await audit(req, 'upload', 'media', row.id, { summary: `${row.original_name} (${Math.round(row.size / 1024)} KB)` });
    } catch (e) { errors.push((e as Error).message); }
  }
  res.status(created.length ? 201 : 400).json({ items: created, errors, error: errors.length && !created.length ? errors[0] : undefined });
});

mediaRouter.post('/:id/replace', requirePerm('media', 'edit'), upload.single('file'), async (req: Request, res: Response) => {
  const before = await one('SELECT * FROM media_assets WHERE id=$1', [Number(req.params.id)]);
  if (!before) return res.status(404).json({ error: 'Not found.' });
  if (!req.file) return res.status(400).json({ error: 'Choose a file.' });
  try {
    const row = await storeFile(req.file.buffer, req.file.originalname, { replaceId: before.id, isPrivate: before.is_private, userId: req.user!.id });
    await audit(req, 'replace', 'media', row.id, { before, after: row, summary: `Replaced with ${row.original_name}` });
    revalidate('media');
    res.json({ item: row });
  } catch (e) { res.status((e as HttpError).status || 400).json({ error: (e as HttpError).message }); }
});

mediaRouter.put('/:id', requirePerm('media', 'edit'), async (req: Request, res: Response) => {
  const b = req.body || {};
  const before = await one('SELECT * FROM media_assets WHERE id=$1', [Number(req.params.id)]);
  if (!before) return res.status(404).json({ error: 'Not found.' });
  const row = await one(`UPDATE media_assets SET title=$2, alt_text=$3, caption=$4, category=$5, status=$6, updated_by=$7, updated_at=now() WHERE id=$1 RETURNING *`,
    [before.id, plain(b.title ?? before.title).slice(0, 200), plain(b.alt_text ?? before.alt_text ?? '').slice(0, 300) || null,
      plain(b.caption ?? before.caption ?? '').slice(0, 1000) || null, plain(b.category ?? before.category ?? '').slice(0, 60) || null,
      ['published', 'archived'].includes(b.status) ? b.status : before.status, req.user!.id]);
  await audit(req, 'update', 'media', row!.id, { before, after: row, summary: row!.title });
  revalidate('media');
  res.json({ item: row });
});

mediaRouter.delete('/:id', requirePerm('media', 'delete'), async (req: Request, res: Response) => {
  const item = await one('SELECT * FROM media_assets WHERE id=$1', [Number(req.params.id)]);
  if (!item) return res.status(404).json({ error: 'Not found.' });
  const usage = await mediaUsage(item.id);
  if (usage.length) return res.status(409).json({ error: `This file is used in ${usage.length} place(s). Replace or archive it instead.`, references: usage });
  try { await q('DELETE FROM media_assets WHERE id=$1', [item.id]); } catch (e) {
    if ((e as HttpError).code === '23503') return res.status(409).json({ error: 'This file is still referenced. Archive it instead.' });
    throw e;
  }
  const files: string[] = [item.path, ...(Object.values(item.variants || {}) as string[])];
  for (const f of files) await fs.rm(path.join(config.uploadDir, f.replace(/^\/uploads\//, '')), { force: true }).catch(() => {});
  await audit(req, 'delete', 'media', item.id, { before: item, summary: item.original_name });
  res.json({ ok: true });
});
