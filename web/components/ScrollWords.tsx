'use client';
import { useEffect, useRef } from 'react';

/** Paragraph whose words light up one by one as it scrolls through the viewport. */
export default function ScrollWords({ text, className = '' }: { text?: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = String(text || '').split(/\s+/).filter(Boolean);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const spans = [...el.querySelectorAll<HTMLElement>('.w')];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { spans.forEach((s) => s.classList.add('on')); return; }
    let raf = 0;
    const update = () => {
      const r = el.getBoundingClientRect();
      const vh = innerHeight;
      const p = Math.min(Math.max((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0), 1);
      const n = Math.round(p * spans.length);
      spans.forEach((s, i) => s.classList.toggle('on', i < n));
    };
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); };
    update();
    addEventListener('scroll', onScroll, { passive: true });
    return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [text]);
  return (
    <p ref={ref} className={`words ${className}`} aria-label={text}>
      {words.map((w, i) => <span key={i}><span className="w" aria-hidden="true">{w}</span>{' '}</span>)}
    </p>
  );
}
