'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Entry } from '@/lib/types';
import Img from '../Img';
import TiltCard from '../TiltCard';
import { UNIT_LABEL } from '../UnitCard';
import { Arrow, ArrowUR } from '../Icons';

const TONES = [
  ['#2F5F82', '#1A2742'], ['#3A7096', '#1F2E4D'], ['#244B68', '#1A2742'],
  ['#7FA9C7', '#2B3D62'], ['#2F5F82', '#1F2E4D'], ['#3A7096', '#1A2742'],
];

/** Horizontal, drag/scroll-snapping carousel of business units with prev/next controls. */
export interface GroupCarouselProps {
  /** Business units (slug, name, short_name, unit_type, tagline, cover media). */
  units?: Entry[];
}

export default function GroupCarousel({ units = [] }: GroupCarouselProps) {
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    const upd = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    upd();
    el.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    // drag to scroll with a mouse
    let down = false, sx = 0, sl = 0, moved = false;
    // drag mode (which disables the card links) starts only once the mouse really moves, so a plain click opens the card
    const pd = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; down = true; moved = false; sx = e.clientX; sl = el.scrollLeft; };
    const pm = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 6) { moved = true; el.classList.add('dragging'); }
      if (moved) el.scrollLeft = sl - dx;
    };
    const pu = () => { down = false; el.classList.remove('dragging'); };
    const click = (e: MouseEvent) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } };
    el.addEventListener('pointerdown', pd);
    window.addEventListener('pointermove', pm);
    window.addEventListener('pointerup', pu);
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('scroll', upd); window.removeEventListener('resize', upd);
      el.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu);
      el.removeEventListener('click', click, true);
    };
  }, []);

  const step = (dir: number) => {
    const el = track.current;
    const card = el?.querySelector('.gc-card');
    if (el && card) el.scrollBy({ left: dir * (card.getBoundingClientRect().width + 20), behavior: 'smooth' });
  };

  return (
    <div className="gc">
      <div className="gc-track" ref={track} data-cursor="Drag">
        {units.map((u, n) => {
          const [a, b] = TONES[n % TONES.length];
          return (
            <TiltCard key={u.id} as={Link} href={`/business-units#${u.slug}`} className="gc-card" max={6} data-cursor="Visit" draggable={false}>
              <div className="gc-media" style={{ '--a': a, '--b': b } as CSSProperties}>
                {u.cover ? <Img media={u.cover} alt="" sizes="(max-width: 700px) 80vw, 420px" /> : (
                  <div className="gc-art" aria-hidden="true">
                    <svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeDasharray="2 5" /><ellipse cx="100" cy="100" rx="38" ry="92" fill="none" stroke="currentColor" strokeDasharray="2 5" /><path d="M8 100h184M20 60h160M20 140h160" stroke="currentColor" strokeDasharray="2 5" /></svg>
                    <span>{u.short_name}</span>
                  </div>
                )}
              </div>
              <div className="gc-body tilt-pop">
                <div className="gc-k">{String(n + 1).padStart(2, '0')} · {UNIT_LABEL[u.unit_type] || 'Business unit'}</div>
                <h3>{u.name}</h3>
                {u.tagline && <p>{u.tagline}</p>}
              </div>
              <span className="gc-go" aria-hidden="true"><ArrowUR size={18} /></span>
            </TiltCard>
          );
        })}
      </div>
      <div className="gc-nav">
        <button className="gc-btn" onClick={() => step(-1)} disabled={edge.start} aria-label="Previous companies"><Arrow size={18} style={{ transform: 'scaleX(-1)' }} /></button>
        <button className="gc-btn" onClick={() => step(1)} disabled={edge.end} aria-label="Next companies"><Arrow size={18} /></button>
      </div>
    </div>
  );
}
