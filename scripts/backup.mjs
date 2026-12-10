// Backs up the database (pg_dump custom format) and uploaded files into backups/<timestamp>/,
// then keeps only the newest BACKUP_KEEP backups (default 14).
//   npm run db:backup
// Restore: see README.md → "Backup and restore".
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PG_BIN = process.env.PG_BIN || 'C:/Program Files/PostgreSQL/18/bin';
const KEEP = Math.max(Number(process.env.BACKUP_KEEP) || 14, 1);
const OUT = path.resolve(process.env.BACKUP_DIR || path.join(root, 'backups'));

function env(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => /^\s*[A-Z_]+=/.test(l)).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
  }));
}

const serverEnv = env(path.join(root, 'server', '.env'));
const dbUrl = process.env.BACKUP_DATABASE_URL || serverEnv.MIGRATE_DATABASE_URL || serverEnv.DATABASE_URL;
if (!dbUrl) { console.error('No database URL found (server/.env MIGRATE_DATABASE_URL).'); process.exit(1); }

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const dir = path.join(OUT, stamp);
mkdirSync(dir, { recursive: true });

// 1) database
const u = new URL(dbUrl);
const pgDump = path.join(PG_BIN, process.platform === 'win32' ? 'pg_dump.exe' : 'pg_dump');
const dumpFile = path.join(dir, 'ananta.dump');
const r = spawnSync(pgDump, ['-h', u.hostname, '-p', u.port || '5432', '-U', decodeURIComponent(u.username), '-d', u.pathname.slice(1), '-Fc', '--no-owner', '-f', dumpFile], {
  stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, PGPASSWORD: decodeURIComponent(u.password) }, // passed via env, never on the command line
});
if (r.status !== 0) { console.error('pg_dump failed.'); rmSync(dir, { recursive: true, force: true }); process.exit(r.status || 1); }

// 2) uploaded files (public and private)
const uploads = path.join(root, 'server', 'uploads');
if (existsSync(uploads)) cpSync(uploads, path.join(dir, 'uploads'), { recursive: true });

const size = (p) => (statSync(p).isDirectory() ? readdirSync(p).reduce((s, f) => s + size(path.join(p, f)), 0) : statSync(p).size);
writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ createdAt: new Date().toISOString(), database: u.pathname.slice(1), dumpBytes: statSync(dumpFile).size, uploadsBytes: existsSync(uploads) ? size(path.join(dir, 'uploads')) : 0 }, null, 2));

// 3) retention
const all = readdirSync(OUT).filter((d) => /^\d{4}-\d{2}-\d{2}T/.test(d)).sort();
for (const old of all.slice(0, Math.max(all.length - KEEP, 0))) rmSync(path.join(OUT, old), { recursive: true, force: true });

console.log(`Backup written to ${dir} (keeping the newest ${KEEP}).`);
