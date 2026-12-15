'use client';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Moves its content a little slower than the page while it is on screen (sets `--py`).
 * The photo inside must be a bit taller than its frame: `.plx` handles that.
 */
export default function Parallax({ children, amount = 70, className = '' }: { children: ReactNode; amount?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      // -1 when the frame's centre is at the bottom of the screen, +1 at the top
      const p = Math.max(-1, Math.min(1, (innerHeight / 2 - (r.top + r.height / 2)) / (innerHeight / 2 + r.height / 2)));
      el.style.setProperty('--py', `${(p * amount).toFixed(1)}px`);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { update(); addEventListener('scroll', onScroll, { passive: true }); }
      else removeEventListener('scroll', onScroll);
    });
    io.observe(el);
    return () => { io.disconnect(); removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [amount]);
  return <div ref={ref} className={`plx ${className}`}>{children}</div>;
}
