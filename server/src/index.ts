// Ananta Companies — API + admin panel host on port 3500.
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { config } from './config.ts';
import { pool } from './db.ts';
import { authRouter, requireAuth, csrfGuard } from './routes/auth.ts';
import { crudRouter } from './crud.ts';
import { mediaRouter } from './routes/media.ts';
import { systemRouter } from './routes/system.ts';
import { publicRouter } from './routes/public.ts';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');

app.use(helmet({
  contentSecurityPolicy: config.isProd ? {
    useDefaults: true,
    directives: {
      'img-src': ["'self'", 'data:', 'blob:'],
      'media-src': ["'self'", 'blob:'],
      'frame-src': ['https://www.youtube-nocookie.com', 'https://player.vimeo.com'],
      'connect-src': ["'self'"],
    },
  } : false,
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // the website loads /uploads images
}));
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Public uploads only. Private files (CVs etc.) are served via an authenticated route.
app.use('/uploads/public', express.static(path.join(config.uploadDir, 'public'), { maxAge: '30d', immutable: true, fallthrough: false }));
app.use('/uploads/private', (req, res) => res.status(403).end());

// ── Public API (website) ───────────────────────────────────────────────────
app.use('/api/public', cors({ origin: [config.websiteUrl], methods: ['GET', 'POST'] }),
  rateLimit({ windowMs: 60_000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false }), publicRouter);

// ── Admin API ──────────────────────────────────────────────────────────────
app.use('/api/auth', authRouter);
app.use('/api/admin', requireAuth, csrfGuard);
app.use('/api/admin/media', mediaRouter);
app.use('/api/admin/content', crudRouter);
app.use('/api/admin', systemRouter);

app.get('/api/health', async (req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true, db: 'up', time: new Date().toISOString() }); } catch { res.status(503).json({ ok: false, db: 'down' }); }
});
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// ── Errors ─────────────────────────────────────────────────────────────────
const logDir = path.join(config.uploadDir, '..', 'logs');
fs.mkdirSync(logDir, { recursive: true });
app.use((err: Error & { status?: number; code?: string }, req: Request, res: Response, next: NextFunction) => { // eslint-disable-line no-unused-vars
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
  if (status >= 500) {
    const line = `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${err.stack || err}\n`;
    fs.appendFile(path.join(logDir, 'error.log'), line, () => {});
    console.error(line);
  }
  if (res.headersSent) return;
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side. It has been logged.' : (err.code === 'LIMIT_FILE_SIZE' ? 'File is too large.' : err.message) });
});

// ── Admin SPA ──────────────────────────────────────────────────────────────
async function mountAdmin() {
  const dist = path.join(config.adminDir, 'dist');
  if (config.isProd || process.env.ADMIN_STATIC === '1') {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api|uploads).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({ root: config.adminDir, configFile: path.join(config.adminDir, 'vite.config.ts'), server: { middlewareMode: true, hmr: { port: 35010 } }, appType: 'spa' });
    app.use(vite.middlewares);
  }
}

await mountAdmin();
app.listen(config.port, () => {
  console.log(`\n  Ananta admin panel + API  →  http://localhost:${config.port}`);
  console.log(`  Website expected at      →  ${config.websiteUrl}\n`);
});
