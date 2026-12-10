import pg from 'pg';
import type { PoolClient, QueryResult } from 'pg';
import { config } from './config.ts';
import type { Row } from './types.ts';

// numeric → JS number, date → 'YYYY-MM-DD' string (avoid timezone shifts)
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(1082, (v) => v);

export const pool: pg.Pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 15,
  options: '-c search_path=app',
});

pool.on('error', (err) => console.error('[db] idle client error', err.message));

export async function q<T extends Row = Row>(text: string, params: unknown[] = []): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

export async function one<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const r = await pool.query<T>(text, params);
  return r.rows[0] || null;
}

export async function many<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const r = await pool.query<T>(text, params);
  return r.rows;
}

export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// Identifiers only ever come from the module registry, but quote them anyway.
export const ident = (s: string): string => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`Unsafe identifier: ${s}`);
  return `"${s}"`;
};
