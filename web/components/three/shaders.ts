export const dotsVert = /* glsl */ `
  uniform float uTime; uniform vec3 uPointer; uniform float uOn; uniform float uSize; uniform float uDpr;
  attribute float aRand;
  varying float vGlow; varying float vFace; varying float vRand;
  void main() {
    vec3 p = position;
    float d = distance(p, uPointer);
    float g = smoothstep(1.1, 0.0, d) * uOn;
    p += normalize(position) * g * 0.22;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.65 + 0.35 * sin(uTime * 1.4 + aRand * 6.2831);
    gl_PointSize = uSize * uDpr * (1.0 + g * 1.8) * tw * (7.0 / -mv.z);
    vGlow = g; vRand = aRand;
    vFace = normalize(normalMatrix * normalize(position)).z;
  }`;
export const dotsFrag = /* glsl */ `
  uniform vec3 uA; uniform vec3 uB; uniform float uFade;
  varying float vGlow; varying float vFace; varying float vRand;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float a = smoothstep(0.5, 0.05, r);
    float face = smoothstep(-0.3, 0.7, vFace);
    vec3 col = mix(uA, uB, clamp(vGlow * 1.4 + vRand * 0.25, 0.0, 1.0));
    gl_FragColor = vec4(col, a * (0.08 + 0.8 * face + vGlow * 0.7) * uFade);
  }`;

// A bright "comet" running along a tube (arcs and the infinity thread)
export const flowVert = /* glsl */ `
  varying vec2 vUv; varying float vFace;
  void main() { vUv = uv; vFace = normalize(normalMatrix * normal).z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const flowFrag = /* glsl */ `
  uniform float uTime; uniform float uSpeed; uniform float uOffset; uniform float uLen; uniform vec3 uA; uniform vec3 uB; uniform float uBase; uniform float uFade; uniform float uRepeat;
  varying vec2 vUv; varying float vFace;
  void main() {
    float x = fract(vUv.x * uRepeat - uTime * uSpeed + uOffset);
    float head = smoothstep(1.0 - uLen, 1.0, x) * step(x, 0.999);
    float edge = 0.55 + 0.45 * abs(vFace);
    vec3 col = mix(uA, uB, head);
    gl_FragColor = vec4(col * edge, (uBase + head) * uFade);
  }`;

export const fabricVert = /* glsl */ `
  uniform float uTime; uniform vec2 uPointer; uniform float uOn; uniform float uAmp;
  varying vec2 vUv; varying vec3 vPos;
  void main() {
    vUv = uv;
    vec3 p = position;
    float w = sin(p.x * 1.3 + uTime * 0.55) * 0.14 + sin(p.y * 1.9 + uTime * 0.42) * 0.11 + sin((p.x + p.y) * 0.8 + uTime * 0.3) * 0.16;
    float d = distance(uv, uPointer);
    float rip = sin(d * 42.0 - uTime * 5.5) * exp(-d * 6.5) * 0.22 * uOn;
    float lift = exp(-d * 9.0) * 0.35 * uOn;
    p.z += (w + rip + lift) * uAmp;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
export const fabricFrag = /* glsl */ `
  uniform float uDensity; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uFade; uniform float uTwill;
  varying vec2 vUv; varying vec3 vPos;
  void main() {
    vec2 g = vUv * vec2(uDensity * 1.6, uDensity);
    vec2 cell = floor(g); vec2 f = fract(g);
    float over = step(0.5, fract((cell.x + cell.y * uTwill) / 4.0));
    float warp = smoothstep(0.0, 0.22, f.x) * smoothstep(1.0, 0.78, f.x);
    float weft = smoothstep(0.0, 0.22, f.y) * smoothstep(1.0, 0.78, f.y);
    float thread = mix(weft * (0.75 + 0.25 * sin(f.x * 3.14159)), warp * (0.75 + 0.25 * sin(f.y * 3.14159)), over);
    vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
    float light = clamp(dot(n, normalize(vec3(-0.4, 0.6, 0.9))), 0.0, 1.0);
    float spec = pow(clamp(dot(reflect(-normalize(vec3(-0.4, 0.6, 0.9)), n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 18.0);
    vec3 col = mix(uA, uB, thread * 0.7 + light * 0.2);
    col += uC * spec * 0.45;
    col *= 0.45 + light * 0.75;
    float vig = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
    gl_FragColor = vec4(col, uFade * mix(0.35, 1.0, vig));
  }`;

export const imageVert = /* glsl */ `
  uniform vec2 uPointer; uniform float uOn; uniform float uTime;
  varying vec2 vUv; varying float vBulge;
  void main() {
    vUv = uv;
    vec3 p = position;
    float d = distance(uv, uPointer);
    float b = exp(-d * d * 18.0) * uOn;
    p.z += b * 0.55 + sin(p.x * 2.0 + uTime * 0.4) * 0.03;
    vBulge = b;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
export const imageFrag = /* glsl */ `
  uniform sampler2D uTex; uniform vec2 uCover; uniform float uFade; uniform vec2 uPointer; uniform float uZoom;
  varying vec2 vUv; varying float vBulge;
  void main() {
    vec2 uv = (vUv - 0.5) * uCover / uZoom + 0.5;
    vec2 dir = uv - uPointer;
    uv -= dir * vBulge * 0.08;
    float s = 0.006 * vBulge;
    vec3 col = vec3(texture2D(uTex, uv + vec2(s, 0.0)).r, texture2D(uTex, uv).g, texture2D(uTex, uv - vec2(s, 0.0)).b);
    col = mix(col, col * vec3(0.78, 0.9, 1.05), 0.35);
    gl_FragColor = vec4(col * (0.62 + vBulge * 0.35), uFade);
  }`;
