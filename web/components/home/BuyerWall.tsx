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
 * Clients as an even index grid: a numbered cell per brand with its name in the serif.
 * Hovering a cell lifts the name and brings the brand's logo in above it; on touch screens
 * the logo is always shown.
 */
export default function BuyerWall({ buyers, title }: BuyerWallProps) {
  const root = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '0px 0px -15% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={root} className={`sec light bw${seen ? ' in' : ''}`} data-tone="light" aria-label="Clients">
      <div className="wrap">
        <div className="bw-head">
          <div>
            <span className="eyebrow">Clients</span>
            <h2 className="h2">{title}</h2>
          </div>
          <div className="bw-count" aria-hidden="true"><b>{buyers.length}</b><span>brands<br />we make for</span></div>
          <Link href="/clients" className="link">All clients <Arrow size={16} /></Link>
        </div>

        <ul className="bw-grid">
          {buyers.map((x, i) => (
            <li key={x.id} className={x.logo ? '' : 'nologo'} style={{ '--i': i } as React.CSSProperties}>
              <span className="bw-no">{String(i + 1).padStart(2, '0')}</span>
              <span className="bw-logo" aria-hidden="true">{x.logo ? <Img media={x.logo} alt="" sizes="64px" /> : x.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2)}</span>
              <span className="bw-name">{x.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
