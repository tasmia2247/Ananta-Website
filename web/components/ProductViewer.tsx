'use client';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import Img from './Img';
import type { Media } from '@/lib/types';

export interface ProductViewerProps {
  media?: Media | null;
  /** Photo for the back face; the front photo is mirrored when missing. */
  back?: Media | null;
  name?: string;
}

interface ViewerState {
  base: number; ry: number; rx: number; ty: number; tx: number;
  hover: boolean;
  drag: { x: number; base: number; lastDx: number } | null;
  vel: number;
  t0: number;
}

const VIEWS = [
  { key: 'front', label: 'Front', y: 0 },
  { key: 'side', label: 'Side', y: -68 },
  { key: 'back', label: 'Back', y: 180 },
];

/**
 * A product photo mounted on a 3D block that turns with the cursor.
 * Move the pointer to tilt it, drag to spin it all the way round, or pick Front / Side / Back.
 * The back face shows the first gallery image, or the main photo mirrored when there is none.
 */
export default function ProductViewer({ media, back, name }: ProductViewerProps) {
  const stage = useRef<HTMLDivElement>(null);
  const block = useRef<HTMLDivElement>(null);
  const sheen = useRef<HTMLSpanElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const [view, setView] = useState('front');
  const s = useRef<ViewerState>({ base: 0, ry: 0, rx: 0, ty: 0, tx: 0, hover: false, drag: null, vel: 0, t0: performance.now() });

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const st = s.current;
    let raf: number;
    const tick = (now: number) => {
      const t = (now - st.t0) / 1000;
      if (!st.drag) {
        st.base += st.vel; st.vel *= 0.94; // drag inertia
        if (!st.hover && !reduce) { st.ty = Math.sin(t * 0.6) * 9; st.tx = Math.sin(t * 0.8) * 2.5; } // idle sway
      }
      const goalY = st.base + st.ty;
      st.ry += (goalY - st.ry) * 0.09;
      st.rx += (st.tx - st.rx) * 0.09;
      if (block.current) block.current.style.transform = `rotateX(${st.rx}deg) rotateY(${st.ry}deg)`;
      const a = ((st.ry % 360) + 360) % 360; // 0..360
      if (sheen.current) sheen.current.style.backgroundPosition = `${50 - Math.sin((a * Math.PI) / 180) * 60}% 0`;
      if (shadow.current) shadow.current.style.transform = `scaleX(${0.55 + 0.45 * Math.abs(Math.cos((a * Math.PI) / 180))})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = s.current;
    const r = stage.current!.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    if (st.drag) {
      const dx = e.clientX - st.drag.x;
      st.vel = (dx - (st.drag.lastDx || 0)) * 0.45;
      st.drag.lastDx = dx;
      st.base = st.drag.base + dx * 0.45;
      st.tx = -y * 10;
      return;
    }
    st.hover = true;
    st.ty = x * 46; // look round the side as the cursor moves
    st.tx = -y * 14;
  };
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = s.current;
    st.drag = { x: e.clientX, base: st.base, lastDx: 0 };
    st.ty = 0; st.vel = 0;
    stage.current!.setPointerCapture?.(e.pointerId);
  };
  const onUp = () => {
    const st = s.current;
    if (!st.drag) return;
    st.drag = null;
    const a = ((st.base % 360) + 360) % 360;
    setView(a > 120 && a < 240 ? 'back' : Math.abs(a - 0) < 40 || a > 320 ? 'front' : 'side');
  };
  const go = (v: string) => {
    const st = s.current;
    const target = VIEWS.find((x) => x.key === v)!.y;
    // turn the shortest way round from where it is now
    const cur = st.base;
    const k = Math.round((cur - target) / 360);
    st.base = target + k * 360; st.vel = 0; st.ty = 0; st.hover = false;
    setView(v);
  };

  return (
    <div className="pv">
      <div ref={stage} className="pv-stage" data-cursor="Drag" onPointerMove={onMove} onPointerLeave={() => { s.current.hover = false; s.current.ty = 0; s.current.tx = 0; }}
        onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={onUp} role="img" aria-label={`${name}: 3D view, drag to turn`}>
        <div ref={block} className="pv-block">
          <div className="pv-face pv-front">
            {media && <Img media={media} alt={name} sizes="(max-width: 1000px) 90vw, 46vw" priority />}
            <span ref={sheen} className="pv-sheen" aria-hidden="true" />
          </div>
          <div className={`pv-face pv-back ${back ? '' : 'mirror'}`}>
            {(back || media) && <Img media={back || media} alt="" sizes="(max-width: 1000px) 90vw, 46vw" />}
          </div>
          <div className="pv-edge pv-l" /><div className="pv-edge pv-r" />
          <div className="pv-edge pv-t" /><div className="pv-edge pv-b" />
        </div>
        <div ref={shadow} className="pv-shadow" aria-hidden="true" />
      </div>
      <div className="pv-ctl" role="group" aria-label="View">
        {VIEWS.map((v) => <button key={v.key} type="button" className={view === v.key ? 'on' : ''} aria-pressed={view === v.key} onClick={() => go(v.key)}>{v.label}</button>)}
        <span className="pv-hint">Move or drag to turn</span>
      </div>
    </div>
  );
}
