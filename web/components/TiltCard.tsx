'use client';
import { useEffect, useRef, type AllHTMLAttributes, type ElementType } from 'react';
import type { StyleWithVars } from './Reveal';

export interface TiltCardProps extends Omit<AllHTMLAttributes<HTMLElement>, 'as' | 'max' | 'style'> {
  /** Element or component to render (default `div`), e.g. `Link`. */
  as?: ElementType;
  /** Maximum tilt in degrees. */
  max?: number;
  style?: StyleWithVars;
}

/** 3D perspective tilt that follows the cursor, with a moving glare highlight. */
export default function TiltCard({ as: Tag = 'div', max = 9, className = '', children, ...rest }: TiltCardProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(hover: none), (prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.transition = 'transform .15s ease-out';
        el.style.transform = `perspective(1100px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) scale3d(1.015,1.015,1)`;
        el.style.setProperty('--gx', `${px * 100}%`);
        el.style.setProperty('--gy', `${py * 100}%`);
      });
    };
    const leave = () => { cancelAnimationFrame(raf); el.style.transition = ''; el.style.transform = ''; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf); };
  }, [max]);
  return (
    <Tag ref={ref} className={`tilt ${className}`} {...rest}>
      {children}
      <span className="tilt-glare" aria-hidden="true" />
    </Tag>
  );
}
