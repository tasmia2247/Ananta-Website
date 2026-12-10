import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import { post } from '../api.js';
import Logo from '../Logo.jsx';
import { L } from '../ui.jsx';
import type { Me } from '../types';

/** Response of POST /api/auth/mfa/setup. */
interface MfaSetupInfo { qr: string; secret: string }

// Cursor-reactive dotted globe drawn on a 2D canvas (lightweight, no WebGL).
function GlobeArt() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext('2d')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w: number, h: number, dpr: number, raf: number; let rot = 0; const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const N = 900; const pts: [number, number, number][] = [];
    for (let i = 0; i < N; i++) { // fibonacci sphere
      const y = 1 - (i / (N - 1)) * 2; const r = Math.sqrt(1 - y * y); const th = Math.PI * (3 - Math.sqrt(5)) * i;
      pts.push([Math.cos(th) * r, y, Math.sin(th) * r]);
    }
    const resize = () => { dpr = Math.min(devicePixelRatio, 2); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const move = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); mouse.tx = ((e.clientX - b.left) / b.width - 0.5) * 2; mouse.ty = ((e.clientY - b.top) / b.height - 0.5) * 2; };
    const draw = () => {
      mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
      if (!reduce) rot += 0.0022;
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * 0.36; const cx = w * 0.58 + mouse.x * 18; const cy = h * 0.4 + mouse.y * 12;
      const ry = rot + mouse.x * 0.6; const rx = -0.35 + mouse.y * 0.35;
      // rings
      ctx.strokeStyle = 'rgba(207,226,240,.10)'; ctx.lineWidth = 1;
      for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.ellipse(cx, cy, R * (1 + k * 0.18), R * (1 + k * 0.18) * 0.28, -0.25, 0, Math.PI * 2); ctx.stroke(); }
      for (const [x0, y0, z0] of pts) {
        const x1 = x0 * Math.cos(ry) - z0 * Math.sin(ry); const z1 = x0 * Math.sin(ry) + z0 * Math.cos(ry);
        const y2 = y0 * Math.cos(rx) - z1 * Math.sin(rx); const z2 = y0 * Math.sin(rx) + z1 * Math.cos(rx);
        const a = (z2 + 1) / 2;
        ctx.fillStyle = `rgba(${Math.round(120 + 87 * a)},${Math.round(170 + 56 * a)},${Math.round(205 + 35 * a)},${0.08 + a * 0.85})`;
        const s = 0.6 + a * 1.6;
        ctx.fillRect(cx + x1 * R - s / 2, cy + y2 * R - s / 2, s, s);
      }
      raf = requestAnimationFrame(draw);
    };
    resize(); draw();
    addEventListener('resize', resize); addEventListener('pointermove', move);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('pointermove', move); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
}

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-art">
        <GlobeArt />
        <div style={{ position: 'relative' }}><Logo height={36} id="auth" /></div>
        <div className="copy">
          <div className="eyebrow" style={{ color: '#9cc0dc' }}>Content management</div>
          <h2>Infinite craft.<br /><em>One control room.</em></h2>
          <p>Manage the Ananta Companies website: slides, business units, products, certifications, news and enquiries, with approvals and a full audit trail.</p>
        </div>
      </div>
      <div className="auth-form">{children}</div>
    </div>
  );
}

const Err = ({ e }: { e: string }) => (e ? <div className="alert bad mb"><L.AlertTriangle /><span>{e}</span></div> : null);

export function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await post('/api/auth/login', { email, password }); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate>
        <div className="eyebrow">Ananta Companies</div>
        <h1>Sign in</h1>
        <p className="muted mb">Use your personal administrator account. Shared accounts are not permitted.</p>
        <Err e={err} />
        <div className="field"><label htmlFor="em">Email</label><input id="em" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div className="field">
          <label htmlFor="pw">Password</label>
          <div style={{ position: 'relative' }}>
            <input id="pw" className="input" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button type="button" className="btn ghost icon" style={{ position: 'absolute', right: 3, top: 3 }} onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <L.EyeOff /> : <L.Eye />}</button>
          </div>
        </div>
        <button className="btn primary block" style={{ height: 46 }} disabled={busy || !email || !password}>{busy ? 'Signing in…' : 'Sign in'} <L.ArrowRight /></button>
        <p className="small muted" style={{ marginTop: 18 }}>After 5 failed attempts the account is locked for 15 minutes. Forgotten your password? Ask a super administrator to reset it.</p>
      </form>
    </AuthLayout>
  );
}

