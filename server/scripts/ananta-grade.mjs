// Ananta edit: re-crop + mirror, split-tone grade (midnight shadows → blue mids → beige highlights), grain, vignette.
// usage: node grade.mjs <in.jpg> <out.jpg> <aspect w/h> [mirror 0|1] [focusY 0..1]
import { createRequire } from 'module';
const require = createRequire(new URL('../package.json', import.meta.url));
const sharp = require('sharp');

const [, , inp, out, aspectArg = '1.5', mirrorArg = '1', focusArg = '0.35'] = process.argv;
const aspect = Number(aspectArg), mirror = mirrorArg === '1', focusY = Number(focusArg);

const meta = await sharp(inp).metadata();
const W0 = meta.width, H0 = meta.height;
// crop to aspect, slightly tighter (zoom 1.08) so the framing differs from the original
let cw, ch;
if (W0 / H0 > aspect) { ch = H0; cw = Math.round(H0 * aspect); } else { cw = W0; ch = Math.round(W0 / aspect); }
cw = Math.round(cw / 1.08); ch = Math.round(ch / 1.08);
const left = Math.round((W0 - cw) / 2);
const top = Math.max(0, Math.min(H0 - ch, Math.round(H0 * focusY - ch / 2)));
const targetW = Math.min(2000, cw);
let img = sharp(inp).extract({ left, top, width: cw, height: ch }).resize(targetW);
if (mirror) img = img.flop();
const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const STOPS = [[0, hex('#101a30')], [0.48, hex('#47648c')], [1, hex('#f0e5d1')]];
const tone = (l) => {
  const [a, b] = l < STOPS[1][0] ? [STOPS[0], STOPS[1]] : [STOPS[1], STOPS[2]];
  const t = (l - a[0]) / (b[0] - a[0]);
  return [0, 1, 2].map((c) => a[1][c] + (b[1][c] - a[1][c]) * t);
};
const K = 0.5; // grade strength
const { width: w, height: h } = info;
let seed = 1234567;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const t = tone(Math.min(1, Math.max(0, (l - 0.5) * 1.08 + 0.5)));
    const dx = x / w - 0.5, dy = y / h - 0.5;
    const vig = 1 - 0.32 * (dx * dx + dy * dy) * 2;
    const n = (rnd() - 0.5) * 14;
    for (let c = 0; c < 3; c++) {
      const v = ((c === 0 ? r : c === 1 ? g : b) * (1 - K) + t[c] * K) * vig + n;
      data[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
}
await sharp(data, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 86, mozjpeg: true }).toFile(out);
console.log(out, w + 'x' + h);
