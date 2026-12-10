'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import Img from './Img';
import { UNIT_LABEL } from './UnitCard';
import { Arrow, Pin } from './Icons';
import type { Entry } from '@/lib/types';

interface Bar { label: string; n: number; text: string }
interface Group { title: string; items: string[]; bars: Bar[] | null }

const strip = (s: string = '') => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&(rsquo|#39|#x27);/g, '’').replace(/\s+/g, ' ').trim();

/** Overview HTML -> paragraphs plus titled lists (<h3>Title</h3><ul><li>…</li></ul>). */
function parse(html: string = ''): { paras: string[]; groups: Group[] } {
  const paras: string[] = [];
  const groups: Group[] = [];
  const parts = String(html).split(/<h3[^>]*>/i);
  const pushParas = (chunk: string) => {
    const ps = chunk.match(/<p[^>]*>[\s\S]*?<\/p>/gi);
    if (ps) ps.forEach((p) => { const t = strip(p); if (t) paras.push(t); });
    else if (!/<(ul|li)/i.test(chunk) && strip(chunk)) paras.push(strip(chunk));
  };
  pushParas(parts[0]);
  for (const part of parts.slice(1)) {
    const [title, rest = ''] = part.split(/<\/h3>/i);
    const items = (rest.match(/<li[^>]*>[\s\S]*?<\/li>/gi) || []).map(strip).filter(Boolean);
    pushParas(rest.replace(/<ul[\s\S]*?<\/ul>/gi, ''));
    if (items.length) {
      // "Label: 60,000 pcs" on every row -> a bar chart
      const rows = items.map((x) => x.match(/^(.+?):\s*([\d,]+)\s*(.*)$/));
      const bars = rows.every(Boolean) ? rows.map((m) => ({ label: m![1], n: Number(m![2].replace(/,/g, '')), text: `${m![2]} ${m![3]}`.trim() })) : null;
      groups.push({ title: strip(title), items, bars });
    }
  }
  return { paras, groups };
}

const fmt = (v: unknown) => (v == null || v === '' ? null : typeof v === 'number' ? v.toLocaleString('en-US') : String(v));
const place = (u: Entry) => (u.address || '').split(',').slice(0, 2).join(',').trim() || u.country || '';

function stats(u: Entry) {
  return ([
    ['Workforce', u.workforce, true],
    ['Lines', u.production_lines, true],
    ['Floor space', u.floor_area],
    ['Capacity', u.capacity],
    ['Machines', u.machines, true],
  ] as [string, unknown, boolean?][]).filter(([, v]) => fmt(v)).map(([k, v, num]) => ({ k, v, num }));
}

/** Counts up once per mount (the panel remounts when the unit changes). */
function Count({ value }: { value: number }) {
  const [n, setN] = useState(value);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min((t - t0) / 1400, 1);
      setN(Math.round(value * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setN(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span aria-label={value.toLocaleString('en-US')}>{n.toLocaleString('en-US')}</span>;
}

/**
 * Business units as an interactive index: choose a company on the left and its story,
 * figures and capabilities open in the panel. `hashSync` keeps #slug in the address bar
 * (Business units page), so a unit can be linked directly.
 */
export interface UnitExplorerProps {
  units?: Entry[];
  /** Keep #slug in the address bar in sync with the chosen unit. */
  hashSync?: boolean;
}

export default function UnitExplorer({ units = [], hashSync = false }: UnitExplorerProps) {
  const [i, setI] = useState(0);
  const [more, setMore] = useState(false);
  const [g, setG] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const data = useMemo(() => units.map((u) => ({ u, ...parse(u.overview), st: stats(u) })), [units]);
  const cur = data[i];

  const pick = useCallback((n: number, focusPanel = false) => {
    const k = (n + units.length) % units.length;
    setI(k); setMore(false); setG(0);
    if (hashSync && units[k]) history.replaceState(null, '', `#${units[k].slug}`);
    if (focusPanel && window.innerWidth < 900) panel.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [units, hashSync]);

  // #slug (e.g. from a home page company card) opens that company and brings the explorer into view
  useEffect(() => {
    if (!hashSync) return undefined;
    let t: ReturnType<typeof setTimeout> | number = 0;
    const open = () => {
      const k = units.findIndex((u) => `#${u.slug}` === location.hash);
      if (k < 0) return;
      setI(k); setMore(false); setG(0);
      clearTimeout(t);
      t = setTimeout(() => {
        const el = list.current?.closest('.ux');
        if (!el) return;
        const y = el.getBoundingClientRect().top + window.scrollY - (window.innerWidth < 900 ? 90 : 110);
        if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.4 }); else window.scrollTo({ top: y, behavior: 'smooth' });
      }, 450);
    };
    open();
    window.addEventListener('hashchange', open);
    return () => { clearTimeout(t); window.removeEventListener('hashchange', open); };
  }, [units, hashSync]);

  // mobile: the company pills scroll sideways; keep the chosen one in view (never scrolls the page)
  useEffect(() => {
    const el = list.current;
    const t = el?.querySelectorAll<HTMLElement>('.ux-tab')[i];
    if (!el || !t || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: t.offsetLeft - (el.clientWidth - t.offsetWidth) / 2, behavior: 'smooth' });
  }, [i]);

  if (!cur) return null;
  const { u, paras, groups, st } = cur;
  // a unit without its own figures that shares them with a sister company ("Shared with Ananta Sportswear")
  const key = u.name.replace(/\s+(Ltd\.?|Limited).*$/i, '');
  const sister = !st.length ? data.findIndex((d) => d.u.id !== u.id && d.u.figures_period?.includes(key)) : -1;
  const words: string[] = u.name.split(' ');
  const grp = groups[g];

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
    if (!dir) return;
    e.preventDefault();
    pick(i + dir);
    requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>('.ux-tab')[(i + dir + units.length) % units.length]?.focus());
  };

  return (
    <div className="ux">
      <div className="ux-list" role="tablist" aria-label="Business units" aria-orientation="vertical" ref={list} onKeyDown={onKey}>
        {data.map(({ u: x }, n) => (
          <button key={x.id} type="button" role="tab" id={`ux-t-${x.id}`} aria-selected={n === i} aria-controls="ux-panel"
            tabIndex={n === i ? 0 : -1} className={`ux-tab${n === i ? ' on' : ''}`} onClick={() => pick(n, true)} data-cursor="Open">
            <span className="ux-n">{String(n + 1).padStart(2, '0')}</span>
            <span className="ux-tt">
              <span className="ux-name">{x.name}</span>
              <span className="ux-loc"><Pin size={12} />{place(x)}</span>
            </span>
            <span className="ux-go" aria-hidden="true"><Arrow size={16} /></span>
          </button>
        ))}
      </div>

      <div className="ux-panel" id="ux-panel" role="tabpanel" aria-labelledby={`ux-t-${u.id}`} ref={panel} data-tone="dark">
        <div className="ux-bg" aria-hidden="true">
          {u.cover ? <Img media={u.cover} alt="" sizes="(max-width: 900px) 100vw, 60vw" /> : null}
          <span className="ux-mark" key={`m${u.id}`}>{u.short_name || ''}</span>
        </div>
        <div className="ux-in" key={u.id}>
          <div className="ux-top ux-a" style={{ '--d': 0 } as CSSProperties}>
            <span className="ux-k">{UNIT_LABEL[u.unit_type] || 'Business unit'}<i />{place(u)}</span>
            <span className="ux-count">{String(i + 1).padStart(2, '0')}<em>/{String(units.length).padStart(2, '0')}</em></span>
          </div>
          <h3 className="ux-title" aria-label={u.name}>
            {words.map((w, n) => <span key={n} className="ux-w" aria-hidden="true"><span style={{ '--i': n } as CSSProperties}>{w}</span></span>)}
          </h3>
          {u.tagline && <p className="ux-tag ux-a" style={{ '--d': 2 } as CSSProperties}>{u.tagline}</p>}
          {paras[0] && <p className="ux-lede ux-a" style={{ '--d': 3 } as CSSProperties}>{paras[0]}</p>}
          {paras.length > 1 && (
            <div className="ux-a" style={{ '--d': 4 } as CSSProperties}>
              <div className={`ux-more${more ? ' open' : ''}`}><div>{paras.slice(1).map((p, n) => <p key={n}>{p}</p>)}</div></div>
              <button type="button" className="ux-toggle" aria-expanded={more} onClick={() => setMore((v) => !v)}>
                {more ? 'Show less' : `More about ${u.short_name || 'this company'}`}<span aria-hidden="true">{more ? '−' : '+'}</span>
              </button>
            </div>
          )}

          {st.length > 0 && (
            <div className="ux-a" style={{ '--d': 5 } as CSSProperties}>
              <dl className="ux-stats">
                {st.map((s, n) => (
                  <div key={s.k} style={{ '--j': n } as CSSProperties}>
                    <dt>{s.k}</dt>
                    <dd className={s.num ? undefined : 'txt'}>{s.num ? <Count value={Number(s.v)} /> : fmt(s.v)}</dd>
                  </div>
                ))}
              </dl>
              {u.figures_period && <p className="ux-note">{u.figures_period}</p>}
            </div>
          )}
          {sister >= 0 && (
            <div className="ux-sister ux-a" style={{ '--d': 5 } as CSSProperties}>
              <p>Shares its Ashulia building, and its production figures, with <b>{data[sister].u.name.replace(/\.$/, '')}</b>.</p>
              <button type="button" className="ux-toggle" onClick={() => pick(sister)}>See the shared figures<span aria-hidden="true">{'→'}</span></button>
            </div>
          )}

          {groups.length > 0 && (
            <div className="ux-groups ux-a" style={{ '--d': 6 } as CSSProperties}>
              {groups.length > 1 ? (
                <div className="ux-seg" role="group" aria-label="Details">
                  {groups.map((x, n) => <button key={x.title} type="button" className={n === g ? 'on' : ''} aria-pressed={n === g} onClick={() => setG(n)}>{x.title}</button>)}
                </div>
              ) : <div className="ux-gt">{grp.title}</div>}
              <div className="ux-gbody" key={`${u.id}-${g}`}>
                {grp.bars ? (
                  <ul className="ux-bars">
                    {grp.bars.map((b, n) => {
                      const max = Math.max(...grp.bars!.map((x) => x.n));
                      return (
                        <li key={b.label} style={{ '--w': `${(b.n / max) * 100}%`, '--j': n } as CSSProperties}>
                          <span className="ux-bl">{b.label}</span><span className="ux-bv">{b.text}</span><i><b /></i>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <ul className="ux-chips">{grp.items.map((x, n) => <li key={x} style={{ '--j': n } as CSSProperties}>{x}</li>)}</ul>
                )}
              </div>
            </div>
          )}

          <div className="ux-foot ux-a" style={{ '--d': 7 } as CSSProperties}>
            <div className="ux-step">
              <button type="button" onClick={() => pick(i - 1)} aria-label="Previous company"><Arrow size={16} style={{ transform: 'scaleX(-1)' }} /></button>
              <button type="button" onClick={() => pick(i + 1)} aria-label="Next company"><Arrow size={16} /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
