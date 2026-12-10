// Controls the project's own PostgreSQL cluster (port 35002, data in .data/pg).
// It is separate from any system-wide PostgreSQL service.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PG_BIN = process.env.PG_BIN || 'C:/Program Files/PostgreSQL/18/bin';
const DATA = path.join(root, '.data', 'pg');
const LOG = path.join(root, '.data', 'pg.log');
const PORT = process.env.PG_PORT || '35002';
const pgctl = path.join(PG_BIN, process.platform === 'win32' ? 'pg_ctl.exe' : 'pg_ctl');

const cmd = process.argv[2] || 'status';
const keep = process.argv.includes('--keep');

if (!existsSync(DATA)) {
  console.error(`No database cluster at ${DATA}. See README.md → "First-time database setup".`);
  process.exit(1);
}

const run = (args) => spawnSync(pgctl, args, { stdio: 'inherit' }).status ?? 1;
const isRunning = () => spawnSync(pgctl, ['-D', DATA, 'status'], { stdio: 'ignore' }).status === 0;

if (cmd === 'start') {
  if (isRunning()) console.log(`PostgreSQL already running on port ${PORT}.`);
  else {
    const code = run(['-D', DATA, '-o', `-p ${PORT} -c listen_addresses=localhost`, '-l', LOG, 'start', '-w']);
    if (code !== 0) process.exit(code);
    console.log(`PostgreSQL started on port ${PORT}.`);
  }
  if (keep) {
    // Keep this process alive so `concurrently -k` can stop the DB when dev is stopped.
    const stop = () => { run(['-D', DATA, 'stop', '-m', 'fast']); process.exit(0); };
    process.on('SIGINT', stop); process.on('SIGTERM', stop);
    setInterval(() => {}, 1 << 30);
  }
} else if (cmd === 'stop') {
  process.exit(isRunning() ? run(['-D', DATA, 'stop', '-m', 'fast']) : 0);
} else {
  process.exit(run(['-D', DATA, 'status']));
}
