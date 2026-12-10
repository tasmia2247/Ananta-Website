'use client';
import { useEffect, useRef } from 'react';
import Img from './Img';
import type { Media } from '@/lib/types';

/** Full-bleed image that drifts slower than the page as it scrolls. */
export default function ParallaxImage({ media, height }: { media?: Media | null; height?: number | string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const img = el.querySelector('img');
    let raf = 0;
    const update = () => {
      const r = el.getBoundingClientRect();
      const p = (r.top + r.height) / (innerHeight + r.height);
      if (img) img.style.transform = `translate3d(0, ${(p - 1) * 14}%, 0) scale(1.04)`;
    };
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); };
    update();
    addEventListener('scroll', on, { passive: true });
    return () => { removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  if (!media) return null;
  return <div ref={ref} className="phero-img" data-tone="dark" style={height ? { height } : undefined}><Img media={media} sizes="100vw" priority /></div>;
}