export function MfaVerify({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await post('/api/auth/mfa/verify', { code }); onDone(); } catch (x) { setErr((x as Error).message); setCode(''); } finally { setBusy(false); }
  };
  return (
    <AuthLayout>
      <form onSubmit={submit}>
        <div className="eyebrow">Two-factor authentication</div>
        <h1>Verify it’s you</h1>
        <p className="muted mb">Enter the 6-digit code from your authenticator app.</p>
        <Err e={err} />
        <div className="field"><input className="input otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus aria-label="Code" /></div>
        <button className="btn primary block" style={{ height: 46 }} disabled={busy || code.length < 6}>Verify</button>
        <button type="button" className="btn ghost block mt" onClick={onCancel}>Use another account</button>
      </form>
    </AuthLayout>
  );
}

export function PasswordForm({ onDone, submitLabel = 'Update password' }: { onDone: () => void; submitLabel?: string }) {
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const rules: [boolean, string][] = [[f.next.length >= 12, '12+ characters'], [/[a-z]/.test(f.next) && /[A-Z]/.test(f.next), 'Upper & lower case'], [/\d/.test(f.next), 'A number'], [/[^A-Za-z0-9]/.test(f.next), 'A symbol']];
  const ok = rules.every((r) => r[0]) && f.next === f.confirm && f.current;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await post('/api/auth/password', { current: f.current, next: f.next }); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form onSubmit={submit}>
      <Err e={err} />
      <div className="field"><label>Current / temporary password</label><input className="input" type="password" autoComplete="current-password" value={f.current} onChange={set('current')} /></div>
      <div className="field"><label>New password</label><input className="input" type="password" autoComplete="new-password" value={f.next} onChange={set('next')} />
        <div className="row wrap" style={{ gap: 6 }}>{rules.map(([pass, l]) => <span key={l} className={`badge ${pass ? 'published' : 'draft'}`}>{l}</span>)}</div>
      </div>
      <div className="field"><label>Confirm new password</label><input className="input" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} />
        {f.confirm && f.confirm !== f.next && <span className="err">Passwords do not match.</span>}</div>
      <button className="btn primary block" disabled={!ok || busy}>{submitLabel}</button>
    </form>
  );
}

export function MfaSetup({ onDone }: { onDone: () => void }) {
  const [setup, setSetup] = useState<MfaSetupInfo | null>(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { post<MfaSetupInfo>('/api/auth/mfa/setup').then(setSetup).catch((x: Error) => setErr(x.message)); }, []);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr('');
    try { await post('/api/auth/mfa/enable', { code }); onDone(); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <form onSubmit={submit}>
      <Err e={err} />
      <ol className="small muted" style={{ paddingLeft: 18 }}>
        <li>Open an authenticator app (Microsoft Authenticator, Google Authenticator, 1Password…).</li>
        <li>Scan this QR code, or enter the key manually.</li>
        <li>Type the 6-digit code it shows.</li>
      </ol>
      {setup ? <><img className="qr" src={setup.qr} width="200" height="200" alt="QR code for authenticator app" /><code className="secret">{setup.secret}</code></> : <div className="loading"><div className="spin" /></div>}
      <div className="field mt"><input className="input otp" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-label="Code" /></div>
      <button className="btn primary block" disabled={code.length < 6}>Turn on two-factor authentication</button>
    </form>
  );
}

export function ForcedSetup({ me, onDone, onCancel }: { me: Me | null; onDone: () => void; onCancel: () => void }) {
  const step = me?.mustChangePassword ? 'password' : 'mfa';
  return (
    <AuthLayout>
      <div className="box">
        <div className="eyebrow">Secure your account · Step {step === 'password' ? 1 : 2}</div>
        <h1>{step === 'password' ? 'Choose a password' : 'Set up 2-step sign-in'}</h1>
        <p className="muted mb">{step === 'password' ? 'Replace the temporary password you were given with your own.' : 'Your role requires two-factor authentication before you can manage content.'}</p>
        {step === 'password' ? <PasswordForm onDone={onDone} submitLabel="Save and continue" /> : <MfaSetup onDone={onDone} />}
        <button type="button" className="btn ghost block mt" onClick={onCancel}>Sign out</button>
      </div>
    </AuthLayout>
  );
}
