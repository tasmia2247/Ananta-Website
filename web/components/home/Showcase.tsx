'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import type { Media } from '@/lib/types';
import Img from '../Img';
import Swatches from '../Swatches';
import { Arrow } from '../Icons';

/**
 * "Interactive showcase": products float on a soft powder stage.
 * They bob gently, drift against the cursor by depth, slide at different speeds while the page
 * scrolls, and one click brings a piece forward with its name, colours and a link.
 * Scroll · Select · Explore.
 */
// x / y = centre of the piece in % of the stage, w = width in % of stage width, d = depth (bigger = closer)
const SPOTS = [
  { x: 11, y: 26, w: 12, d: 0.72 },
  { x: 33, y: 20, w: 15.5, d: 1.12 },
  { x: 57, y: 24, w: 11, d: 0.78 },
  { x: 81, y: 22, w: 14, d: 1.02 },
  { x: 21, y: 72, w: 14.5, d: 1.08 },
  { x: 44, y: 70, w: 11, d: 0.7 },
  { x: 66, y: 74, w: 15, d: 1.15 },
  { x: 90, y: 70, w: 10, d: 0.66 },
];
const SPOTS_M = [
  { x: 24, y: 17, w: 34, d: 1 },
  { x: 74, y: 14, w: 28, d: 0.8 },
  { x: 70, y: 48, w: 36, d: 1.12 },
  { x: 24, y: 52, w: 28, d: 0.78 },
  { x: 30, y: 84, w: 33, d: 1.05 },
  { x: 76, y: 82, w: 27, d: 0.75 },
];
// Four pieces or fewer: one row on desktop, a 2 x 2 grid on phones, on a shorter stage (`.sc-stage.compact`).
const SPOTS_4 = [
  { x: 14, y: 50, w: 15, d: 0.8 },
  { x: 38, y: 46, w: 17, d: 1.1 },
  { x: 62, y: 52, w: 14, d: 0.75 },
  { x: 86, y: 48, w: 16, d: 1.0 },
];
// Two pieces: side by side, centred.
const SPOTS_2 = [
  { x: 36, y: 48, w: 17, d: 1.05 },
  { x: 64, y: 52, w: 17, d: 0.9 },
];
const SPOTS_M2 = [
  { x: 28, y: 48, w: 40, d: 1 },
  { x: 72, y: 52, w: 40, d: 0.9 },
];
const SPOTS_M4 = [
  { x: 27, y: 27, w: 36, d: 1 },
  { x: 74, y: 23, w: 31, d: 0.8 },
  { x: 72, y: 72, w: 36, d: 1.1 },
  { x: 26, y: 76, w: 31, d: 0.78 },
];

/** One floating piece: a product, or a category that links to its range (`href`). */
export interface ShowcaseItem {
  id: number | string;
  name: string;
  category?: string;
  summary?: string | null;
  media?: Media | null;
  slug?: string;
  /** Link target; defaults to `/products/<slug>`. */
  href?: string;
}

