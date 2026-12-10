'use client';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { ndcFor } from './pointer';
import { dotsVert, dotsFrag, flowVert, flowFrag, fabricVert, fabricFrag, imageVert, imageFrag } from './shaders';

const C = {
  steel: new THREE.Color('#3A7096'),
  steelLight: new THREE.Color('#7FA9C7'),
  ice: new THREE.Color('#CFE2F0'),
  white: new THREE.Color('#ffffff'),
  navy: new THREE.Color('#1F2E4D'),
  deep: new THREE.Color('#2B3D62'),
};
type Vec3 = [number, number, number];
type LatLon = [number, number];
/** A ref to the scene clock (seconds), advanced every frame unless motion is reduced. */
type Clock = RefObject<number>;

const R = 2;
const DEG = Math.PI / 180;
// Corporate office, Uttara, Dhaka
const HOME: LatLon = [23.87, 90.39];
// Decorative destinations across Europe and North America (where the site copy says buyers are)
const MARKETS: LatLon[] = [[51.5,-0.12], [53.55, 9.99], [48.86, 2.35], [52.37, 4.9], [40.42, -3.7], [59.33, 18.06], [45.46, 9.19], [40.71, -74.0], [43.65, -79.38], [34.05, -118.24]];

export function latLon(lat: number, lon: number, r = R): THREE.Vector3 {
  const phi = (90 - lat) * DEG;
  const th = (lon + 180) * DEG;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}

const damp = THREE.MathUtils.damp;

/** Shared time that freezes when reduced motion is requested. */
function useClock(reduced?: boolean): Clock {
  const t = useRef(0);
  useFrame((_, dt) => { if (!reduced) t.current += Math.min(dt, 0.05); });
  return t;
}

// ── Globe ────────────────────────────────────────────────────────────────
function DashedGrid() {
  const lines = useMemo(() => {
    const out: { pts: THREE.Vector3[]; w: number }[] = [];
    for (const lat of [-60, -30, 0, 30, 60]) {
      const pts: THREE.Vector3[] = [];
      for (let lon = -180; lon <= 180; lon += 4) pts.push(latLon(lat, lon, R * 1.002));
      out.push({ pts, w: lat === 0 ? 1.4 : 1 });
    }
    for (let lon = -180; lon < 180; lon += 30) {
      const pts: THREE.Vector3[] = [];
      for (let lat = -90; lat <= 90; lat += 4) pts.push(latLon(lat, lon, R * 1.002));
      out.push({ pts, w: 1 });
    }
    return out;
  }, []);
  return lines.map((l, i) => (
    <Line key={i} points={l.pts} color="#CFE2F0" lineWidth={l.w} dashed dashSize={0.06} gapSize={0.05} transparent opacity={0.28} depthWrite={false} />
  ));
}

interface DotsProps {
  count?: number;
  /** Cursor hit point in the globe's local space, and whether the cursor is over the globe. */
  pointerLocal: RefObject<{ p: THREE.Vector3; on: boolean }>;
  /** Receives the dots' shader uniforms once they exist. */
  onRef?: (uniforms: Record<string, THREE.IUniform>) => void;
  reduced?: boolean;
}

