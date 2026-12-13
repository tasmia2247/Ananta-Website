// Fabric close-ups behind the home "Clients" carousel cards (Dec 2026).
// Cut from the client's own photo sets in .data/brand-photos, fabric only (no people), 600x800.
//   node scripts/ananta-buyer-fabrics-2026-12.mjs preview <out.jpg>   contact sheet
//   node scripts/ananta-buyer-fabrics-2026-12.mjs apply               write web/public/images/buyers/fabric-NN.jpg
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SRC = '../.data/brand-photos';
// [file, left, top, width, height]  (3:4 crops)
export const CROPS = [
  ['u18', 900, 0, 420, 560],    // navy fabric folds
  ['u19', 960, 230, 430, 573],  // jeans hanging on a rail
  ['u19', 0, 0, 450, 600],      // beige and navy drape
  ['u20', 900, 300, 420, 560],  // navy over beige twill
  ['u19', 960, 0, 430, 573],    // jeans rail with hangers
  ['u18', 900, 320, 420, 560],  // navy folds, lower
  ['u19', 0, 236, 450, 600],    // drape, lower
];

const render = ([f, l, t, w, h]) => sharp(`${SRC}/${f}.webp`).extract({ left: l, top: t, width: w, height: h })
  .resize(600, 800, { kernel: 'lanczos3' }).sharpen({ sigma: 0.6 }).modulate({ saturation: 0.95 }).jpeg({ quality: 82, mozjpeg: true });

const [cmd, out] = process.argv.slice(2);
if (cmd === 'preview') {
  const tiles = await Promise.all(CROPS.map(async (c, i) => ({ input: await render(c).resize(240, 320).toBuffer(), left: (i % 5) * 248, top: Math.floor(i / 5) * 328 })));
  await sharp({ create: { width: 5 * 248, height: 2 * 328, channels: 3, background: '#fff' } }).composite(tiles).jpeg().toFile(out);
  console.log('preview', out);
} else if (cmd === 'apply') {
  const dir = '../web/public/images/buyers';
  mkdirSync(dir, { recursive: true });
  for (const [i, c] of CROPS.entries()) await render(c).toFile(`${dir}/fabric-${String(i + 1).padStart(2, '0')}.jpg`);
  console.log('wrote', CROPS.length);
} else console.log('usage: preview <out.jpg> | apply');
