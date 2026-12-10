'use client';
import { useEffect, useRef } from 'react';

/** Adds `.in` when the element scrolls into view (once). */
export function useInView(ref, { threshold = 0.01, rootMargin = '0px 0px 6% 0px', once = true, onChange } = {}) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      // Reveal as soon as any part is near the viewport, and anything already scrolled past (anchor jumps).
      if (e.isIntersecting || (once && e.boundingClientRect.top < 0)) { el.classList.add('in'); onChange?.(true); if (once) io.disconnect(); }
      else if (!once) { el.classList.remove('in'); onChange?.(false); }
    }, { threshold, rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold, rootMargin, once, onChange]);
}

export default function Reveal({ as: Tag = 'div', className = '', delay = 0, mask = false, img = false, children, style, ...rest }) {
  const ref = useRef(null);
  useInView(ref);
  const cls = mask ? 'rv-mask' : img ? 'rv-img' : 'rv';
  return (
    <Tag ref={ref} className={`${cls} ${className}`} style={{ ...style, '--d': `${delay}s` }} {...rest}>
      {mask ? <span>{children}</span> : children}
    </Tag>
  );
}
