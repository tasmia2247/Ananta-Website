'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import type { Entry } from '@/lib/types';
import Img from '../Img';

/**
 * Milestones glide sideways on their own in an endless loop; page scroll is never captured.
 * Pauses on hover, focus or touch, can be dragged with the mouse or swiped, and stays still with reduced motion.
 */
export interface TimelineProps {
  /** Milestones (year, title, description, optional media). */
  items?: Entry[];
  /** Section heading, shown above the track. */
  children?: ReactNode;
}

const SPEED = 42; // px per second
const RESUME_MS = 2500; // wait after a manual scroll / drag before gliding again

export default function Timeline({ items = [], children }: TimelineProps) {
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);

  useEffect(() => {
    const v = view.current, tr = track.current;
    if (!v || !tr || items.length === 0) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // width of one full set of milestones (the track holds two identical sets)
    let setW = 0;
    const measure = () => {
      const kids = tr.children as HTMLCollectionOf<HTMLElement>;
      const twin = kids[items.length];
      setW = twin ? twin.offsetLeft - kids[0].offsetLeft : 0;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(tr);

    let pos = v.scrollLeft;
    let last = 0, raf = 0, inView = false, hover = false, touching = false, idleUntil = 0;
    let drag: { x: number; start: number; id: number } | null = null;
    const loops = () => setW > 0 && setW >= v.clientWidth;
    const wrap = (p: number) => (loops() ? ((p % setW) + setW) % setW : Math.max(0, p));
    const paint = () => {
      v.scrollLeft = pos;
      if (bar.current) bar.current.style.transform = `scaleX(${setW ? Math.min(pos / setW, 1) : 0})`;
    };

    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min((t - last) / 1000, 0.05) : 0;
      last = t;
      if (drag) return;
      // adopt manual horizontal scrolling (trackpad, swipe) and pause for a moment
      if (Math.abs(v.scrollLeft - pos) > 2) { pos = wrap(v.scrollLeft); idleUntil = t + RESUME_MS; paint(); return; }
      if (reduce || !inView || hover || touching || t < idleUntil || !loops() || document.hidden) return;
      pos = wrap(pos + SPEED * dt);
      paint();
    };
    raf = requestAnimationFrame(tick);

    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: 0.15 });
    io.observe(v);

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, start: pos, id: e.pointerId };
      v.setPointerCapture(e.pointerId);
      v.classList.add('dragging');
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      pos = wrap(drag.start - (e.clientX - drag.x));
      paint();
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      idleUntil = performance.now() + RESUME_MS;
      v.classList.remove('dragging');
    };
    const onEnter = () => { hover = true; };
    const onLeave = () => { hover = false; };
    const onTouchStart = () => { touching = true; };
    const onTouchEnd = () => { touching = false; idleUntil = performance.now() + RESUME_MS; };

    v.addEventListener('pointerdown', onDown);
    v.addEventListener('pointermove', onMove);
    v.addEventListener('pointerup', onUp);
    v.addEventListener('pointercancel', onUp);
    v.addEventListener('mouseenter', onEnter);
    v.addEventListener('mouseleave', onLeave);
    v.addEventListener('focusin', onEnter);
    v.addEventListener('focusout', onLeave);
    v.addEventListener('touchstart', onTouchStart, { passive: true });
    v.addEventListener('touchend', onTouchEnd);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      v.removeEventListener('pointerdown', onDown);
      v.removeEventListener('pointermove', onMove);
      v.removeEventListener('pointerup', onUp);
      v.removeEventListener('pointercancel', onUp);
      v.removeEventListener('mouseenter', onEnter);
      v.removeEventListener('mouseleave', onLeave);
      v.removeEventListener('focusin', onEnter);
      v.removeEventListener('focusout', onLeave);
      v.removeEventListener('touchstart', onTouchStart);
      v.removeEventListener('touchend', onTouchEnd);
    };
  }, [items.length]);

  const card = (m: Entry, copy: boolean) => (
    <article key={`${copy ? 'b' : 'a'}-${m.id}`} className="tl-item" aria-hidden={copy || undefined}>
      <div className="tl-year">{m.year}</div>
      <h3>{m.title}</h3>
      <p>{m.description}</p>
      {m.media && <div className="tl-media"><Img media={m.media} sizes="440px" /></div>}
    </article>
  );

  return (
    <section className="dark tl" data-tone="dark" style={{ padding: 'clamp(90px,12vh,140px) 0 clamp(60px,8vh,90px)' }}>
      <div className="wrap" style={{ marginBottom: 'clamp(36px,6vh,64px)' }}>{children}</div>
      <div ref={view} className="tl-scroll">
        <div ref={track} className="tl-track">
          {items.map((m) => card(m, false))}
          {items.map((m) => card(m, true))}
        </div>
      </div>
      <div className="tl-progress" aria-hidden="true"><i ref={bar} /></div>
    </section>
  );
}
