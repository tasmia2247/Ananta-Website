'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Media, Settings } from '@/lib/types';
import Stage from '../three/LazyStage';
import Img from '../Img';
import Counter from '../Counter';
import { SlidesBg, SlidesNav, type SlideMedia } from './HeroSlides';

/** A published hero slide (headline). */
export interface HeroSlide {
  id: number | string;
  title?: string;
  eyebrow?: string | null;
  subtitle?: string | null;
  /** Set when an unpublished slide is shown in preview mode. */
  preview?: boolean;
}

/** An editorial panel photo; `more` are further photos the panel cycles through. */
export type HeroPanel = Media & { more?: Media[] | null };

export interface HeroStat {
  label: string;
  value: number | string;
  suffix?: string;
  grouping?: boolean;
}

export interface PhotoHeroProps {
  /** The single hero photo (Settings → Home → Hero photo). */
  photo?: Media | null;
  panels?: HeroPanel[];
  bgSlides?: SlideMedia[];
  slides?: HeroSlide[];
  /** Used when there are no published slides. */
  fallback?: Partial<HeroSlide> | null;
  settings?: Settings;
  stats?: HeroStat[];
}

function lines(title = '') {
  if (title.includes('\n')) return title.split('\n');
  const sentences = title.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length > 1) return sentences;
  const w = title.split(' ');
  if (w.length < 4) return [title];
  const mid = Math.ceil(w.length / 2);
  return [w.slice(0, mid).join(' '), w.slice(mid).join(' ')];
}
const imgSrc = (m: Media | null | undefined): string | undefined =>m?.variants?.[2400] || m?.variants?.[1600] || m?.url;

/**
 * Editorial photo hero: a full-bleed photograph rendered as a WebGL plane that
 * bulges toward the cursor, layered with depth (photo, rings, text and stats
 * drift by different amounts as the cursor moves). Headlines come from the
 * published hero slides and rotate; the photo is Settings → Home → Hero photo.
 */
