import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '..');

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable ${name} (see server/.env)`);
  return v;
}

export const config = {
  port: Number(process.env.PORT || 3500),
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  databaseUrl: need('DATABASE_URL'),
  migrateDatabaseUrl: process.env.MIGRATE_DATABASE_URL || need('DATABASE_URL'),
  jwtSecret: need('JWT_SECRET'),
  revalidateSecret: process.env.REVALIDATE_SECRET || '',
  websiteUrl: process.env.WEBSITE_URL || 'http://localhost:35001',
  adminUrl: process.env.ADMIN_URL || 'http://localhost:3500',
  uploadDir: path.join(ROOT, 'uploads'),
  adminDir: path.resolve(ROOT, '..', 'admin'),
  session: {
    idleMinutes: Number(process.env.SESSION_IDLE_MINUTES || 30),
    absoluteHours: Number(process.env.SESSION_ABSOLUTE_HOURS || 8),
  },
  lockout: { maxAttempts: 5, minutes: 15 },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Ananta Companies <no-reply@ananta.com.bd>',
  },
  upload: {
    maxImageMB: 15,
    maxDocumentMB: 25,
    maxVideoMB: 200,
  },
};
