import { Router } from 'express';
import type { CookieOptions, NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { config } from '../config.ts';
import { one, q } from '../db.ts';
import { audit } from '../audit.ts';
import { decrypt, encrypt, ipOf, passwordProblems } from '../security.ts';
import { getSetting } from '../settings.ts';
import type { AuthUser, SessionRow } from '../types.ts';

authenticator.options = { window: 1 };
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(12).toString('hex'), 12);

const SID = 'ananta_sid';
const CSRF = 'ananta_csrf';
/** Payload of the session JWT kept in the SID cookie (see startSession). */
interface SessionClaims { sid: string; uid: number }

/** The users-table columns the sign-in, MFA and password routes read (plus the joined role name). */
interface UserRow {
  id: number;
  name: string;
  email: string;
  status: string;
  password_hash: string;
  failed_attempts: number;
  locked_until: Date | null;
  mfa_enabled: boolean;
  mfa_secret: string | null;
  role?: string;
}

const cookieBase: CookieOptions = { httpOnly: true, sameSite: 'strict', secure: config.isProd, path: '/' };

// ── CSRF: double-submit cookie. The SPA echoes the readable cookie in a header.
export function issueCsrf(req: Request, res: Response): string {
  let token: string | undefined = req.cookies?.[CSRF];
  if (!token) {
    token = crypto.randomBytes(24).toString('base64url');
    res.cookie(CSRF, token, { ...cookieBase, httpOnly: false });
  }
  return token;
}

export function csrfGuard(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const c: string | undefined = req.cookies?.[CSRF];
  const h = req.get('x-csrf-token');
  if (c && h && c.length === h.length && crypto.timingSafeEqual(Buffer.from(c), Buffer.from(h))) return next();
  return res.status(403).json({ error: 'Security token missing or expired. Refresh the page and try again.' });
}

async function loadUser(userId: number) {
  return one<AuthUser>(
    `SELECT u.id, u.name, u.email, u.status, u.mfa_enabled, u.must_change_password, u.last_login_at,
            r.name AS role, r.label AS role_label, r.permissions
       FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`, [userId]);
}

async function mfaRequiredFor(user: { role: string }) {
  const roles = (await getSetting('security.mfa_required_roles')) || [];
  return Array.isArray(roles) && roles.includes(user.role);
}

// ── Authentication middleware for every /api/admin route ───────────────────
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token: string | undefined = req.cookies?.[SID];
    if (!token) return res.status(401).json({ error: 'Not signed in.' });
    let claims: SessionClaims;
    try { claims = jwt.verify(token, config.jwtSecret) as SessionClaims; } catch { return res.status(401).json({ error: 'Session expired.' }); }
    const s = await one<SessionRow>('SELECT * FROM sessions WHERE id = $1', [claims.sid]);
    const now = Date.now();
    if (!s || s.revoked || new Date(s.expires_at).getTime() < now
      || now - new Date(s.last_seen_at).getTime() > config.session.idleMinutes * 60_000) {
      res.clearCookie(SID, cookieBase);
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    const user = await loadUser(s.user_id);
    if (!user || user.status !== 'active') return res.status(401).json({ error: 'Account is not active.' });
    if (user.mfa_enabled && !s.mfa_passed) return res.status(401).json({ error: 'Two-factor verification required.', mfa: true });
    if (now - new Date(s.last_seen_at).getTime() > 60_000) {
      q('UPDATE sessions SET last_seen_at = now() WHERE id = $1', [s.id]).catch(() => {});
    }
    req.user = user;
    req.session = s;
    // Force MFA enrolment / password change before any other admin action
    const path = req.originalUrl;
    if (!path.startsWith('/api/auth/')) {
      if (user.must_change_password) return res.status(403).json({ error: 'Please change your temporary password first.', code: 'password_change_required' });
      if (!user.mfa_enabled && await mfaRequiredFor(user)) return res.status(403).json({ error: 'Two-factor authentication must be set up for your role.', code: 'mfa_setup_required' });
    }
    next();
  } catch (e) { next(e); }
}

