// Cuts single photos out of the brand collages in .data/brand-photos and enhances them:
// lanczos upscale to a web-ready size, gentle local contrast (CLAHE), unsharp mask, light noise-free finish.
// Usage: node scripts/ananta-enhance.mjs <outdir>
import { createRequire } from 'module';
import fs from 'fs';
import { fileURLToPath } from 'url';
const require = createRequire(new URL('../package.json', import.meta.url));
const sharp = require('sharp');
const SRC = fileURLToPath(new URL('../../.data/brand-photos/', import.meta.url));
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });

// key: [file, left, top, width, height, target, trimRight] — target = { h } for portrait panels or { w } for wide shots
export const CUTS = {
  // u20: the original four hero panels
  p20a: ['u20.webp', 0, 0, 343, 887, { h: 2000 }],
  p20b: ['u20.webp', 387, 0, 454, 887, { h: 2000 }],
  p20c: ['u20.webp', 901, 0, 444, 887, { h: 2000 }],
  p20d: ['u20.webp', 1385, 0, 389, 887, { h: 2000 }],
  // u19: process panels
  p19a: ['u19.webp', 0, 0, 475, 836, { h: 2000 }],
  p19b: ['u19.webp', 481, 0, 467, 836, { h: 2000 }],
  p19c: ['u19.webp', 953, 0, 460, 836, { h: 2000 }],
  p19d: ['u19.webp', 1418, 0, 463, 836, { h: 2000 }],
  // u18: portraits
  p18a: ['u18.webp', 0, 0, 435, 887, { h: 1800 }],
  p18b: ['u18.webp', 440, 0, 450, 887, { h: 1800 }],
  p18c: ['u18.webp', 895, 0, 429, 887, { h: 1800 }],
  p18d: ['u18.webp', 1331, 0, 443, 887, { h: 1800 }],
  // u16 / u17: stacked banners
  b16a: ['u16.webp', 0, 0, 1024, 329, { w: 2400 }],
  b16b: ['u16.webp', 0, 333, 1024, 325, { w: 2400 }],
  b16c: ['u16.webp', 0, 661, 1024, 288, { w: 2400 }],
  b16d: ['u16.webp', 0, 954, 1024, 274, { w: 2400 }],
  b16e: ['u16.webp', 0, 1232, 1024, 304, { w: 2400 }],
  b17a: ['u17.webp', 0, 24, 1024, 468, { w: 2400 }],
  b17b: ['u17.webp', 0, 497, 1024, 342, { w: 2400 }],
  b17c: ['u17.webp', 0, 844, 1024, 333, { w: 2400 }],
  b17d: ['u17.webp', 0, 1181, 1024, 355, { w: 2400 }],
  // single full images
  s14: ['u14.webp', 0, 0, 1024, 1536, { h: 2200 }],
  s15: ['u15.webp', 0, 0, 1024, 1536, { h: 2200 }],
  s21: ['u21.webp', 0, 0, 1672, 941, { w: 2600 }],
  s22: ['u22.webp', 0, 0, 1752, 897, { w: 2600 }],
  s23: ['u23.webp', 0, 0, 1199, 1312, { h: 2200 }],
  s24: ['u24.webp', 0, 0, 1672, 941, { w: 2600 }],
  // product collage (u28): six editorial outfits
  c28a: ['u28.webp', 0, 0, 421, 941, { h: 2000 }],      // navy denim trucker jacket, man
  c28b: ['u28.webp', 424, 0, 467, 941, { h: 2000 }],    // beige chore jacket, woman
  c28c: ['u28.webp', 894, 0, 397, 423, { h: 1600 }],    // blue striped oxford shirt
  c28d: ['u28.webp', 1294, 0, 378, 433, { h: 1600 }],   // white poplin shirt
  c28e: ['u28.webp', 894, 427, 397, 514, { h: 1800 }],  // sherpa-collar denim jacket
  c28f: ['u28.webp', 1294, 436, 378, 505, { h: 1800 }], // navy bomber jacket
};

async function enhance([file, l, t, w, h, target]) {
  const factor = target.h ? target.h / h : target.w / w;
  let img = sharp(SRC + file).extract({ left: l, top: t, width: w, height: h });
  // upscale in two lanczos steps (smoother edges than one big jump), sharpening in between
  if (factor > 1.6) {
    const mid = Math.sqrt(factor);
    img = sharp(await img.resize({ width: Math.round(w * mid), kernel: 'lanczos3' }).sharpen({ sigma: 0.6, m1: 0.4, m2: 1.2 }).toBuffer());
  }
  return img
    .resize(target.h ? { height: target.h, kernel: 'lanczos3' } : { width: target.w, kernel: 'lanczos3' })
    .clahe({ width: 96, height: 96, maxSlope: 2 })   // gentle local contrast / clarity
    .sharpen({ sigma: 1.1, m1: 0.5, m2: 2.4, x1: 2, y2: 12, y3: 18 })
    .linear(1.05, -6)                                  // restore contrast lifted by CLAHE
    .modulate({ saturation: 1.05 })
    .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' });
}

if (OUT) {
  const only = process.argv.slice(3);
  for (const [k, c] of Object.entries(CUTS)) {
    if (only.length && !only.includes(k)) continue;
    await (await enhance(c)).toFile(`${OUT}/${k}.jpg`);
    const m = await sharp(`${OUT}/${k}.jpg`).metadata();
    console.log(k, `${m.width}x${m.height}`);
  }
}
