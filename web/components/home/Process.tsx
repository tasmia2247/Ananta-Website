'use client';
import { useEffect, useRef, useState } from 'react';
import type { Entry } from '@/lib/types';
import Stage from '../three/LazyStage';

/** One stage of the process: a service category and its services. */
export interface ProcessStep {
  key: number | string;
  title: string;
  description?: string | null;
  /** Services in this stage (name, summary). */
  items: Entry[];
}

export interface ProcessProps {
  steps?: ProcessStep[];
}

/** Sticky fabric canvas on one side; each process step re-weaves the fabric as it scrolls past. */
export default function Process({ steps = [] }: ProcessProps) {
  const [on, setOn] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.i)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [steps.length]);
  return (
    <div className="split process">
      <div className="process-vis">
        <div className="process-canvas" data-cursor="Drag">
          <Stage scene="fabric" stage={on} tilt={-0.25} camera={{ position: [0, 0, 5], fov: 45 }} className="hero-canvas" />
          <div className="stage-label"><div><span>Stage</span><b className="num">{String(on + 1).padStart(2, '0')}</b></div></div>
        </div>
      </div>
      <div>
        {steps.map((s, i) => (
          <div key={s.key} ref={(el) => { refs.current[i] = el; }} data-i={i} className={`step ${on === i ? 'on' : ''}`}>
            <span className="num">{String(i + 1).padStart(2, '0')} — {String(steps.length).padStart(2, '0')}</span>
            <h3 className="h2">{s.title}</h3>
            {s.description && <p className="muted lead" style={{ maxWidth: 520 }}>{s.description}</p>}
            <ul>{s.items.map((it) => <li key={it.id}><span className="chip" title={it.summary || ''}>{it.name}</span></li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}
