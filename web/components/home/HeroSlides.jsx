'use client';
import Img from '../Img';

const caption = (m) => String(m?.title || m?.alt || '').replace(/^Ananta hero:\s*/i, '');

/**
 * Background slideshow for the home hero: the current photo slowly zooms (Ken Burns),
 * then the next one is revealed by a curtain wipe with a fine beige edge, and settles in.
 * Round thumbnails on the right show what is coming and let visitors jump.
 * Controlled by the parent (index `cur`, previous index `prev`, slide duration `dur`).
 */
export function SlidesBg({ slides, cur, prev }) {
  return (
    <div className="hs" aria-hidden="true">
      {slides.map((m, n) => {
        const state = n === cur ? (prev < 0 ? "is-cur first" : "is-cur") : n === prev ? "is-prev" : "";
        return (
          <div key={m.id} className={`hs-sl ${state}`} style={{ '--kb': n % 2 ? '1' : '-1' }}>
            <div className="hs-zoom" key={n === cur ? `c${cur}` : `x${n}`}>
              <Img media={m} alt="" sizes="100vw" priority={n === 0} />
            </div>
            {n === cur && <span className="hs-edge" key={`e${cur}`} />}
          </div>
        );
      })}
    </div>
  );
}

export function SlidesNav({ slides, cur, dur, paused, onPick }) {
  const R = 25, C = 2 * Math.PI * R;
  return (
    <div className="hs-nav">
      <div className="hs-count"><b>{String(cur + 1).padStart(2, '0')}</b><span>/ {String(slides.length).padStart(2, '0')}</span></div>
      <ol className="hs-thumbs">
        {slides.map((m, n) => (
          <li key={m.id}>
            <button type="button" className={n === cur ? 'on' : ''} onClick={() => onPick(n)} aria-label={`Show photo ${n + 1}: ${caption(m)}`} aria-current={n === cur ? 'true' : undefined}>
              <span className="hs-th"><Img media={m} alt="" sizes="64px" /></span>
              <svg viewBox="0 0 54 54" aria-hidden="true">
                <circle cx="27" cy="27" r={R} className="hs-ring-bg" />
                {n === cur && <circle key={`r${cur}`} cx="27" cy="27" r={R} className={`hs-ring${paused ? ' paused' : ''}`} style={{ strokeDasharray: C, strokeDashoffset: C, animationDuration: `${dur}ms` }} />}
              </svg>
            </button>
          </li>
        ))}
      </ol>
      <p className="hs-cap" key={cur}><span>No. {String(cur + 1).padStart(2, '0')}</span>{caption(slides[cur])}</p>
    </div>
  );
}
