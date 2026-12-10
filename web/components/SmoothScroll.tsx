'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

declare global {
  interface Window {
    /** The page's Lenis instance while SmoothScroll is mounted (null after unmount, unset with reduced motion). */
    __lenis?: Lenis | null;
  }
}

gsap.registerPlugin(ScrollTrigger);

/** Lenis inertial scrolling driven by the GSAP ticker so ScrollTrigger stays in sync. */
export default function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), wheelMultiplier: 1, touchMultiplier: 1.4 });
    window.__lenis = lenis;
    const bar = document.querySelector<HTMLElement>('.progress-line');
    lenis.on('scroll', (e: Lenis) => {
      ScrollTrigger.update();
      if (bar) bar.style.transform = `scaleX(${e.limit ? e.scroll / e.limit : 0})`;
    });
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    // in-page anchors scroll smoothly
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href^="#"]');
      if (!a) return;
      const el = document.querySelector(a.getAttribute('href')!);
      if (el) { e.preventDefault(); lenis.scrollTo(el, { offset: -90 }); }
    };
    document.addEventListener('click', onClick);
    return () => { gsap.ticker.remove(raf); lenis.destroy(); document.removeEventListener('click', onClick); window.__lenis = null; };
  }, []);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash) {
      const el = document.querySelector(hash);
      if (el) { setTimeout(() => (window.__lenis ? window.__lenis.scrollTo(el, { offset: -90, immediate: true }) : el.scrollIntoView()), 60); return; }
    }
    window.__lenis?.scrollTo(0, { immediate: true });
    setTimeout(() => ScrollTrigger.refresh(), 400);
  }, [pathname]);

  return <div className="progress-line" aria-hidden="true" />;
}
