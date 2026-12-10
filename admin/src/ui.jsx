import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as L from 'lucide-react';

export const ICONS = {
  layers: L.Layers, chart: L.BarChart3, file: L.FileText, flag: L.Flag, users: L.Users, factory: L.Factory, pin: L.MapPin, building: L.Building2,
  cog: L.Cog, grid: L.LayoutGrid, shirt: L.Shirt, folder: L.Folder, spark: L.Sparkles, handshake: L.Handshake, badge: L.BadgeCheck, trophy: L.Trophy,
  leaf: L.Leaf, lock: L.Lock, tag: L.Tag, news: L.Newspaper, play: L.PlayCircle, download: L.Download, briefcase: L.Briefcase, menu: L.Menu,
  redirect: L.CornerUpRight, dashboard: L.LayoutDashboard, media: L.Images, inbox: L.Inbox, user: L.UserCog, shield: L.ShieldCheck, history: L.History, settings: L.Settings2,
};
export const Icon = ({ name, ...p }) => { const C = ICONS[name] || L.Circle; return <C {...p} />; };
export { L };

// ── Toasts ────────────────────────────────────────────────────────────────
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((msg, kind = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setItems((x) => [...x, { id, msg, kind }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), kind === 'err' ? 7000 : 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.kind === 'err' ? <L.AlertTriangle /> : t.kind === 'ok' ? <L.CheckCircle2 /> : <L.Info />}<span>{t.msg}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ── Modal / confirm ───────────────────────────────────────────────────────
export function Modal({ title, onClose, children, footer, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', k);
    const prev = document.activeElement;
    ref.current?.querySelector('input, select, textarea, button:not(.x)')?.focus();
    return () => { document.removeEventListener('keydown', k); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-h"><h3>{title}</h3><button className="btn ghost icon x" onClick={onClose} aria-label="Close"><L.X /></button></div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

const ConfirmCtx = createContext(async () => false);
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const confirm = useCallback((opts) => new Promise((resolve) => setState({ ...opts, resolve })), []);
  const close = (v) => { state?.resolve(v); setState(null); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {state && (
        <Modal title={state.title || 'Are you sure?'} onClose={() => close(false)}
          footer={<><button className="btn" onClick={() => close(false)}>Cancel</button><button className={`btn ${state.danger ? 'danger' : 'primary'}`} onClick={() => close(true)}>{state.confirm || 'Confirm'}</button></>}>
          <p style={{ margin: 0 }}>{state.message}</p>
        </Modal>
      )}
    </ConfirmCtx.Provider>
  );
}
export const useConfirm = () => useContext(ConfirmCtx);

// ── Small pieces ──────────────────────────────────────────────────────────
export const Badge = ({ s, children }) => <span className={`badge ${s || ''}`}>{children || String(s || '').replace(/_/g, ' ')}</span>;
export const Spinner = () => <div className="loading"><div className="spin" /></div>;
export const Empty = ({ icon = 'folder', title = 'Nothing here yet', children }) => (
  <div className="empty"><Icon name={icon} /><div style={{ fontWeight: 700, color: 'var(--ink)' }}>{title}</div>{children && <div className="small" style={{ marginTop: 4 }}>{children}</div>}</div>
);

export function Pager({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="pager">
      <span>{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}` : '0 results'}</span>
      <div className="row">
        <button className="btn sm" disabled={page <= 1} onClick={() => onPage(page - 1)}><L.ChevronLeft /> Prev</button>
        <span>Page {page} / {pages}</span>
        <button className="btn sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <L.ChevronRight /></button>
      </div>
    </div>
  );
}

export function useAsync(fn, deps) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    fn().then((data) => live && setState({ loading: false, data, error: null }))
      .catch((error) => live && setState({ loading: false, data: null, error }));
    return () => { live = false; };
  }, [...deps, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: () => setTick((t) => t + 1), setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export const initials = (n) => String(n || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();

export const mediaUrl = (m, w = 480) => (m ? (m.variants?.[w] || m.variants?.[960] || m.path) : null);
