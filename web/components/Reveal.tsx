'use client';
import { useEffect, useRef, type AllHTMLAttributes, type CSSProperties, type ElementType, type RefObject } from 'react';

/** Inline style that may also set CSS custom properties (`--d`, `--n`, …). */
export type StyleWithVars = CSSProperties & { [v: `--${string}`]: string | number | undefined };

export interface InViewOptions {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
  onChange?: (inView: boolean) => void;
}

/** Adds `.in` when the element scrolls into view (once). */
export function useInView(ref: RefObject<Element | null>, { threshold = 0.01, rootMargin = '0px 0px 6% 0px', once = true, onChange }: InViewOptions = {}) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Side slides (and cards in .slide-x grids) wait until they are well on screen, so the
    // movement is seen; firing at the very bottom edge finished it before it was visible.
    const late = el.matches('.rv-l, .rv-r, .rv-wl, .rv-wr') || !!el.parentElement?.classList.contains('slide-x');
    let margin = late ? '0px 0px -18% 0px' : rootMargin;
    // Once-only reveals: stretch the root far above the screen, so anything at or above the trigger
    // line counts, including content a fast (or janky) scroll jumped straight past.
    if (once) margin = margin.replace(/^\S+/, '100000px');
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add('in'); onChange?.(true); if (once) io.disconnect(); }
      else if (!once) { el.classList.remove('in'); onChange?.(false); }
    }, { threshold, rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold, rootMargin, once, onChange]);
}

export interface RevealProps extends Omit<AllHTMLAttributes<HTMLElement>, 'as' | 'style'> {
  /** Element or component to render (default `div`). */
  as?: ElementType;
  delay?: number;
  mask?: boolean;
  img?: boolean;
  /** Enter from this side instead of rising up; with `img`, the photo wipes open from that side. */
  from?: 'left' | 'right';
  style?: StyleWithVars;
}

export default function Reveal({ as: Tag = 'div', className = '', delay = 0, mask = false, img = false, from, children, style, ...rest }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  useInView(ref);
  const side = from === 'left' ? (img ? ' rv-wl' : ' rv-l') : from === 'right' ? (img ? ' rv-wr' : ' rv-r') : '';
  const cls = (mask ? 'rv-mask' : img ? 'rv-img' : 'rv') + (mask ? '' : side);
  return (
    <Tag ref={ref} className={`${cls} ${className}`} style={{ ...style, '--d': `${delay}s` }} {...rest}>
      {mask ? <span>{children}</span> : children}
    </Tag>
  );
}
