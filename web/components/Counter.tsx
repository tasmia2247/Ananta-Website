'use client';
import { useEffect, useRef, useState } from 'react';

const fmt = (n: number, dec: number, grouping: boolean) => n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: grouping });

/** Counts up from zero when scrolled into view. Years are not grouped (1992, not 1,992). */
export interface CounterProps {
  value: number | string;
  duration?: number;
  grouping?: boolean;
}

export default function Counter({ value, duration = 2.2, grouping = true }: CounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const target = Number(value) || 0;
  const dec = String(value).includes('.') ? Math.min(String(value).split('.')[1].length, 2) : 0;
  const [shown, setShown] = useState(fmt(target, dec, grouping));
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setShown(fmt(0, dec, grouping));
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min((t - t0) / (duration * 1000), 1);
        const eased = 1 - Math.pow(1 - p, 4);
        setShown(fmt(target * eased, dec, grouping));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [target, dec, duration, grouping]);
  return <span ref={ref} aria-label={fmt(target, dec, grouping)}>{shown}</span>;
}
