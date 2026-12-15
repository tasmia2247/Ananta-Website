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
    // Once-only reveals: stretch the root far above the screen, so anything at or above the trigger
    // line counts, including content a fast (or janky) scroll jumped straight past.
    const margin = once ? rootMargin.replace(/^\S+/, '100000px') : rootMargin;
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
  style?: StyleWithVars;
}

export default function Reveal({ as: Tag = 'div', className = '', delay = 0, mask = false, img = false, children, style, ...rest }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  useInView(ref);
  const cls = mask ? 'rv-mask' : img ? 'rv-img' : 'rv';
  return (
    <Tag ref={ref} className={`${cls} ${className}`} style={{ ...style, '--d': `${delay}s` }} {...rest}>
      {mask ? <span>{children}</span> : children}
    </Tag>
  );
}