function Dots({ count = 3200, pointerLocal, onRef, reduced }: DotsProps) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const { gl } = useThree();
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const rnd = new Float32Array(count);
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const rad = Math.sqrt(1 - y * y);
      const th = golden * i;
      pos.set([Math.cos(th) * rad * R * 1.01, y * R * 1.01, Math.sin(th) * rad * R * 1.01], i * 3);
      rnd[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    return g;
  }, [count]);
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uPointer: { value: new THREE.Vector3(0, 0, 10) }, uOn: { value: 0 }, uSize: { value: 3.4 },
    uDpr: { value: 1 }, uA: { value: C.steelLight }, uB: { value: C.white }, uFade: { value: 1 },
  }), []);
  useEffect(() => { onRef?.(uniforms); }, [onRef, uniforms]);
  useFrame((s, dt) => {
    uniforms.uDpr.value = gl.getPixelRatio();
    if (!reduced) uniforms.uTime.value += dt;
    uniforms.uPointer.value.copy(pointerLocal.current.p);
    uniforms.uOn.value = damp(uniforms.uOn.value, pointerLocal.current.on ? 1 : 0, 4, dt);
  });
  return (
    <points geometry={geo}>
      <shaderMaterial ref={mat} vertexShader={dotsVert} fragmentShader={dotsFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

function Arc({ to, i, clock }: { to: LatLon; i: number; clock: Clock }) {
  const { geo, pts } = useMemo(() => {
    const a = latLon(HOME[0], HOME[1]);
    const b = latLon(to[0], to[1]);
    const dist = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(R * (1 + dist * 0.22));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    return { geo: new THREE.TubeGeometry(curve, 80, 0.007, 6, false), pts: curve.getPoints(60) };
  }, [to]);
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uSpeed: { value: 0.22 + (i % 3) * 0.05 }, uOffset: { value: i * 0.137 }, uLen: { value: 0.28 }, uRepeat: { value: 1 },
    uA: { value: C.steelLight }, uB: { value: C.white }, uBase: { value: 0.0 }, uFade: { value: 1 },
  }), [i]);
  const ring = useRef<THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>(null);
  useFrame(() => {
    uniforms.uTime.value = clock.current;
    if (ring.current) {
      const k = (clock.current * 0.6 + i * 0.3) % 1;
      ring.current.scale.setScalar(0.4 + k * 1.6);
      ring.current.material.opacity = (1 - k) * 0.8;
    }
  });
  const end = pts[pts.length - 1];
  return (
    <group>
      <Line points={pts} color="#7FA9C7" lineWidth={0.8} transparent opacity={0.22} depthWrite={false} />
      <mesh geometry={geo}><shaderMaterial vertexShader={flowVert} fragmentShader={flowFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <mesh position={end} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), end.clone().normalize())}>
        <circleGeometry args={[0.035, 20]} /><meshBasicMaterial color="#CFE2F0" transparent opacity={0.9} depthWrite={false} />
      </mesh>
      <mesh ref={ring} position={end} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), end.clone().normalize())}>
        <ringGeometry args={[0.05, 0.062, 32]} /><meshBasicMaterial color="#CFE2F0" transparent opacity={0.6} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function HomeBeacon({ clock }: { clock: Clock }) {
  const p = useMemo(() => latLon(HOME[0], HOME[1], R * 1.01), []);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.clone().normalize()), [p]);
  type RingMesh = THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  const rings = [useRef<RingMesh>(null), useRef<RingMesh>(null), useRef<RingMesh>(null)];
  useFrame(() => rings.forEach((r, i) => {
    if (!r.current) return;
    const k = (clock.current * 0.45 + i / 3) % 1;
    r.current.scale.setScalar(0.3 + k * 3);
    r.current.material.opacity = (1 - k) * 0.7;
  }));
  return (
    <group position={p} quaternion={q}>
      <mesh><circleGeometry args={[0.055, 24]} /><meshBasicMaterial color="#ffffff" /></mesh>
      {rings.map((r, i) => <mesh key={i} ref={r}><ringGeometry args={[0.06, 0.07, 40]} /><meshBasicMaterial color="#CFE2F0" transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
    </group>
  );
}

/** The lemniscate — "Ananta" means infinite — drawn as a glowing thread orbiting the globe. */
export interface InfinityThreadProps {
  scale?: number;
  radius?: number;
  speed?: number;
  clock: Clock;
  opacity?: number;
  rotation?: Vec3;
}

export function InfinityThread({ scale = 3.1, radius = 0.02, speed = 0.08, clock, opacity = 1, rotation = [1.15, 0.2, -0.35] }: InfinityThreadProps) {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 240; i++) {
      const t = (i / 240) * Math.PI * 2;
      const d = 1 + Math.sin(t) ** 2;
      pts.push(new THREE.Vector3(Math.cos(t) / d, (Math.sin(t) * Math.cos(t)) / d, Math.sin(t) * 0.28));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    return new THREE.TubeGeometry(curve, 600, radius / scale, 10, true);
  }, [radius, scale]);
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uSpeed: { value: speed }, uOffset: { value: 0 }, uLen: { value: 0.32 }, uRepeat: { value: 2 },
    uA: { value: C.steel }, uB: { value: C.ice }, uBase: { value: 0.22 }, uFade: { value: opacity },
  }), [speed, opacity]);
  useFrame(() => { uniforms.uTime.value = clock.current; });
  return (
    <mesh geometry={geo} scale={scale} rotation={rotation}>
      <shaderMaterial vertexShader={flowVert} fragmentShader={flowFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

export interface DustProps {
  count?: number;
  spread?: number;
  clock: Clock;
  color?: THREE.ColorRepresentation;
  size?: number;
}

export function Dust({ count = 700, spread = 9, clock, color = '#CFE2F0', size = 0.025 }: DustProps) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 3 + Math.random() * spread;
      const u = Math.random() * 2 - 1; const th = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos.set([r * s * Math.cos(th), r * u * 0.7, r * s * Math.sin(th) - 2], i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count, spread]);
  useFrame(() => { if (ref.current) { ref.current.rotation.y = clock.current * 0.012; ref.current.rotation.x = Math.sin(clock.current * 0.05) * 0.05; } });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color={color} size={size} sizeAttenuation transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/** Parallax rig: the whole group leans toward the cursor; the camera drifts slightly. */
function useParallax(groupRef: RefObject<THREE.Object3D | null>, { rx = 0.25, ry = 0.45, cam = 0.35 }: { rx?: number; ry?: number; cam?: number } = {}) {
  const { gl, camera } = useThree();
  const base = useRef(camera.position.clone());
  useFrame((_, dt) => {
    const n = ndcFor(gl.domElement);
    const x = n ? THREE.MathUtils.clamp(n.x, -1.5, 1.5) : 0;
    const y = n ? THREE.MathUtils.clamp(n.y, -1.5, 1.5) : 0;
    if (groupRef.current) {
      groupRef.current.rotation.y = damp(groupRef.current.rotation.y, x * ry, 2.2, dt);
      groupRef.current.rotation.x = damp(groupRef.current.rotation.x, -y * rx, 2.2, dt);
    }
    camera.position.x = damp(camera.position.x, base.current.x + x * cam, 1.8, dt);
    camera.position.y = damp(camera.position.y, base.current.y + y * cam * 0.6, 1.8, dt);
    camera.lookAt(0, 0, 0);
  });
}

export interface GlobeSceneProps {
  reduced?: boolean;
  /** Globe position on desktop (on phones it sits top-centre). */
  offset?: Vec3;
  scale?: number;
}

export function GlobeScene({ reduced, offset = [1.7, 0, 0], scale = 1 }: GlobeSceneProps) {
  const clock = useClock(reduced);
  const lean = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const hit = useRef({ p: new THREE.Vector3(0, 0, 10), on: false });
  const { gl, camera } = useThree();
  const sphere = useMemo(() => new THREE.Sphere(new THREE.Vector3(), R * 1.01), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const { size } = useThree();
  const mobile = size.width < 760;
  useParallax(lean);
  useFrame((_, dt) => {
    if (spin.current && !reduced) spin.current.rotation.y += dt * 0.045;
    // cursor → point on the globe (in the globe's local space) to light up the dots beneath it
    const n = ndcFor(gl.domElement);
    if (n?.inside && spin.current) {
      ray.setFromCamera({ x: n.x, y: n.y } as THREE.Vector2, camera);
      spin.current.updateWorldMatrix(true, false);
      sphere.center.setFromMatrixPosition(spin.current.matrixWorld);
      sphere.radius = R * 1.01 * spin.current.getWorldScale(tmp).x;
      if (ray.ray.intersectSphere(sphere, tmp)) {
        hit.current.p.copy(spin.current.worldToLocal(tmp.clone()));
        hit.current.on = true;
        return;
      }
    }
    hit.current.on = false;
  });
  const o: Vec3 = mobile ? [0, 0.6, 0] : offset;
  const s = (mobile ? 0.7 : 0.84) * scale;
  return (
    <>
      <Dust clock={clock} />
      <group position={o} scale={s}>
        <group ref={lean}>
          <group rotation={[0.38, 0, 0.08]}>
            <group ref={spin} rotation={[0, -2.35, 0]}>
              <mesh>
                <sphereGeometry args={[R * 0.995, 64, 64]} />
                <meshBasicMaterial color={C.navy} transparent opacity={0.92} />
              </mesh>
              <DashedGrid />
              <Dots pointerLocal={hit} reduced={reduced} />
              <HomeBeacon clock={clock} />
              {MARKETS.map((m, i) => <Arc key={i} to={m} i={i} clock={clock} />)}
            </group>
          </group>
          <InfinityThread clock={clock} />
          <InfinityThread clock={clock} scale={3.35} radius={0.008} speed={-0.05} opacity={0.6} rotation={[1.25, -0.1, -0.2]} />
        </group>
        {/* soft atmosphere halo */}
        <mesh scale={1.0}>
          <ringGeometry args={[R * 1.02, R * 1.35, 96]} />
          <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending}
            uniforms={{ uC: { value: C.steel } }}
            vertexShader="varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }"
            fragmentShader={`uniform vec3 uC; varying vec2 vP; void main(){ float d = (length(vP) - ${(R * 1.02).toFixed(3)}) / ${(R * 0.33).toFixed(3)}; gl_FragColor = vec4(uC, pow(1.0 - clamp(d,0.,1.), 3.0) * 0.45); }`} />
        </mesh>
      </group>
    </>
  );
}

// ── Fabric ───────────────────────────────────────────────────────────────
const STAGES = [
  { d: 70, a: '#1F2E4D', b: '#3A7096', c: '#CFE2F0', t: 1 },
  { d: 96, a: '#2B3D62', b: '#2F5F82', c: '#ffffff', t: 2 },
  { d: 130, a: '#1F2E4D', b: '#7FA9C7', c: '#ffffff', t: 1 },
  { d: 80, a: '#244B68', b: '#CFE2F0', c: '#ffffff', t: 3 },
  { d: 112, a: '#1F2E4D', b: '#4A4A4A', c: '#CFE2F0', t: 1 },
  { d: 56, a: '#2B3D62', b: '#3A7096', c: '#ffffff', t: 2 },
];

export interface FabricSceneProps {
  reduced?: boolean;
  /** Index into the weave presets; changing it re-weaves the fabric. */
  stage?: number;
  amp?: number;
  /** Fixed thread density; when omitted it follows the current stage. */
  density?: number;
  tilt?: number;
}

export function FabricScene({ reduced, stage = 0, amp = 1, density, tilt = -0.55 }: FabricSceneProps) {
  const mesh = useRef<THREE.Mesh>(null);
  const { viewport, gl, camera } = useThree();
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uPointer: { value: new THREE.Vector2(0.5, 0.5) }, uOn: { value: 0 }, uAmp: { value: amp },
    uDensity: { value: density || STAGES[0].d }, uA: { value: new THREE.Color(STAGES[0].a) }, uB: { value: new THREE.Color(STAGES[0].b) },
    uC: { value: new THREE.Color(STAGES[0].c) }, uFade: { value: 1 }, uTwill: { value: 1 },
  }), [amp, density]);
  useFrame((_, dt) => {
    if (!reduced) uniforms.uTime.value += dt;
    const st = STAGES[stage % STAGES.length];
    uniforms.uDensity.value = damp(uniforms.uDensity.value, density || st.d, 2.5, dt);
    uniforms.uA.value.lerp(new THREE.Color(st.a), 1 - Math.exp(-3 * dt));
    uniforms.uB.value.lerp(new THREE.Color(st.b), 1 - Math.exp(-3 * dt));
    uniforms.uC.value.lerp(new THREE.Color(st.c), 1 - Math.exp(-3 * dt));
    uniforms.uTwill.value = st.t;
    const n = ndcFor(gl.domElement);
    let on = false;
    if (n?.inside && mesh.current) {
      ray.setFromCamera({ x: n.x, y: n.y } as THREE.Vector2, camera);
      const h = ray.intersectObject(mesh.current)[0];
      if (h?.uv) { uniforms.uPointer.value.lerp(h.uv, 1 - Math.exp(-10 * dt)); on = true; }
    }
    uniforms.uOn.value = damp(uniforms.uOn.value, on ? 1 : 0, 3, dt);
  });
  const w = viewport.width * 1.5;
  const h = viewport.height * 1.7;
  return (
    <mesh ref={mesh} rotation={[tilt, 0, 0.12]} position={[0, 0, -0.5]}>
      <planeGeometry args={[w, h, 220, 160]} />
      <shaderMaterial vertexShader={fabricVert} fragmentShader={fabricFrag} uniforms={uniforms} transparent extensions={{ derivatives: true } as unknown as THREE.ShaderMaterial['extensions']} />
    </mesh>
  );
}

