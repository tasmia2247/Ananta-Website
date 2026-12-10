'use client';
import { useEffect, useRef } from 'react';

/** Custom cursor: a dot plus a lagging ring that grows over links and can show a label (data-cursor="View"). */
export default function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia('(hover: none), (pointer: coarse)').matches) return;
    const el = ref.current!;
    const dot = el.querySelector<HTMLElement>('.cursor-dot')!;
    const ring = el.querySelector<HTMLElement>('.cursor-ring')!;
    const label = el.querySelector<HTMLElement>('.cursor-label')!;
    document.documentElement.classList.add('has-cursor');
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      dot.style.translate = `${x}px ${y}px`;
      el.classList.remove('hidden');
      const t = (e.target as Element).closest?.('[data-cursor], a, button, [role="button"], label, select, summary');
      const txt = t?.getAttribute?.('data-cursor');
      el.classList.toggle('label', !!txt);
      el.classList.toggle('hover', !!t && !txt);
      if (txt) label.textContent = txt;
    };
    const loop = () => {
      rx += (x - rx) * (reduce ? 1 : 0.16);
      ry += (y - ry) * (reduce ? 1 : 0.16);
      ring.style.translate = `${rx}px ${ry}px`;
      label.style.translate = `${rx}px ${ry}px`;
      raf = requestAnimationFrame(loop);
    };
    const down = () => el.classList.add('down');
    const up = () => el.classList.remove('down');
    const out = (e: PointerEvent) => { if (!e.relatedTarget) el.classList.add('hidden'); };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', down);
    addEventListener('pointerup', up);
    document.addEventListener('pointerout', out);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move); removeEventListener('pointerdown', down); removeEventListener('pointerup', up);
      document.removeEventListener('pointerout', out);
      document.documentElement.classList.remove('has-cursor');
    };
  }, []);
  return (
    <div ref={ref} className="cursor hidden" aria-hidden="true">
      <div className="cursor-ring" />
      <div className="cursor-dot" />
      <div className="cursor-label" />
    </div>
  );
}
