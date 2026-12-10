'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, type CameraProps } from '@react-three/fiber';
import { GlobeScene, FabricScene, ImageScene, ThreadScene } from './Scenes';
import type { GlobeSceneProps, FabricSceneProps, ImageSceneProps, ThreadSceneProps } from './Scenes';

export type StageScene = 'globe' | 'fabric' | 'image' | 'thread';

/** Props for the canvas itself, plus any scene props (passed through to the chosen scene). */
export interface StageProps extends Omit<GlobeSceneProps & FabricSceneProps & ImageSceneProps & ThreadSceneProps, 'reduced'> {
  scene?: StageScene;
  className?: string;
  paused?: boolean;
  camera?: CameraProps;
}

function supportsWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

/**
 * A WebGL canvas that only renders while on screen. `scene` is one of
 * globe | fabric | image | thread; extra props go to the scene.
 */
export default function Stage({ scene = 'globe', className = '', paused = false, camera = { position: [0, 0, 7.2], fov: 40 }, ...props }: StageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [ok, setOk] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    setOk(supportsWebGL());
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' });
    if (ref.current) io.observe(ref.current);
    const vis = () => setVisible((v) => (document.hidden ? false : v || !!ref.current));
    document.addEventListener('visibilitychange', vis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return (
    <div ref={ref} className={className} aria-hidden="true">
      {ok && (
        <Canvas
          dpr={[1, 1.75]}
          camera={camera}
          frameloop={visible && !paused ? (reduced ? 'demand' : 'always') : 'never'}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          style={{ position: 'absolute', inset: 0 }}
        >
          <Suspense fallback={null}>
            {scene === 'globe' && <GlobeScene reduced={reduced} {...props} />}
            {scene === 'fabric' && <FabricScene reduced={reduced} {...props} />}
            {scene === 'image' && <ImageScene reduced={reduced} {...props} />}
            {scene === 'thread' && <ThreadScene reduced={reduced} {...props} />}
          </Suspense>
        </Canvas>
      )}
    </div>
  );
}
