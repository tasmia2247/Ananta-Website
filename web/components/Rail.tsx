'use client';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import Link from 'next/link';
import Img from './Img';
import { Arrow } from './Icons';
import type { Media } from '@/lib/types';

/** One piece on the rail. */
export interface RailItem {
  id: number | string;
  slug?: string;
  name: string;
  media?: Media | null;
  /** Shown above the name when the piece is chosen. */
  category?: string | null;
}

export interface RailProps {
  items?: RailItem[];
  label?: string;
  /**
   * Show every piece on rails that wrap onto several lines (the All products view).
   * Each piece is a link to its page with its name underneath; there is no single chosen piece.
   */
  rows?: boolean;
}

interface RailState {
  phys: { a: number; v: number }[];
  kick: ((i: number, amt: number) => void) | null;
  wake?: () => void;
}

/**
 * Clothes rail: products hang on hangers along a rail.
 * Brushing the cursor through them swings them (a damped pendulum each), dragging or scrolling
 * the rail makes them lag behind, and the chosen piece lifts with its name below.
 */
export default function Rail({ items = [], label = 'The Ananta rail', rows = false }: RailProps) {
  const view = useRef<HTMLDivElement>(null);
  const swings = useRef<(HTMLSpanElement | null)[]>([]);
  const st = useRef<RailState>({ phys: [], kick: null });
  const [sel, setSel] = useState(0);
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const phys = items.map(() => ({ a: 0, v: 0 }));
    st.current.phys = phys;
    const kick = (i: number, amt: number) => { if (!still && phys[i]) phys[i].v += amt; };
    st.current.kick = kick;

    let raf = 0, visible = false, lastX: number | null = null, lastScroll = v.scrollLeft;
    const wake = () => { if (visible && !raf) raf = requestAnimationFrame(tick); };

    // Brush through the clothes: horizontal cursor speed pushes the pieces near the cursor.
    const move = (e: PointerEvent) => {
      if (lastX === null) { lastX = e.clientX; return; }
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      swings.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - e.clientX);
        if (d < r.width * 0.75 && e.clientY > r.top - 30 && e.clientY < r.bottom) kick(i, Math.max(-2.4, Math.min(2.4, dx * 0.09)) * (1 - d / (r.width * 0.75)));
      });
      wake();
    };
    const leave = () => { lastX = null; };
    // Moving the rail: the clothes lag behind it.
    const scroll = () => {
      const ds = v.scrollLeft - lastScroll;
      lastScroll = v.scrollLeft;
      phys.forEach((_, i) => kick(i, Math.max(-1.6, Math.min(1.6, -ds * 0.05))));
      wake();
    };
    v.addEventListener('pointermove', move);
    v.addEventListener('pointerleave', leave);
    v.addEventListener('scroll', scroll, { passive: true });

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });
    io.observe(v);

    function tick() {
      raf = 0;
      let busy = false;
      phys.forEach((p, i) => {
        p.v += -p.a * 0.035 - p.v * 0.045; // spring back + air drag
        p.a = Math.max(-20, Math.min(20, p.a + p.v));
        if (Math.abs(p.a) > 0.02 || Math.abs(p.v) > 0.02) busy = true;
        else { p.a = 0; p.v = 0; }
        const el = swings.current[i];
        if (el) el.style.setProperty('--sw', `${p.a.toFixed(2)}deg`);
      });
      if (busy && visible) raf = requestAnimationFrame(tick);
    }
    st.current.wake = wake;
    return () => {
      cancelAnimationFrame(raf); io.disconnect();
      v.removeEventListener('pointermove', move); v.removeEventListener('pointerleave', leave); v.removeEventListener('scroll', scroll);
    };
  }, [items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drag the rail with the mouse (touch already scrolls natively).
  const dr = useRef<{ x: number; s: number; moved: boolean } | null>(null);
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    dr.current = { x: e.clientX, s: view.current!.scrollLeft, moved: false };
  };
  const dmove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dr.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 5 && !d.moved) { d.moved = true; setDrag(true); }
    if (d.moved) view.current!.scrollLeft = d.s - dx;
  };
  const up = () => { if (dr.current?.moved) setTimeout(() => setDrag(false), 0); dr.current = null; };

  const choose = (i: number) => {
    if (dr.current?.moved || drag) return;
    setSel(i);
    st.current.kick?.(i, i > sel ? -3 : 3);
    st.current.wake?.();
  };
  const step = (dir: number) => {
    const v = view.current!;
    v.scrollBy({ left: dir * v.clientWidth * 0.6, behavior: 'smooth' });
  };

  if (!items.length) return null;
  const cur = items[sel] || items[0];

  const hanger = (i: number) => (
    <>
      <svg className="rail-hanger" viewBox="0 0 120 62" aria-hidden="true">
        <path d="M60 30 V20 c0-5 7-6 7-12 a7 7 0 0 0 -14 0" />
        <path d="M60 30 L9 55 q-5 3 0 4 H111 q5-1 0-4 Z" />
      </svg>
      <span className="rail-tag">No. {String(i + 1).padStart(2, '0')}</span>
    </>
  );

  // All products: several rails, one link per piece, brushing past still swings them.
  if (rows) {
    return (
      <section className="rail-sec rows" data-tone="light" aria-label={label}>
        <div ref={view} className="rail-view">
          <div className="rail-track">
            {items.map((p, i) => (
              <Link key={p.id} href={`/products/${p.slug}`} className="rail-item" data-cursor="View" draggable={false}>
                <span className="rail-swing" ref={(el) => { swings.current[i] = el; }}>
                  {hanger(i)}
                  <span className="rail-cloth"><Img media={p.media} alt="" sizes="(max-width: 760px) 44vw, 220px" /></span>
                </span>
                <span className="rail-lbl">{p.category && <small>{p.category}</small>}<b>{p.name}</b></span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rail-sec" data-tone="light">
      <div className="wrap rail-head">
        <span>New collection</span><i />
        <span>{label}</span>
        <div className="rail-nav">
          <button type="button" onClick={() => step(-1)} aria-label="Scroll rail left"><Arrow size={15} style={{ transform: 'scaleX(-1)' }} /></button>
          <button type="button" onClick={() => step(1)} aria-label="Scroll rail right"><Arrow size={15} /></button>
        </div>
      </div>

      <div ref={view} className={`rail-view${drag ? ' dragging' : ''}`} onPointerDown={down} onPointerMove={dmove} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        <div className="rail-track" style={{ '--n': items.length } as CSSProperties}>
          <span className="rail-bar" aria-hidden="true" />
          {items.map((p, i) => (
            <button key={p.id} type="button" className={`rail-item${sel === i ? ' sel' : ''}`} onClick={() => choose(i)}
              aria-pressed={sel === i} aria-label={p.name} draggable={false}>
              <span className="rail-swing" ref={(el) => { swings.current[i] = el; }}>
                {hanger(i)}
                <span className="rail-cloth"><Img media={p.media} alt="" sizes="220px" /></span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="wrap rail-cap" aria-live="polite">
        <span key={`k${cur.id}`} className="rail-k">{cur.category}</span>
        <b key={`n${cur.id}`} className="rail-name">{cur.name}</b>
        <Link href={`/products/${cur.slug}`} className="btn">View piece<span className="arr"><Arrow size={16} /></span></Link>
        <small className="rail-hint-d">Drag the rail · brush past to swing · click to choose</small>
        <small className="rail-hint-m">Swipe the rail · tap to choose</small>
      </div>
    </section>
  );
}
