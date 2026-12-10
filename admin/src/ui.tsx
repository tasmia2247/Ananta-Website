import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { DependencyList, ReactNode } from 'react';
import * as L from 'lucide-react';
import type { LucideIcon, LucideProps } from 'lucide-react';
import type { MediaAsset } from './types';

export const ICONS: Record<string, LucideIcon> = {
  layers: L.Layers, chart: L.BarChart3, file: L.FileText, flag: L.Flag, users: L.Users, factory: L.Factory, pin: L.MapPin, building: L.Building2,
  cog: L.Cog, grid: L.LayoutGrid, shirt: L.Shirt, folder: L.Folder, spark: L.Sparkles, handshake: L.Handshake, badge: L.BadgeCheck, trophy: L.Trophy,
  leaf: L.Leaf, lock: L.Lock, tag: L.Tag, news: L.Newspaper, play: L.PlayCircle, download: L.Download, briefcase: L.Briefcase, menu: L.Menu,
  redirect: L.CornerUpRight, dashboard: L.LayoutDashboard, media: L.Images, inbox: L.Inbox, user: L.UserCog, shield: L.ShieldCheck, history: L.History, settings: L.Settings2,
};
export interface IconProps extends LucideProps {
  /** Key of ICONS; unknown or missing names render a circle */
  name?: string;
}
export const Icon = ({ name, ...p }: IconProps) => { const C = (name && ICONS[name]) || L.Circle; return <C {...p} />; };
export { L };

// ── Toasts ────────────────────────────────────────────────────────────────
export type ToastKind = 'info' | 'ok' | 'err';
export type ToastFn = (msg: ReactNode, kind?: ToastKind) => void;
interface ToastItem { id: string; msg: ReactNode; kind: ToastKind }
export interface ProviderProps { children?: ReactNode }

const ToastCtx = createContext<ToastFn>(() => {});
export function ToastProvider({ children }: ProviderProps) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback<ToastFn>((msg, kind = 'info') => {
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
export interface ModalProps {
  title?: string;
  onClose?: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}
export function Modal({ title, onClose, children, footer, wide }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', k);
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not(.x)')?.focus();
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

export interface ConfirmOptions {
  title?: string;
  message?: ReactNode;
  /** Confirm button label */
  confirm?: string;
  danger?: boolean;
}
export type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;
interface ConfirmState extends ConfirmOptions { resolve: (v: boolean) => void }

const ConfirmCtx = createContext<ConfirmFn>(async () => false);
export function ConfirmProvider({ children }: ProviderProps) {
  const [state, setState] = useState<ConfirmState | null>(null);
  const confirm = useCallback<ConfirmFn>((opts) => new Promise<boolean>((resolve) => setState({ ...opts, resolve })), []);
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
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
export interface BadgeProps {
  /** Status/kind; becomes a class name and the default label */
  s?: string | null;
  children?: ReactNode;
}
export const Badge = ({ s, children }: BadgeProps) => <span className={`badge ${s || ''}`}>{children || String(s || '').replace(/_/g, ' ')}</span>;
export const Spinner = () => <div className="loading"><div className="spin" /></div>;
export interface EmptyProps {
  icon?: string;
  title?: ReactNode;
  children?: ReactNode;
}
export const Empty = ({ icon = 'folder', title = 'Nothing here yet', children }: EmptyProps) => (
  <div className="empty"><Icon name={icon} /><div style={{ fontWeight: 700, color: 'var(--ink)' }}>{title}</div>{children && <div className="small" style={{ marginTop: 4 }}>{children}</div>}</div>
);

export interface PagerProps {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}
export function Pager({ page, pageSize, total, onPage }: PagerProps) {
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

export interface AsyncState<T> {
  loading: boolean;
  data: T | null;
  error: Error | null;
}
export interface AsyncResult<T> extends AsyncState<T> {
  reload: () => void;
  setData: (d: T | null | ((prev: T | null) => T | null)) => void;
}
export function useAsync<T = any>(fn: () => Promise<T>, deps: DependencyList): AsyncResult<T> {
  const [state, setState] = useState<AsyncState<T>>({ loading: true, data: null, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    fn().then((data) => live && setState({ loading: false, data, error: null }))
      .catch((error) => live && setState({ loading: false, data: null, error }));
    return () => { live = false; };
  }, [...deps, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: () => setTick((t) => t + 1), setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? (d as (prev: T | null) => T | null)(s.data) : d })) };
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export const initials = (n: string | null | undefined) => String(n || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();

type MediaLike = Pick<MediaAsset, 'path' | 'variants'>;
export function mediaUrl(m: MediaLike, w?: number): string;
export function mediaUrl(m: MediaLike | null | undefined, w?: number): string | null;
export function mediaUrl(m: MediaLike | null | undefined, w = 480): string | null { return m ? (m.variants?.[w] || m.variants?.[960] || m.path) : null; }