// ── Image plane with cursor bulge ────────────────────────────────────────
export interface ImageSceneProps {
  /** Image URL to load as the plane's texture. */
  src?: string;
  reduced?: boolean;
}

/** The image scene's uniforms object also carries the loaded image's aspect ratio as a plain number. */
type ImageUniforms = { uImg?: number };

export function ImageScene({ src, reduced }: ImageSceneProps) {
  const mesh = useRef<THREE.Mesh>(null);
  const { viewport, gl, camera, size } = useThree();
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const uniforms = useMemo(() => ({
    uTex: { value: null as THREE.Texture | null },uCover: { value: new THREE.Vector2(1, 1) }, uFade: { value: 0 }, uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    uOn: { value: 0 }, uTime: { value: 0 }, uZoom: { value: 1.12 },
  }), []);
  useEffect(() => {
    if (!src) return undefined;
    let alive = true;
    new THREE.TextureLoader().load(src, (t) => {
      if (!alive) return;
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearFilter;
      uniforms.uTex.value = t;
      (uniforms as ImageUniforms).uImg = t.image.width / t.image.height;
    });
    return () => { alive = false; uniforms.uTex.value?.dispose(); };
  }, [src, uniforms]);
  useFrame((_, dt) => {
    if (!reduced) uniforms.uTime.value += dt;
    uniforms.uFade.value = damp(uniforms.uFade.value, uniforms.uTex.value ? 1 : 0, 2, dt);
    uniforms.uZoom.value = damp(uniforms.uZoom.value, 1.0, 0.5, dt);
    const planeAspect = size.width / size.height;
    const img = (uniforms as ImageUniforms).uImg || 1.6;
    uniforms.uCover.value.set(planeAspect > img ? 1 : planeAspect / img, planeAspect > img ? img / planeAspect : 1);
    const n = ndcFor(gl.domElement);
    let on = false;
    if (n?.inside && mesh.current) {
      ray.setFromCamera({ x: n.x, y: n.y } as THREE.Vector2, camera);
      const h = ray.intersectObject(mesh.current)[0];
      if (h?.uv) { uniforms.uPointer.value.lerp(h.uv, 1 - Math.exp(-8 * dt)); on = true; }
    }
    uniforms.uOn.value = damp(uniforms.uOn.value, on ? 1 : 0, 3, dt);
  });
  return (
    <mesh ref={mesh}>
      <planeGeometry args={[viewport.width * 1.04, viewport.height * 1.04, 120, 80]} />
      <shaderMaterial vertexShader={imageVert} fragmentShader={imageFrag} uniforms={uniforms} transparent />
    </mesh>
  );
}

/** Lighter scene for inner-page headers: the infinity thread and drifting dust. */
export interface ThreadSceneProps {
  reduced?: boolean;
}

export function ThreadScene({ reduced }: ThreadSceneProps) {
  const clock = useClock(reduced);
  const lean = useRef<THREE.Group>(null);
  const { size } = useThree();
  useParallax(lean, { rx: 0.3, ry: 0.5, cam: 0.25 });
  const mobile = size.width < 760;
  return (
    <>
      <Dust clock={clock} count={420} />
      <group ref={lean} position={mobile ? [0.6, 1.2, 0] : [3.2, 0, 0]}>
        <InfinityThread clock={clock} scale={mobile ? 2.2 : 3.4} radius={0.028} rotation={[0.5, 0.4, -0.2]} />
        <InfinityThread clock={clock} scale={mobile ? 2.4 : 3.7} radius={0.01} speed={-0.06} opacity={0.6} rotation={[0.7, 0.1, -0.1]} />
        <InfinityThread clock={clock} scale={mobile ? 2.6 : 4.0} radius={0.006} speed={0.04} opacity={0.4} rotation={[0.9, -0.3, 0.1]} />
      </group>
    </>
  );
}
