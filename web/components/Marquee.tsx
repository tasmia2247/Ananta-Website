import type { CSSProperties, ReactNode } from 'react';

export interface MarqueeProps {
  children?: ReactNode;
  speed?: number;
  gap?: number;
  reverse?: boolean;
  className?: string;
}

// Infinite marquee: content is rendered twice so the loop is seamless.
export default function Marquee({ children, speed = 40, gap = 64, reverse = false, className = '' }: MarqueeProps) {
  return (
    <div className={`marquee ${reverse ? 'rev' : ''} ${className}`} style={{ '--speed': `${speed}s`, '--gap': `${gap}px` } as CSSProperties}>
      <div className="marquee-track">{children}</div>
      <div className="marquee-track" aria-hidden="true">{children}</div>
    </div>
  );
}
