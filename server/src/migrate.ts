// Creates / evolves the schema from the module registry. Idempotent: safe to re-run.
// Runs as the schema owner; the application itself connects as a DML-only role.
import pg from 'pg';
import { config } from './config.ts';
import { MODULES } from './modules.ts';
import type { FieldDef } from './types.ts';

const colType = (f: FieldDef): string => {
  switch (f.type) {
    case 'string': case 'slug': case 'phone': case 'email':
      return `varchar(${f.max || 255})`;
    case 'url': return 'varchar(500)';
    case 'select': return 'varchar(60)';
    case 'text': case 'richtext': return 'text';
    case 'int': return 'integer';
    case 'decimal': return 'numeric(18,4)';
    case 'date': return 'date';
    case 'datetime': return 'timestamptz';
    case 'bool': return 'boolean';
    case 'media': case 'document': case 'ref': return 'integer';
    case 'refs': case 'media_multi': return 'integer[]';
    case 'json': case 'keyvalue': case 'blocks': return 'jsonb';
    default: throw new Error(`Unknown field type ${f.type}`);
  }
};

const colDefault = (f: FieldDef): string => {
  if (f.type === 'refs' || f.type === 'media_multi') return " DEFAULT '{}'";
  if (f.type === 'keyvalue' || f.type === 'blocks' || f.type === 'json') return " DEFAULT '[]'::jsonb";
  if (f.default === undefined) return '';
  if (f.type === 'bool') return ` DEFAULT ${f.default ? 'true' : 'false'}`;
  if (f.type === 'int' || f.type === 'decimal') return ` DEFAULT ${Number(f.default)}`;
  return ` DEFAULT '${String(f.default).replace(/'/g, "''")}'`;
};

const SYSTEM_SQL = `
CREATE TABLE IF NOT EXISTS roles (
  id serial PRIMARY KEY,
  name varchar(60) UNIQUE NOT NULL,
  label varchar(120) NOT NULL,
  description text,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  name varchar(120) NOT NULL,
  email varchar(200) NOT NULL,
  password_hash text NOT NULL,
  role_id integer NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  status varchar(20) NOT NULL DEFAULT 'active',
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  last_login_ip varchar(80),
  mfa_enabled boolean NOT NULL DEFAULT false,
  mfa_secret text,
  must_change_password boolean NOT NULL DEFAULT false,
  password_changed_at timestamptz,
  created_by integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_uq ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  mfa_passed boolean NOT NULL DEFAULT false,
  ip varchar(80),
  user_agent text,
  revoked boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS media_assets (
  id serial PRIMARY KEY,
  filename varchar(255) NOT NULL,
  original_name varchar(255),
  path varchar(500) NOT NULL,
  mime varchar(120) NOT NULL,
  kind varchar(20) NOT NULL,
  size integer NOT NULL,
  width integer,
  height integer,
  variants jsonb NOT NULL DEFAULT '{}'::jsonb,
  title varchar(200),
  alt_text varchar(300),
  caption text,
  category varchar(60),
  is_private boolean NOT NULL DEFAULT false,
  status varchar(20) NOT NULL DEFAULT 'published',
  replaced_at timestamptz,
  created_by integer,
  updated_by integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE media_assets ADD COLUMN IF NOT EXISTS palette jsonb;

CREATE TABLE IF NOT EXISTS enquiries (
  id serial PRIMARY KEY,
  type varchar(20) NOT NULL,
  name varchar(120) NOT NULL,
  company varchar(160),
  country varchar(80),
  email varchar(200) NOT NULL,
  phone varchar(40),
  subject varchar(200),
  product_interest varchar(200),
  estimated_requirement varchar(200),
  material_category varchar(160),
  position varchar(160),
  vacancy_id integer,
  message text,
  cv_media_id integer REFERENCES media_assets(id) ON DELETE SET NULL,
  consent boolean NOT NULL DEFAULT false,
  status varchar(20) NOT NULL DEFAULT 'new',
  assigned_to integer REFERENCES users(id) ON DELETE SET NULL,
  source_page varchar(300),
  ip varchar(80),
  user_agent text,
  email_status varchar(20) DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS enquiries_status_idx ON enquiries (status, created_at DESC);

CREATE TABLE IF NOT EXISTS enquiry_events (
  id serial PRIMARY KEY,
  enquiry_id integer NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  user_id integer REFERENCES users(id) ON DELETE SET NULL,
  kind varchar(20) NOT NULL,          -- note | status | assign
  body text,
  from_value varchar(120),
  to_value varchar(120),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY,
  user_id integer,
  user_email varchar(200),
  action varchar(40) NOT NULL,
  module varchar(60) NOT NULL,
  record_id varchar(60),
  summary varchar(300),
  before jsonb,
  after jsonb,
  ip varchar(80),
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_module_idx ON audit_logs (module, record_id);

CREATE TABLE IF NOT EXISTS revisions (
  id serial PRIMARY KEY,
  module varchar(60) NOT NULL,
  record_id integer NOT NULL,
  data jsonb NOT NULL,
  created_by integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS revisions_rec_idx ON revisions (module, record_id, created_at DESC);

CREATE TABLE IF NOT EXISTS site_settings (
  key varchar(100) PRIMARY KEY,
  value jsonb,
  grp varchar(60) NOT NULL DEFAULT 'general',
  label varchar(160) NOT NULL,
  type varchar(20) NOT NULL DEFAULT 'string',
  help text,
  sensitive boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  updated_by integer,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_outbox (
  id serial PRIMARY KEY,
  to_addr varchar(300) NOT NULL,
  subject varchar(300) NOT NULL,
  body text NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'queued',
  error text,
  attempts integer NOT NULL DEFAULT 0,
  related varchar(80),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

CREATE TABLE IF NOT EXISTS download_events (
  id bigserial PRIMARY KEY,
  document_id integer NOT NULL,
  ip_hash varchar(80),
  created_at timestamptz NOT NULL DEFAULT now()
);
`;

