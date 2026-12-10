import crypto from 'node:crypto';
import { config } from './config.ts';
import { MODULE_MAP } from './modules.ts';
import type { Request, RequestHandler } from 'express';
import type { PermissionHolder } from './types.ts';

// ── Secret encryption (MFA secrets at rest) ────────────────────────────────
const KEY = crypto.createHash('sha256').update(`mfa:${config.jwtSecret}`).digest();

export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
}

export function decrypt(blob: string): string {
  const [iv, tag, enc] = blob.split('.').map((s) => Buffer.from(s, 'base64url'));
  const d = crypto.createDecipheriv('aes-256-gcm', KEY, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}

// ── Password policy ────────────────────────────────────────────────────────
export function passwordProblems(pw: string, { email, name }: { email?: string | null; name?: string | null } = {}): string[] {
  const p: string[] = [];
  if (typeof pw !== 'string' || pw.length < 12) p.push('at least 12 characters');
  if (!/[a-z]/.test(pw || '')) p.push('a lowercase letter');
  if (!/[A-Z]/.test(pw || '')) p.push('an uppercase letter');
  if (!/\d/.test(pw || '')) p.push('a number');
  if (!/[^A-Za-z0-9]/.test(pw || '')) p.push('a symbol');
  const low = (pw || '').toLowerCase();
  if (email && low.includes(email.split('@')[0].toLowerCase())) p.push('not contain your email name');
  if (name && name.length > 3 && low.includes(name.toLowerCase().split(' ')[0])) p.push('not contain your name');
  if (/^(password|ananta|admin)/i.test(pw || '')) p.push('not start with a common word');
  return p;
}

export function tempPassword(): string {
  const base = crypto.randomBytes(9).toString('base64url');
  return `An${base}#7`;
}

// ── RBAC ───────────────────────────────────────────────────────────────────
// role.permissions = { __all: true } | { "*": [actions], "<module>": [actions] }
// Restricted modules (e.g. investor content) are never covered by "*".
export function can(user: PermissionHolder | null | undefined, moduleKey: string, action: string): boolean {
  if (!user || !user.permissions) return false;
  const p = user.permissions;
  if (p.__all) return true;
  if (Array.isArray(p[moduleKey]) && p[moduleKey].includes(action)) return true;
  const mod = MODULE_MAP[moduleKey];
  const restricted = mod?.restricted || ['users', 'roles', 'settings', 'audit', 'enquiries'].includes(moduleKey);
  if (!restricted && Array.isArray(p['*']) && p['*'].includes(action)) return true;
  return false;
}

export function requirePerm(moduleKey: string | ((req: Request) => string), action: string): RequestHandler {
  return (req, res, next) => {
    const key = typeof moduleKey === 'function' ? moduleKey(req) : moduleKey;
    if (can(req.user, key, action)) return next();
    res.status(403).json({ error: `You do not have permission to ${action} ${key.replace(/_/g, ' ')}.` });
  };
}

export const ipOf = (req: Request): string => (req.ip || req.socket?.remoteAddress || '').replace('::ffff:', '');
export const hashIp = (ip: string): string => crypto.createHash('sha256').update(`${ip}:${config.jwtSecret}`).digest('hex').slice(0, 32);
