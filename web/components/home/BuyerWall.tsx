'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Img from '@/components/Img';
import { Arrow } from '@/components/Icons';
import type { Media } from '@/lib/types';

export interface Buyer {
  id: number | string;
  name: string;
  /** Only buyers approved to show their logo carry one here. */
  logo?: Media | null;
}

export interface BuyerWallProps {
  buyers: Buyer[];
  title: string;
}

/**
 * Clients as a typographic wall: every brand name set large in the serif, numbered like a
 * swing tag. Hovering a name dims the rest and floats its logo (or a woven-label card when
 * there is no logo) beside the cursor. On touch screens each name carries a small logo chip.
 */
export default function BuyerWall({ buyers, title }: BuyerWallProps) {
  const root = useRef<HTMLElement>(null);
  const float = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState<number | null>(null);
  const [seen, setSeen] = useState(false);

  // Names rise in one after another when the section comes into view.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '0px 0px -15% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The floating card eases after the cursor and tilts with its speed.
  useEffect(() => {
    const el = root.current, f = float.current;
    if (!el || !f || !window.matchMedia('(hover: hover)').matches) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0, first = true;
    const tick = () => {
      const k = still ? 1 : 0.16;
      const dx = (tx - x) * k;
      x += dx; y += (ty - y) * k;
      f.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${Math.max(-12, Math.min(12, dx * 0.5)).toFixed(2)}deg)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      tx = e.clientX + 28; ty = e.clientY - 70;
      if (first) { x = tx; y = ty; first = false; }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const leave = () => { first = true; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, []);

  const b = cur === null ? null : buyers[cur];

  return (
    <section ref={root} className={`sec light bw${seen ? ' in' : ''}`} data-tone="light" aria-label="Clients">
      <div className="wrap bw-grid">
        <div className="bw-side">
          <span className="eyebrow">Clients</span>
          <h2 className="h2">{title}</h2>
          <div className="bw-count" aria-hidden="true"><b>{String(buyers.length).padStart(2, '0')}</b><span>brands<br />we make for</span></div>
          <Link href="/clients" className="link">All clients <Arrow size={16} /></Link>
        </div>

        <ul className={`bw-list${cur !== null ? ' hot' : ''}`} onPointerLeave={() => setCur(null)}>
          {buyers.map((x, i) => (
            <li key={x.id} style={{ '--i': i } as React.CSSProperties} className={cur === i ? 'on' : ''}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') setCur(i); }}>
              <span className="bw-no">{String(i + 1).padStart(2, '0')}</span>
              {x.logo && <span className="bw-chip" aria-hidden="true"><Img media={x.logo} alt="" sizes="40px" /></span>}
              <span className="bw-name">{x.name}</span>
            </li>
          ))}
        </ul>
      </div>

      <div ref={float} className={`bw-float${b ? ' show' : ''}`} aria-hidden="true">
        {buyers.map((x, i) => (
          <div key={x.id} className={`bw-card${cur === i ? ' on' : ''}${x.logo ? '' : ' label'}`}>
            {x.logo ? <Img media={x.logo} alt="" sizes="180px" /> : <><small>Made for</small><b>{x.name}</b><i>Ananta · Dhaka</i></>}
          </div>
        ))}
      </div>
    </section>
  );
}
