import { createRequire } from 'module';
import fs from 'fs';
import { fileURLToPath } from 'url';
const require = createRequire(new URL('../package.json', import.meta.url));
const sharp = require('sharp');
const S = fileURLToPath(new URL('../../.data/brand-photos/', import.meta.url));
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
const W = 2400, H = 1350;
// name: [file, left, top, width, height]
const J = {
  s1: ['u17.webp', 0, 24, 1024, 468],     // two models + silk (wide)
  s2: ['u14.webp', 0, 0, 1024, 1536],     // cream wide-leg suit
  s3: ['u18.webp', 0, 0, 435, 887],       // man, beige suit
  s4: ['u18.webp', 440, 0, 450, 887],     // woman, cream satin
  s5: ['u15.webp', 0, 0, 1024, 1536],     // charcoal suit
  s6: ['u20.webp', 1385, 0, 389, 887],    // woman, beige blazer + sunglasses
  s7: ['u18.webp', 1331, 0, 443, 887],    // man, navy jacket
};
for (const [k, [f, l, t, w, h]] of Object.entries(J)) {
  const buf = await sharp(S + f).extract({ left: l, top: t, width: w, height: h }).toBuffer();
  const fgW = Math.round(w * H / h);
  if (fgW > W * 0.92) {
    await sharp(buf).resize(W, H, { fit: 'cover', position: 'right', kernel: 'lanczos3' }).sharpen({ sigma: 0.6 }).jpeg({ quality: 86, mozjpeg: true }).toFile(`${OUT}/${k}.jpg`);
    console.log(k, 'cover'); continue;
  }
  const fg = await sharp(buf).resize({ height: H, kernel: 'lanczos3' }).sharpen({ sigma: 0.6 }).ensureAlpha().toBuffer();
  const feather = (0.38).toFixed(3);
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${fgW}" height="${H}"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${feather}" stop-color="#fff" stop-opacity="1"/><stop offset=".86" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  const fgM = await sharp(fg).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  const bg = await sharp(buf).resize(W, H, { fit: 'cover' }).blur(60).modulate({ brightness: 0.55, saturation: 0.6 }).toBuffer();
  const tint = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="t" x1="0" x2="1"><stop offset="0" stop-color="#121c33" stop-opacity=".92"/><stop offset=".55" stop-color="#1a2742" stop-opacity=".7"/><stop offset="1" stop-color="#263f66" stop-opacity=".35"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#t)"/></svg>`);
  const right = Math.round(W * 0.11); // leave room for the thumbnail column
  await sharp(bg).composite([{ input: tint }, { input: fgM, left: W - fgW - right, top: 0 }]).jpeg({ quality: 86, mozjpeg: true }).toFile(`${OUT}/${k}.jpg`);
  console.log(k, 'composed', fgW);
}
const files = fs.readdirSync(OUT).filter((f) => f.endsWith('.jpg')).sort();
const comps = [];
for (const [i, f] of files.entries()) comps.push({ input: await sharp(`${OUT}/${f}`).resize(480, 270).toBuffer(), left: (i % 4) * 480, top: Math.floor(i / 4) * 270 });
await sharp({ create: { width: 1920, height: 540, channels: 3, background: '#fff' } }).composite(comps).jpeg().toFile(`${OUT}/sheet.jpg.preview`);
