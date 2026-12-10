'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type Lenis from 'lenis';
import type { Chapter, Figure as ChapterFigure } from '@/lib/chapters';

/** The page-wide Lenis instance that SmoothScroll exposes on `window` (absent with reduced motion). */
type LenisWindow = Window & { __lenis?: Lenis | null };

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const fmt = (n: number, year: boolean) => (year ? String(Math.round(n)) : Math.round(n).toLocaleString('en-US'));

/** The big figure in the sticky panel: rolls from the previous chapter's number to the new one. */
function Figure({ fig }: { fig: ChapterFigure }) {
  const [shown, setShown] = useState(fig.value != null ? fmt(+fig.value, fig.kind === 'year') : fig.glyph);
  const from = useRef(fig.value != null ? +fig.value : 0);
  useEffect(() => {
    if (fig.value == null) { setShown(fig.glyph); return; }
    const to = +fig.value, a = from.current;
    const year = fig.kind === 'year';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || a === to) { setShown(fmt(to, year)); from.current = to; return; }
    // years roll from the last year; other numbers count up from a fraction so the change reads
    const start = year && a > 1900 ? a : to * (year ? 1 : 0.35);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min((t - t0) / 900, 1);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(fmt(start + (to - start) * e, year));
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fig.value, fig.glyph, fig.kind]);
  return <span className="st-fig-n">{shown}{fig.suffix && <small>{fig.suffix}</small>}</span>;
}

/**
 * Our story, told as chapters: a sticky panel holds the headline figure and a chapter index
 * with reading progress; the chapters scroll past on the right and light up as they reach the middle.
 */
export interface StoryProps {
  chapters?: Chapter[];
  eyebrow?: string;
  title?: string;
}

export default function Story({ chapters = [], eyebrow = 'Our story', title = 'Since 1992' }: StoryProps) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [prog, setProg] = useState(0);

  useEffect(() => {
    // keep our own handle: React clears root.current before this effect's cleanup runs
    const sec = root.current;
    const list = sec?.querySelector('.st-list');
    if (!sec || !list) return undefined; // nothing rendered (no chapters)
    const els = [...sec.querySelectorAll<HTMLElement>('.st-ch')];
    const io = new IntersectionObserver((ents) => {
      ents.forEach((e) => { if (e.isIntersecting) setActive(+(e.target as HTMLElement).dataset.i!); });
    }, { rootMargin: '-46% 0px -46% 0px' });
    els.forEach((el) => io.observe(el));
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (!list.isConnected) return;
        const r = list.getBoundingClientRect();
        const mid = innerHeight / 2;
        setProg(Math.min(Math.max((mid - r.top) / r.height, 0), 1));
      });
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => { io.disconnect(); removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [chapters.length]);

  const go = (i: number) => {
    const el = root.current?.querySelector(`.st-ch[data-i="${i}"]`);
    if (!el) return;
    const y = el.getBoundingClientRect().top + scrollY - innerHeight * 0.3;
    const lenis = (window as LenisWindow).__lenis;
    if (lenis) lenis.scrollTo(y, { duration: 1.2 }); else scrollTo({ top: y, behavior: 'smooth' });
  };

  if (!chapters.length) return null;
  const cur = chapters[active] || chapters[0];

  return (
    <section ref={root} className="story" data-tone="light" style={{ '--prog': prog } as CSSProperties}>
      <div className="wrap st-grid">
        <aside className="st-side">
          <div className="st-sticky">
            <span className="eyebrow">{eyebrow}</span>
            <h2 className="st-title">{title}</h2>
            <div className="st-fig" aria-live="polite">
              <Figure fig={cur.fig} />
              <span key={active} className="st-fig-l">{cur.label}</span>
            </div>
            <ol className="st-nav">
              {chapters.map((c, i) => (
                <li key={c.n}>
                  <button type="button" className={i === active ? 'on' : i < active ? 'past' : ''} onClick={() => go(i)} aria-current={i === active ? 'step' : undefined}>
                    <span className="st-nav-n">{ROMAN[i] || i + 1}</span>
                    <span className="st-nav-t">{c.title}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="st-count"><b>{String(active + 1).padStart(2, '0')}</b> / {String(chapters.length).padStart(2, '0')}</div>
          </div>
        </aside>

        <div className="st-list">
          <span className="st-line" aria-hidden="true"><i /></span>
          {chapters.map((c, i) => {
            const long = c.rest.length > 360;
            const isOpen = !!open[i];
            return (
              <article key={c.n} data-i={i} className={`st-ch${i === active ? ' on' : ''}`}>
                <span className="st-dot" aria-hidden="true" />
                <header className="st-ch-h">
                  <span className="st-ch-n">Chapter {ROMAN[i] || i + 1}</span>
                  <span className="st-ch-fig">{c.fig.value != null ? fmt(+c.fig.value, c.fig.kind === 'year') + (c.fig.suffix || '') : c.fig.glyph}</span>
                </header>
                <h3 className="st-ch-t">{c.title}</h3>
                <p className="st-lede">{c.lede}</p>
                {c.rest && (
                  <div className={`st-rest${long && !isOpen ? ' clamp' : ''}`}>
                    <p>{c.rest}</p>
                  </div>
                )}
                {long && (
                  <button type="button" className="st-more" onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))} aria-expanded={isOpen}>
                    {isOpen ? 'Show less' : 'Read the full chapter'}<span aria-hidden="true">{isOpen ? '−' : '+'}</span>
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