export default function PhotoHero({ photo, panels = [], bgSlides = [], slides = [], fallback, settings = {}, stats = [] }: PhotoHeroProps) {
  const list = slides.length ? slides : [{ id: 'fallback', eyebrow: settings['site.tagline'], ...fallback }];
  const [i, setI] = useState(0);
  const [reduced, setReduced] = useState(false);
  const root = useRef<HTMLElement>(null);
  const dur = Number(settings['hero.autoplay_ms']) || 7000;
  const count = list.length;
  const useSlides = bgSlides.length >= 2; // zoom-then-change slideshow takes precedence
  const bg = useSlides ? null : photo; // the single photo chosen in Settings → Home; otherwise the 3D globe
  const usePanels = !useSlides && !bg && panels.length >= 2; // editorial panels take precedence over the globe
  const [pic, setPic] = useState({ cur: 0, prev: -1 });
  // Panels: one panel at a time zooms on, then changes to its next photo (cascades left to right)
  const [pan, setPan] = useState(() => ({ cur: panels.map(() => 0), prev: panels.map(() => -1), turns: panels.map(() => 0), step: 0 }));
  const picDur = Math.max(dur, 6500);
  const pick = useCallback((n: number) => setPic((s) => (n === s.cur ? s : { cur: n, prev: s.cur })), []);

  useEffect(() => { setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, []);
  const go = useCallback((n: number) => setI(((n % count) + count) % count), [count]);
  useEffect(() => {
    if (reduced || count < 2 || bgSlides.length >= 2) return undefined;
    const t = setTimeout(() => go(i + 1), dur);
    return () => clearTimeout(t);
  }, [i, reduced, count, dur, go]);

  useEffect(() => {
    if (!useSlides || reduced) return undefined;
    const t = setTimeout(() => { pick((pic.cur + 1) % bgSlides.length); if (count > 1) setI((x) => (x + 1) % count); }, picDur);
    return () => clearTimeout(t);
  }, [useSlides, reduced, pic.cur, bgSlides.length, picDur, pick, count]);

  useEffect(() => {
    if (!usePanels || reduced) return undefined;
    const cyc = panels.map((m) => 1 + (m.more || []).length);
    if (!cyc.some((c) => c > 1)) return undefined;
    const t = setTimeout(() => setPan((s) => {
      let k = s.step % panels.length, guard = 0;
      while (cyc[k] < 2 && guard++ < panels.length) k = (k + 1) % panels.length;
      const cur = [...s.cur], prev = [...s.prev], turns = [...s.turns];
      prev[k] = cur[k] % cyc[k]; cur[k] = (cur[k] + 1) % cyc[k]; turns[k] += 1;
      return { cur, prev, turns, step: k + 1 };
    }), pan.step === 0 && pan.turns.every((x) => x === 0) ? 4200 : 2600);
    return () => clearTimeout(t);
  }, [usePanels, reduced, pan, panels]);

  // Cursor depth: each [data-depth] layer translates by its own factor.
  useEffect(() => {
    const el = root.current;
    if (!el || reduced || window.matchMedia('(hover: none)').matches) return undefined;
    const layers = [...el.querySelectorAll<HTMLElement>('[data-depth]')];
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const tick = () => {
      x += (tx - x) * 0.06; y += (ty - y) * 0.06;
      for (const l of layers) {
        const d = Number(l.dataset.depth);
        l.style.transform = `translate3d(${(-x * d).toFixed(2)}px, ${(-y * d).toFixed(2)}px, 0) rotateX(${(y * d * 0.04).toFixed(3)}deg) rotateY(${(-x * d * 0.04).toFixed(3)}deg)`;
      }
      raf = requestAnimationFrame(tick);
    };
    el.addEventListener('pointermove', move);
    raf = requestAnimationFrame(tick);
    return () => { el.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, [reduced]);

  return (
    <section ref={root} className={`ph ${usePanels ? 'panels' : ''} ${useSlides ? 'slides' : ''}`} data-tone="dark" aria-label="Introduction">
      {useSlides ? (
        <div className="ph-media hs-media" data-depth="-10"><SlidesBg slides={bgSlides} cur={pic.cur} prev={pic.prev} /></div>
      ) : usePanels ? (
        <div className="ph-media" aria-hidden="true">
          <div className="ph-panels" style={{ '--cols': panels.length } as CSSProperties}>
            {panels.map((m, n) => {
              const list = [m, ...(m.more || [])];
              const at = pan.cur[n] % list.length;
              return (
                <figure key={m.id} className={`ph-panel${list.length > 1 ? ' cycles' : ''}`} style={{ '--i': n } as CSSProperties} data-depth={[10, -14, 16, -8][n % 4]}>
                  {list.map((ph, k) => (
                    <div key={ph.id} className={`pp${k === at ? ' on' : ''}${k === pan.prev[n] ? ' was' : ''}${pan.turns[n] === 0 ? ' first' : ''}`}>
                      <div className="pp-z" key={k === at ? `z${pan.turns[n]}` : 'idle'}>
                        <Img media={ph} alt="" sizes="(max-width: 900px) 60vw, 34vw" priority={k === 0 && n < 2} />
                      </div>
                    </div>
                  ))}
                  {list.length > 1 && <span className="pp-edge" key={`e${pan.turns[n]}`} aria-hidden="true" />}
                </figure>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="ph-media" data-depth="-14">
          {bg && <Img media={bg} alt="" sizes="100vw" priority className="ph-still" />}
          {bg ? <Stage scene="image" src={imgSrc(bg)} className="ph-canvas" /> : <Stage scene="globe" className="ph-canvas" />}
        </div>
      )}
      <div className={`ph-shade ${bg || usePanels || useSlides ? '' : 'no-photo'}`} aria-hidden="true" />
      <div className="hero-grain" aria-hidden="true" />
      {bg && <svg className="ph-ring" data-depth="26" viewBox="0 0 400 400" aria-hidden="true">
        <circle cx="200" cy="200" r="196" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
        <circle cx="200" cy="200" r="150" fill="none" stroke="currentColor" strokeWidth=".8" opacity=".5" />
        <ellipse cx="200" cy="200" rx="70" ry="196" fill="none" stroke="currentColor" strokeWidth=".8" strokeDasharray="2 6" opacity=".7" />
      </svg>}

      <div className="wrap ph-content" data-depth="8">
        {list.map((s, n) => {
          const ls = lines(s.title);
          const H = n === 0 ? 'h1' : 'h2';
          return (
            <div key={s.id} className={`hero-slide ${n === i ? 'on' : ''}`} aria-hidden={n !== i} inert={n !== i}>
              <div className="eyebrow">{s.eyebrow || settings['home.intro_eyebrow'] || 'Since 1992'}</div>
              <H className="display ph-title">{ls.map((l, k) => <span key={k} className="ln"><span>{l}</span></span>)}</H>
              {s.subtitle && <p className="lead">{s.subtitle}</p>}
              {s.preview && <div className="preview-bar">Preview: this slide is not published</div>}
            </div>
          );
        })}
        {count > 1 && (
          <div className="ph-dots" role="tablist" aria-label="Choose headline">
            {list.map((s, n) => (
              <button key={s.id} role="tab" aria-selected={n === i} aria-label={`Headline ${n + 1}`} className={`hero-dot ${n === i ? 'on' : ''} ${n < i ? 'done' : ''} ${reduced ? 'paused' : ''}`} style={{ '--dur': `${useSlides ? picDur : dur}ms` } as CSSProperties} onClick={() => go(n)}><i key={`${i}-${n}`} /></button>
            ))}
          </div>
        )}
      </div>

      {useSlides && <SlidesNav slides={bgSlides} cur={pic.cur} dur={picDur} paused={reduced} onPick={pick} />}

      <div className="ph-scroll" aria-hidden="true"><span>Scroll</span><i /></div>

      {stats.length > 0 && (
        <div className="ph-stats" data-depth="4">
          <div className="wrap">
            <dl className="ph-stats-row">
              {stats.map((st) => (
                <div key={st.label}>
                  <dt>{st.label}</dt>
                  <dd><Counter value={st.value} grouping={st.grouping !== false} />{st.suffix && <small>{st.suffix}</small>}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </section>
  );
}
