import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { get, post, setAuthLostHandler } from './api.js';
import type { ApiError } from './api.js';
import type { Me, Meta, ModuleMeta } from './types';
import Logo from './Logo.jsx';
import { Icon, L, Spinner, initials, useToast } from './ui.jsx';
import { Login, MfaVerify, ForcedSetup } from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ListView from './pages/ListView.jsx';
import EditView from './pages/EditView.jsx';
import MediaLibrary from './pages/MediaLibrary.jsx';
import Enquiries, { EnquiryDetail } from './pages/Enquiries.jsx';
import Users from './pages/Users.jsx';
import Roles from './pages/Roles.jsx';
import Audit from './pages/Audit.jsx';
import Settings from './pages/Settings.jsx';
import Account from './pages/Account.jsx';

export type Phase = 'loading' | 'login' | 'mfa' | 'setup' | 'ready';

interface AppState {
  phase: Phase;
  me: Me | null;
  meta: Meta | null;
}

/** What useApp() returns. Only provided once signed in (phase "ready"), so me and meta are set. */
export interface AppContextValue {
  phase: Phase;
  me: Me;
  meta: Meta;
  /** Re-fetch /api/auth/me and /api/admin/meta */
  reload: () => Promise<void>;
  logout: () => Promise<void>;
}

const AppCtx = createContext<AppContextValue | null>(null);
export const useApp = () => useContext(AppCtx)!;