export interface ShowcaseProps {
  items?: ShowcaseItem[];
  title?: string;
  /** Replaces the default "Ananta / title" header row. */
  head?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export default function Showcase({ items = [], title = 'Interactive showcase', head = null, children = null, className = '' }: ShowcaseProps) {
  const stage = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLButtonElement | null)[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [mobile, setMobile] = useState(false);
  const selRef = useRef<number | null>(null);
  selRef.current = sel;

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)');
    const on = () => setMobile(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const compact = items.length <= 4;
  const two = items.length <= 2;
  const spots = mobile ? (two ? SPOTS_M2 : compact ? SPOTS_M4 : SPOTS_M) : (two ? SPOTS_2 : compact ? SPOTS_4 : SPOTS);
  const list = items.slice(0, spots.length);

  useEffect(() => {
    const st = stage.current;
    if (!st) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = st.clientWidth, H = st.clientHeight;
    const ro = new ResizeObserver(() => { W = st.clientWidth; H = st.clientHeight; });
    ro.observe(st);
    const m = { x: 0, y: 0, tx: 0, ty: 0 };
    const k: { f: number; o?: number }[] = list.map(() => ({ f: 0 })); // per-piece "selected" factor 0..1
    const move = (e: PointerEvent) => {
      const r = st.getBoundingClientRect();
      m.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      m.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    };
    const leave = () => { m.tx = 0; m.ty = 0; };
    st.addEventListener('pointermove', move);
    st.addEventListener('pointerleave', leave);

    let raf = 0, visible = false;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    }, { rootMargin: '120px' });
    io.observe(st);

    function tick(t: number) {
      raf = 0;
      m.x += (m.tx - m.x) * 0.06;
      m.y += (m.ty - m.y) * 0.06;
      const r = st!.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1.2, Math.max(-0.2, (vh - r.top) / (vh + r.height))) - 0.5; // -0.5..0.5 through the viewport
      const s = selRef.current;
      list.forEach((_, i) => {
        const el = els.current[i];
        if (!el) return;
        const sp = spots[i];
        const kk = k[i];
        kk.f += ((s === i ? 1 : 0) - kk.f) * 0.085;
        const others = s !== null && s !== i ? 1 : 0;
        kk.o = (kk.o || 0) + (others - (kk.o || 0)) * 0.08;
        const cx = (sp.x / 100) * W, cy = (sp.y / 100) * H;
        const bob = still ? 0 : Math.sin(t * 0.0007 + i * 1.9) * 7 * sp.d;
        const rot = still ? 0 : Math.sin(t * 0.0005 + i * 2.3) * 1.4;
        const drift = still ? 0 : -p * 220 * (sp.d - 0.55);
        const px = -m.x * 34 * sp.d, py = -m.y * 22 * sp.d;
        // pushed away from the centre while another piece is selected
        const ax = (cx - W / 2) * 0.32 * kk.o, ay = (cy - H / 2) * 0.32 * kk.o;
        let x = cx + px + ax, y = cy + py + bob + drift + ay;
        // selected piece flies to the focus point
        const fx = mobile ? W / 2 : W * 0.36, fy = mobile ? H * 0.36 : H / 2;
        x += (fx - x) * kk.f;
        y += (fy - y) * kk.f;
        const pieceW = (sp.w / 100) * W;
        // the compact stage is shorter, so size the selected piece as if it were the full-height stage
        const big = Math.min((mobile ? W * 0.62 : Math.max(H, compact ? 600 : 0) * 0.62 * 0.8) / pieceW, 3.2);
        const sc = 1 + (big - 1) * kk.f;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${(rot * (1 - kk.f)).toFixed(2)}deg) scale(${sc.toFixed(3)})`;
        el.style.zIndex = String(kk.f > 0.02 ? 50 : Math.round(sp.d * 10));
      });
      if (visible) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel(null); };
    window.addEventListener('keydown', esc);
    return () => {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
      st.removeEventListener('pointermove', move); st.removeEventListener('pointerleave', leave);
      window.removeEventListener('keydown', esc);
    };
  }, [mobile, list.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!list.length) return null;
  const cur = sel !== null ? list[sel] : null;

  return (
    <section className={`sc ${className}`.trim()} data-tone="light">
      {head ? <div className="wrap sc-headin">{head}</div> : (
      <div className="wrap sc-head">
        <span className="sc-mark">Ananta</span>
        <span className="sc-sub">{title}</span>
        <span className="sc-rule" />
      </div>
      )}

      <div ref={stage} className={`sc-stage${compact ? ' compact' : ''}${two ? ' two' : ''}${hover !== null ? ' is-hover' : ''}${sel !== null ? ' is-sel' : ''}`}
        onClick={(e) => { if (e.target === e.currentTarget) setSel(null); }}>
        {list.map((p, i) => (
          <button key={p.id} type="button" ref={(el) => { els.current[i] = el; }}
            className={`sc-piece${hover === i ? ' on' : ''}${sel === i ? ' sel' : ''}`}
            style={{ width: `${spots[i].w}%`, '--d': spots[i].d } as CSSProperties}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(i)} onBlur={() => setHover(null)}
            onClick={() => setSel(sel === i ? null : i)}
            aria-pressed={sel === i} aria-label={`${p.name}, ${p.category}`}>
            <span className="sc-mount"><Img media={p.media} alt="" sizes="(max-width: 760px) 60vw, 30vw" /></span>
            <span className="sc-tag"><b>No. {String(i + 1).padStart(2, '0')}</b>{p.name}</span>
          </button>
        ))}

        <div className={`sc-info${cur ? ' show' : ''}`} aria-live="polite">
          {cur && (
            <>
              <span className="sc-k">No. {String(sel! + 1).padStart(2, '0')} · {cur.category}</span>
              <h3 className="sc-name">{cur.name}</h3>
              {cur.summary && <p className="sc-sum">{cur.summary}</p>}
              <Swatches palette={cur.media?.palette} n={4} variant="dots" />
              <div className="sc-acts">
                <Link href={cur.href || `/products/${cur.slug}`} className="btn">{cur.href ? 'View range' : 'View piece'}<span className="arr"><Arrow size={16} /></span></Link>
                <button type="button" className="sc-close" onClick={() => setSel(null)}>Close</button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="wrap sc-foot">
        <span className="sc-rule" />
        <b>Denim&nbsp;&nbsp;/&nbsp;&nbsp;Woven</b>
        <span>{sel !== null ? 'Click outside or press Esc to return' : 'Scroll · Select · Explore'}</span>
        <small>Ananta collection&nbsp;&nbsp;/&nbsp;&nbsp;Made in Bangladesh since 1992</small>
      </div>
      {children}
    </section>
  );
}