const GOVERNANCE = `
  status varchar(20) NOT NULL DEFAULT 'draft',
  sort_order integer NOT NULL DEFAULT 0,
  owner varchar(120),
  review_date date,
  created_by integer,
  updated_by integer,
  published_by integer,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()`;

async function main() {
  const client = new pg.Client({ connectionString: config.migrateDatabaseUrl });
  await client.connect();
  const run = (sql: string) => client.query(sql);
  try {
    await run('CREATE SCHEMA IF NOT EXISTS app');
    await run('SET search_path = app');
    await run(`ALTER ROLE ananta_app SET search_path = app`).catch(() => {});
    await run(`ALTER ROLE current_user SET search_path = app`).catch(() => {});
    await run(SYSTEM_SQL);

    // 1) tables + columns
    for (const m of MODULES) {
      await run(`CREATE TABLE IF NOT EXISTS "${m.table}" (id serial PRIMARY KEY, ${GOVERNANCE})`);
      for (const f of m.fields) {
        await run(`ALTER TABLE "${m.table}" ADD COLUMN IF NOT EXISTS "${f.name}" ${colType(f)}${colDefault(f)}`);
      }
      await run(`CREATE INDEX IF NOT EXISTS "${m.table}_status_idx" ON "${m.table}" (status, sort_order)`);
      for (const f of m.fields.filter((x) => x.unique)) {
        const hasLocale = m.fields.some((x) => x.name === 'locale');
        const cols = hasLocale ? `"${f.name}", locale` : `"${f.name}"`;
        await run(`CREATE UNIQUE INDEX IF NOT EXISTS "${m.table}_${f.name}_uq" ON "${m.table}" (${cols})`);
      }
    }

    // 2) foreign keys (after all tables exist). Deletion of referenced rows is blocked.
    for (const m of MODULES) {
      for (const f of m.fields) {
        let target = null;
        if (f.type === 'media') target = 'media_assets';
        if (f.type === 'document') target = 'download_documents';
        if (f.type === 'ref') target = f.ref;
        if (!target) continue;
        const name = `${m.table}_${f.name}_fk`.slice(0, 63);
        const exists = await client.query('SELECT 1 FROM pg_constraint WHERE conname = $1', [name]);
        if (!exists.rowCount) {
          await run(`ALTER TABLE "${m.table}" ADD CONSTRAINT "${name}" FOREIGN KEY ("${f.name}") REFERENCES "${target}"(id) ON DELETE RESTRICT`);
        }
      }
    }

    // 3) least privilege for the application role
    await run(`GRANT USAGE ON SCHEMA app TO ananta_app`);
    await run(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA app TO ananta_app`);
    await run(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA app TO ananta_app`);
    // The audit log is append-only for the application.
    await run(`REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM ananta_app`);

    console.log(`✔ Schema ready: ${MODULES.length} content modules + system tables.`);
  } finally {
    await client.end();
  }
}

main().catch((e) => { console.error('Migration failed:', e.message); process.exit(1); });
