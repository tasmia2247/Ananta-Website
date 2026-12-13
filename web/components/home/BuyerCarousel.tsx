'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import Link from 'next/link';
import Img from '@/components/Img';
import { Arrow } from '@/components/Icons';
import type { Media } from '@/lib/types';

export interface Buyer {
  id: number | string;
  name: string;
  /** Only buyers approved to show their logo carry one here; it is shown exactly as uploaded. */
  logo?: Media | null;
}

export interface BuyerCarouselProps {
  buyers: Buyer[];
  title: string;
}

/** Fabric close-ups behind the cards (server/scripts/ananta-buyer-fabrics-2026-12.mjs). */
const FABRICS = Array.from({ length: 7 }, (_, i) => `/images/buyers/fabric-${String(i + 1).padStart(2, '0')}.jpg`);
const GROUP = 8;

/**
 * Clients as a 3D card carousel on a navy and beige backdrop: each brand is a fabric
 * card with its logo on a plate (or its name, when there is no logo to show). The centre card
 * is lifted and edged in gold; the cards either side turn away in perspective.
 * Arrows, the side cards, swipe/drag and the arrow keys move it; it also steps on its own
 * while in view, pausing under the pointer or keyboard focus.
 */
export default function BuyerCarousel({ buyers, title }: BuyerCarouselProps) {
  const n = buyers.length;
  const [cur, setCur] = useState(0);
  const root = useRef<HTMLElement>(null);
  const hold = useRef({ hover: false, focus: false, visible: false });
  const drag = useRef<{ x: number } | null>(null);
  const dragged = useRef(false);

  const go = useCallback((i: number) => setCur(((i % n) + n) % n), [n]);

  // Step on its own while the section is on screen and nobody is using it.
  useEffect(() => {
    const el = root.current;
    if (!el || n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(([e]) => { hold.current.visible = e.isIntersecting; }, { threshold: 0.35 });
    io.observe(el);
    const t = setInterval(() => {
      const h = hold.current;
      if (h.visible && !h.hover && !h.focus && !document.hidden) setCur((c) => (c + 1) % n);
    }, 3400);
    return () => { clearInterval(t); io.disconnect(); };
  }, [n]);

  const down = (e: RPointerEvent) => { drag.current = { x: e.clientX }; };
  const up = (e: RPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 40) { dragged.current = true; setTimeout(() => { dragged.current = false; }, 0); go(cur + (dx < 0 ? 1 : -1)); }
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  };

  if (!n) return null;
  const groups = Math.ceil(n / GROUP);

  return (
    <section ref={root} className="bc" data-tone="dark" aria-roledescription="carousel" aria-label="Clients"
      onPointerEnter={() => { hold.current.hover = true; }} onPointerLeave={() => { hold.current.hover = false; }}
      onFocus={() => { hold.current.focus = true; }} onBlur={() => { hold.current.focus = false; }} onKeyDown={key}>
      <span className="bc-drape" aria-hidden="true" />
      <span className="bc-drape b" aria-hidden="true" />
      <div className="wrap bc-head">
        <div>
          <span className="eyebrow">Clients</span>
          <h2 className="bc-title">{title}</h2>
        </div>
        <div className="bc-nav">
          <button type="button" className="prev" onClick={() => go(cur - 1)} aria-label="Previous brand"><Arrow size={16} style={{ transform: 'scaleX(-1)' }} /></button>
          <button type="button" className="next" onClick={() => go(cur + 1)} aria-label="Next brand"><Arrow size={16} /></button>
        </div>
      </div>

      <div className="bc-stage" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
        {buyers.map((b, i) => {
          let d = (i - cur) % n;
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
          const ad = Math.min(Math.abs(d), 3);
          return (
            <button key={b.id} type="button" className={`bc-card${d === 0 ? ' on' : ''}`} data-ad={ad}
              style={{ '--d': d, '--ad': ad } as CSSProperties} tabIndex={ad > 1 ? -1 : 0}
              aria-label={b.name} aria-current={d === 0 ? 'true' : undefined}
              onClick={() => { if (!dragged.current && d !== 0) go(i); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="bc-fab" src={FABRICS[i % FABRICS.length]} alt="" loading="lazy" decoding="async" draggable={false} />
              <span className="bc-shade" />
              {b.logo
                ? <span className="bc-plate"><Img media={b.logo} alt={`${b.name} logo`} sizes="160px" /></span>
                : <b className="bc-word">{b.name}</b>}
              <span className="bc-name">{b.name}</span>
            </button>
          );
        })}
      </div>

      <div className="wrap bc-foot">
        <div className="bc-dots" role="group" aria-label="Choose brands">
          {Array.from({ length: groups }, (_, g) => (
            <button key={g} type="button" className={Math.floor(cur / GROUP) === g ? 'on' : ''} onClick={() => go(g * GROUP)}
              aria-label={`Brands ${g * GROUP + 1} to ${Math.min(n, (g + 1) * GROUP)}`} />
          ))}
        </div>
        <span className="bc-count" aria-live="polite"><b>{String(cur + 1).padStart(2, '0')}</b> / {String(n).padStart(2, '0')} · {buyers[cur].name}</span>
        <Link href="/clients" className="bc-all">All clients <Arrow size={15} /></Link>
      </div>
    </section>
  );
}
