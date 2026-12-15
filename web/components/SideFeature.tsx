import type { ReactNode } from 'react';
import Img from './Img';
import Reveal from './Reveal';
import Parallax from './Parallax';
import type { Media } from '@/lib/types';

export interface SideFeatureProps {
  media: Media;
  /** Photo on the right and text on the left (default: photo left). */
  flip?: boolean;
  /** Small card that overlaps the photo's inner corner, e.g. a key figure. */
  badge?: ReactNode;
  alt?: string;
  className?: string;
  children: ReactNode;
}

/**
 * A photo and its text side by side that enter from opposite edges: the photo wipes open
 * from its own side (and drifts with the scroll), the text slides in from the other.
 */
export default function SideFeature({ media, flip = false, badge, alt = '', className = '', children }: SideFeatureProps) {
  const photoSide = flip ? 'right' : 'left';
  const textSide = flip ? 'left' : 'right';
  return (
    <div className={`feat${flip ? ' flip' : ''} ${className}`}>
      <div className="feat-media">
        <Reveal img from={photoSide} className="feat-frame">
          <Parallax><Img media={media} alt={alt} sizes="(max-width: 900px) 100vw, 58vw" /></Parallax>
        </Reveal>
        {badge && <Reveal from={textSide} delay={0.4} className="feat-badge">{badge}</Reveal>}
      </div>
      <Reveal from={textSide} delay={0.15} className="feat-text">{children}</Reveal>
    </div>
  );
}
