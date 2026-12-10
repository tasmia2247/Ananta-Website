'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import type { Entry } from '@/lib/types';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Img from '../Img';

gsap.registerPlugin(ScrollTrigger);

/** Milestones scroll sideways while the section is pinned. Falls back to native horizontal scroll on touch / reduced motion. */
export interface TimelineProps {
  /** Milestones (year, title, description, optional media). */
  items?: Entry[];
  /** Section heading, shown above the track. */
  children?: ReactNode;
}

export default function Timeline({ items = [], children }: TimelineProps) {
  const sec = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const tr = track.current, sc = sec.current; // React clears refs before cleanup runs
    if (!tr || !sc) return undefined;
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const dist = () => Math.max(tr.scrollWidth - window.innerWidth, 0);
      const tween = gsap.to(tr, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: {
          trigger: sc, start: 'top top', end: () => `+=${dist()}`, pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: (st) => { if (bar.current) bar.current.style.transform = `scaleX(${st.progress})`; },
        },
      });
      return () => tween.scrollTrigger?.kill();
    });
    return () => mm.revert();
  }, [items.length]);
  return (
    <section ref={sec} className="dark tl" data-tone="dark" style={{ padding: 'clamp(90px,12vh,140px) 0 clamp(60px,8vh,90px)', minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div className="wrap" style={{ marginBottom: 'clamp(36px,6vh,64px)' }}>{children}</div>
      <div style={{ overflowX: 'auto', scrollbarWidth: 'none' }} className="tl-scroll">
        <div ref={track} className="tl-track">
          {items.map((m) => (
            <article key={m.id} className="tl-item">
              <div className="tl-year">{m.year}</div>
              <h3>{m.title}</h3>
              <p>{m.description}</p>
              {m.media && <div className="tl-media"><Img media={m.media} sizes="440px" /></div>}
            </article>
          ))}
          <div style={{ width: '10vw', flexShrink: 0 }} />
        </div>
      </div>
      <div className="tl-progress" aria-hidden="true"><i ref={bar} /></div>
    </section>
  );
}