export default function App() {
  const [state, setState] = useState<AppState>({ phase: 'loading', me: null, meta: null });
  const nav = useNavigate();
  const loc = useLocation();
  const toast = useToast();
  const phaseRef = useRef<Phase>('loading');
  phaseRef.current = state.phase;

  const load = useCallback(async (): Promise<void> => {
    try {
      const me = await get<Me>('/api/auth/me');
      if (me.mustChangePassword || me.mfaSetupRequired) return setState({ phase: 'setup', me, meta: null });
      const meta = await get<Meta>('/api/admin/meta');
      setState({ phase: 'ready', me, meta });
    } catch (e) {
      if ((e as ApiError).mfa) setState({ phase: 'mfa', me: null, meta: null });
      else if ((e as ApiError).code === 'password_change_required' || (e as ApiError).code === 'mfa_setup_required') setState((s) => ({ ...s, phase: 'setup' }));
      else setState({ phase: 'login', me: null, meta: null });
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    setAuthLostHandler((err) => {
      if (err.code) { load(); return; }
      if (err.mfa) { setState({ phase: 'mfa', me: null, meta: null }); return; }
      // only announce an expiry if someone was actually signed in (not on a first visit)
      if (phaseRef.current === 'ready' || phaseRef.current === 'setup') toast('Your session ended. Please sign in again.', 'err');
      setState({ phase: 'login', me: null, meta: null });
    });
  }, [load, toast]);

  const logout = async () => { await post('/api/auth/logout').catch(() => {}); setState({ phase: 'login', me: null, meta: null }); nav('/'); };

  // Cast: ctx is only provided below once phase is 'ready', when me and meta are loaded.
  const ctx = useMemo(() => ({ ...state, reload: load, logout }) as AppContextValue, [state, load]); // eslint-disable-line react-hooks/exhaustive-deps

  if (state.phase === 'loading') return <Spinner />;
  if (state.phase === 'login') return <Login onDone={load} />;
  if (state.phase === 'mfa') return <MfaVerify onDone={load} onCancel={logout} />;
  if (state.phase === 'setup') return <ForcedSetup me={state.me} onDone={load} onCancel={logout} />;

  return (
    <AppCtx.Provider value={ctx}>
      <Shell key={loc.pathname.split('/')[1]}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/content/:module" element={<ListView />} />
          <Route path="/content/:module/new" element={<EditView />} />
          <Route path="/content/:module/:id" element={<EditView />} />
          <Route path="/media" element={<MediaLibrary />} />
          <Route path="/enquiries" element={<Enquiries />} />
          <Route path="/enquiries/:id" element={<EnquiryDetail />} />
          <Route path="/users" element={<Users />} />
          <Route path="/roles" element={<Roles />} />
          <Route path="/audit" element={<Audit />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/account" element={<Account />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </AppCtx.Provider>
  );
}

function IdleWatch() {
  const { me, logout } = useApp();
  const toast = useToast();
  const last = useRef(Date.now());
  const warned = useRef(false);
  useEffect(() => {
    const bump = () => { last.current = Date.now(); warned.current = false; };
    ['mousedown', 'keydown', 'scroll', 'touchstart'].forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const idleMs = (me?.sessionIdleMinutes || 30) * 60_000;
    const t = setInterval(() => {
      const idle = Date.now() - last.current;
      if (idle > idleMs) logout();
      else if (idle > idleMs - 120_000 && !warned.current) { warned.current = true; toast('You will be signed out in 2 minutes due to inactivity.', 'err'); }
      else if (idle < 60_000) get('/api/auth/me').catch(() => {}); // keep server session alive while active
    }, 60_000);
    return () => { clearInterval(t); ['mousedown', 'keydown', 'scroll', 'touchstart'].forEach((e) => window.removeEventListener(e, bump)); };
  }, [me, logout, toast]);
  return null;
}

function Shell({ children }: { children?: ReactNode }) {
  const { me, meta, logout } = useApp();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const groups = useMemo(() => {
    const g: Record<string, ModuleMeta[]> = {};
    meta.modules.forEach((m) => { (g[m.group] ||= []).push(m); });
    return g;
  }, [meta]);
  useEffect(() => setOpen(false), [loc.pathname]);
  const s = meta.system;
  return (
    <div className="shell">
      <IdleWatch />
      <aside className={`side ${open ? 'open' : ''}`}>
        <div className="side-brand"><Logo height={30} id="side" /><div /></div>
        <nav aria-label="Admin">
          <NavLink end to="/" className="nav"><Icon name="dashboard" /> Dashboard</NavLink>
          {s.enquiries && <NavLink to="/enquiries" className="nav"><Icon name="inbox" /> Enquiries</NavLink>}
          {s.media && <NavLink to="/media" className="nav"><Icon name="media" /> Media library</NavLink>}
          {Object.entries(groups).map(([g, mods]) => (
            <div key={g}>
              <h6>{g}</h6>
              {mods.map((m) => <NavLink key={m.key} to={`/content/${m.key}`} className="nav"><Icon name={m.icon} /> {m.label}</NavLink>)}
            </div>
          ))}
          {(s.users || s.roles || s.audit || s.settings) && <h6>Administration</h6>}
          {s.users && <NavLink to="/users" className="nav"><Icon name="user" /> Users</NavLink>}
          {s.roles && <NavLink to="/roles" className="nav"><Icon name="shield" /> Roles & permissions</NavLink>}
          {s.audit && <NavLink to="/audit" className="nav"><Icon name="history" /> Audit log</NavLink>}
          {s.settings && <NavLink to="/settings" className="nav"><Icon name="settings" /> Settings</NavLink>}
        </nav>
        <div className="side-foot">
          <div className="avatar">{initials(me.user.name)}</div>
          <div className="who"><b>{me.user.name}</b><span>{me.user.roleLabel}</span></div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="btn ghost icon menu-btn" onClick={() => setOpen(!open)} aria-label="Menu"><L.Menu /></button>
          <Crumbs />
          <div className="spacer" />
          <a className="btn ghost sm" href={import.meta.env.VITE_WEBSITE_URL || 'http://localhost:35001'} target="_blank" rel="noreferrer"><L.ExternalLink /> View website</a>
          <NavLink to="/account" className="btn ghost sm"><L.UserRound /> Account</NavLink>
          <button className="btn ghost sm" onClick={logout}><L.LogOut /> Sign out</button>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

function Crumbs() {
  const loc = useLocation();
  const { meta } = useApp();
  const parts = loc.pathname.split('/').filter(Boolean);
  const label: Record<string, string> = { media: 'Media library', enquiries: 'Enquiries', users: 'Users', roles: 'Roles', audit: 'Audit log', settings: 'Settings', account: 'Account' };
  let items: [string, string][] = [['/', 'Dashboard']];
  if (parts[0] === 'content') {
    const m = meta.modules.find((x) => x.key === parts[1]);
    items.push([`/content/${parts[1]}`, m?.label || parts[1]]);
    if (parts[2]) items.push(['', parts[2] === 'new' ? `New ${m?.singular?.toLowerCase()}` : `#${parts[2]}`]);
  } else if (parts[0]) {
    items.push([`/${parts[0]}`, label[parts[0]] || parts[0]]);
    if (parts[1]) items.push(['', `#${parts[1]}`]);
  }
  if (items.length === 1) items = [['', 'Dashboard']];
  return (
    <div className="crumbs">
      {items.map(([to, l], i) => (
        <span key={i} className="row" style={{ gap: 8 }}>
          {i > 0 && <L.ChevronRight size={14} />}
          {i === items.length - 1 ? <b>{l}</b> : <NavLink to={to}>{l}</NavLink>}
        </span>
      ))}
    </div>
  );
}