async function startSession(req: Request, res: Response, user: { id: number }, mfaPassed: boolean) {
  const id = crypto.randomUUID();
  const expires = new Date(Date.now() + config.session.absoluteHours * 3600_000);
  await q(`INSERT INTO sessions (id, user_id, expires_at, mfa_passed, ip, user_agent) VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, user.id, expires, mfaPassed, ipOf(req), req.get('user-agent')?.slice(0, 300)]);
  const token = jwt.sign({ sid: id, uid: user.id }, config.jwtSecret, { expiresIn: `${config.session.absoluteHours}h` });
  res.cookie(SID, token, { ...cookieBase, maxAge: config.session.absoluteHours * 3600_000 });
  return id;
}

const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' } });
const mfaLimiter = rateLimit({ windowMs: 10 * 60_000, limit: 15, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many codes tried. Wait a few minutes.' } });

export const authRouter = Router();

authRouter.get('/csrf', (req, res) => res.json({ token: issueCsrf(req, res) }));

authRouter.post('/login', loginLimiter, csrfGuard, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const generic = { error: 'Email or password is incorrect.' };
  const u = await one<UserRow>('SELECT u.*, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE lower(u.email) = $1', [email]);
  if (!u) {
    await bcrypt.compare(password, DUMMY_HASH); // equalise timing for unknown accounts
    await audit(req, 'login_failed', 'auth', null, { summary: `Unknown account ${email.slice(0, 80)}` });
    return res.status(401).json(generic);
  }
  if (u.status !== 'active') {
    await audit(req, 'login_failed', 'auth', u.id, { summary: 'Inactive account', user: u });
    return res.status(401).json(generic);
  }
  if (u.locked_until && new Date(u.locked_until) > new Date()) {
    await audit(req, 'login_blocked', 'auth', u.id, { summary: 'Account locked', user: u });
    return res.status(423).json({ error: 'This account is temporarily locked after repeated failed sign-ins. Try again later or ask an administrator.' });
  }
  const ok = await bcrypt.compare(password, u.password_hash);
  if (!ok) {
    const attempts = u.failed_attempts + 1;
    const lock = attempts >= config.lockout.maxAttempts;
    await q(`UPDATE users SET failed_attempts = $2, locked_until = $3 WHERE id = $1`,
      [u.id, lock ? 0 : attempts, lock ? new Date(Date.now() + config.lockout.minutes * 60_000) : null]);
    await audit(req, lock ? 'account_locked' : 'login_failed', 'auth', u.id, { summary: lock ? `Locked for ${config.lockout.minutes} min` : `Attempt ${attempts}`, user: u });
    return res.status(401).json(generic);
  }
  await q(`UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = now(), last_login_ip = $2 WHERE id = $1`, [u.id, ipOf(req)]);
  await startSession(req, res, u, !u.mfa_enabled);
  await audit(req, 'login', 'auth', u.id, { summary: u.mfa_enabled ? 'Password accepted, awaiting MFA' : 'Signed in', user: u });
  res.json({ ok: true, mfaRequired: u.mfa_enabled });
});

authRouter.post('/mfa/verify', mfaLimiter, csrfGuard, async (req, res) => {
  const token: string = req.cookies?.[SID];
  let claims: SessionClaims;
  try { claims = jwt.verify(token, config.jwtSecret) as SessionClaims; } catch { return res.status(401).json({ error: 'Session expired.' }); }
  const s = await one<SessionRow>('SELECT * FROM sessions WHERE id = $1 AND NOT revoked AND expires_at > now()', [claims.sid]);
  if (!s) return res.status(401).json({ error: 'Session expired.' });
  const u = await one<UserRow>('SELECT * FROM users WHERE id = $1', [s.user_id]);
  const code = String(req.body?.code || '').replace(/\s/g, '');
  if (!u?.mfa_secret || !authenticator.check(code, decrypt(u.mfa_secret))) {
    await audit(req, 'mfa_failed', 'auth', u?.id, { user: u });
    return res.status(401).json({ error: 'That code is not valid. Check your authenticator app.' });
  }
  await q('UPDATE sessions SET mfa_passed = true, last_seen_at = now() WHERE id = $1', [s.id]);
  await audit(req, 'mfa_passed', 'auth', u.id, { user: u });
  res.json({ ok: true });
});

authRouter.post('/logout', csrfGuard, async (req, res) => {
  const token: string = req.cookies?.[SID];
  try {
    const { sid, uid } = jwt.verify(token, config.jwtSecret) as SessionClaims;
    await q('UPDATE sessions SET revoked = true WHERE id = $1', [sid]);
    await audit(req, 'logout', 'auth', uid, { user: { id: uid } });
  } catch { /* already gone */ }
  res.clearCookie(SID, cookieBase);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const u = req.user!;
  res.json({
    user: { id: u.id, name: u.name, email: u.email, role: u.role, roleLabel: u.role_label, mfaEnabled: u.mfa_enabled, lastLoginAt: u.last_login_at },
    permissions: u.permissions,
    mustChangePassword: u.must_change_password,
    mfaSetupRequired: !u.mfa_enabled && await mfaRequiredFor(u),
    sessionIdleMinutes: config.session.idleMinutes,
  });
});

authRouter.post('/password', requireAuth, csrfGuard, async (req, res) => {
  const { current, next } = req.body || {};
  const u = (await one<UserRow>('SELECT * FROM users WHERE id = $1', [req.user!.id]))!;
  if (!(await bcrypt.compare(String(current || ''), u.password_hash))) return res.status(400).json({ error: 'Current password is incorrect.' });
  const problems = passwordProblems(next, u);
  if (problems.length) return res.status(400).json({ error: `New password must have ${problems.join(', ')}.` });
  if (await bcrypt.compare(next, u.password_hash)) return res.status(400).json({ error: 'Choose a password you have not used just now.' });
  await q('UPDATE users SET password_hash = $2, must_change_password = false, password_changed_at = now(), updated_at = now() WHERE id = $1',
    [u.id, await bcrypt.hash(next, 12)]);
  await q('UPDATE sessions SET revoked = true WHERE user_id = $1 AND id <> $2', [u.id, req.session!.id]);
  await audit(req, 'password_changed', 'auth', u.id);
  res.json({ ok: true });
});

authRouter.post('/mfa/setup', requireAuth, csrfGuard, async (req, res) => {
  const secret = authenticator.generateSecret();
  const uri = authenticator.keyuri(req.user!.email, 'Ananta Admin', secret);
  await q('UPDATE users SET mfa_secret = $2 WHERE id = $1 AND mfa_enabled = false', [req.user!.id, encrypt(secret)]);
  res.json({ qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }), secret });
});

authRouter.post('/mfa/enable', requireAuth, csrfGuard, async (req, res) => {
  const u = (await one<UserRow>('SELECT * FROM users WHERE id = $1', [req.user!.id]))!;
  const code = String(req.body?.code || '').replace(/\s/g, '');
  if (!u.mfa_secret || !authenticator.check(code, decrypt(u.mfa_secret))) return res.status(400).json({ error: 'That code is not valid. Scan the QR code again and enter the current 6-digit code.' });
  await q('UPDATE users SET mfa_enabled = true WHERE id = $1', [u.id]);
  await q('UPDATE sessions SET mfa_passed = true WHERE id = $1', [req.session!.id]);
  await audit(req, 'mfa_enabled', 'auth', u.id);
  res.json({ ok: true });
});

authRouter.post('/mfa/disable', requireAuth, csrfGuard, async (req, res) => {
  if (await mfaRequiredFor(req.user!)) return res.status(400).json({ error: 'Your role requires two-factor authentication.' });
  const u = (await one<UserRow>('SELECT * FROM users WHERE id = $1', [req.user!.id]))!;
  const code = String(req.body?.code || '').replace(/\s/g, '');
  if (!u.mfa_secret || !authenticator.check(code, decrypt(u.mfa_secret))) return res.status(400).json({ error: 'That code is not valid.' });
  await q('UPDATE users SET mfa_enabled = false, mfa_secret = NULL WHERE id = $1', [u.id]);
  await audit(req, 'mfa_disabled', 'auth', u.id);
  res.json({ ok: true });
});
