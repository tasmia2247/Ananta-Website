// Dec 2026: every decorative photo that showed non-denim fabric (blazers, suits, silk, wool drapes, the wrap dress)
// is replaced in place with a denim crop from the client's photos (.data/brand-photos/p31..p40).
// Media ids stay the same, so the settings that point at them keep working.
//   node scripts/ananta-denim-photos-2026-12.mjs preview <out.jpg>
//   node --env-file=.env scripts/ananta-denim-photos-2026-12.mjs apply
import sharp from 'sharp';
import { render } from './ananta-range-2026-12.mjs';

// [media id, where, crop [file, l, t, w, h], output W, H, alt]
const SWAPS = [
  [316, 'home hero panel 1', ['p31', 300, 0, 512, 1024], 1000, 2000, 'Man in a dark rinse denim jacket and jeans'],
  // Every home slot uses a different source photo (hero panels, showcase categories, capabilities band, cta).
  [324, 'home hero panel 1c', ['p40', 260, 0, 470, 941], 1000, 2000, 'Washed black straight jeans'],
  [317, 'home hero panel 2', ['p37', 770, 80, 404, 807], 1000, 2000, 'Woman in light wide-leg jeans'],
  [318, 'home hero panel 3', ['p48', 695, 0, 470, 941], 1000, 2000, 'Woman in a belted denim jacket and jeans walking past sewing lines'],
  [320, 'home hero panel 3b', ['p35', 90, 0, 470, 941], 1000, 2000, 'Vintage-wash and raw indigo straight jeans'],
  [319, 'home hero panel 4', ['p36', 450, 0, 443, 887], 1000, 2000, 'Woman in a denim shirt and wide-leg jeans'],
  [325, 'home hero panel 4c', ['p38', 340, 0, 512, 1024], 1000, 2000, 'Dark rinse wide-leg jeans'],
  [328, 'home capabilities image', ['p34', 0, 0, 1672, 941], 2400, 1350, 'Indigo jeans, light-wash stacks and woven chinos on beige blocks'],
  // the Denim pants category card (was p37, now in hero panel 2)
  [382, 'denim pants category', ['p47', 944, 100, 468, 624], 1500, 2000, 'Folded indigo denim and natural twill'],
  // the Woven category image (was cut from p33, which the Bootcut category also uses)
  [384, 'woven category', ['p51', 110, 40, 700, 933], 1500, 2000, 'Man in khaki chinos and woman in navy wide-leg woven trousers'],
  // page headers: shown in a ~1.4:1 box (object-fit: cover), so all are 2400x1650 and framed on denim only
  [329, 'about header', ['p31', 0, 0, 1536, 1024], 2400, 1650, 'Couple in matching dark denim'],
  [331, 'products header', ['p47', 942, 80, 939, 671], 2400, 1650, 'Folded denim and twill beside a rail of woven shirts and a denim jacket'],
  [334, 'news header', ['p33', 0, 40, 960, 662], 2400, 1650, 'Folded denim and mid-wash bootcut jeans'],
  [336, 'contact header', ['p38', 0, 100, 800, 552], 2400, 1650, 'Dark rinse wide-leg jeans on a beige plinth'],
  [337, 'certifications header', ['p40', 0, 150, 860, 593], 2400, 1650, 'Washed black straight jeans'],
  [338, 'clients header', ['p39', 150, 150, 760, 524], 2400, 1650, 'Baggy mid-wash jeans'],
  [339, 'downloads header', ['p37', 540, 100, 700, 483], 2400, 1650, 'Models in dark and light denim'],
  [340, 'media header', ['p34', 0, 160, 700, 483], 2400, 1650, 'Stacked and draped indigo jeans'],
  [341, 'pages header', ['p32', 700, 0, 972, 670], 2400, 1650, 'Denim jacket and jeans on a rail'],
];

async function preview(out) {
  const comps = []; const cw = 200, ch = 200, cols = 6;
  for (const [n, [id, where, crop, W, H]] of SWAPS.entries()) {
    const buf = await sharp(await render(crop, Math.round(W / 2), Math.round(H / 2))).resize(cw, ch, { fit: 'contain', background: '#222' }).toBuffer();
    const x = (n % cols) * (cw + 6), y = Math.floor(n / cols) * (ch + 22);
    comps.push({ input: buf, left: x, top: y + 20 });
    comps.push({ input: Buffer.from(`<svg width="${cw}" height="18"><text x="2" y="13" font-size="12" font-family="Arial" fill="#fff">${id} ${where}</text></svg>`), left: x, top: y });
  }
  await sharp({ create: { width: cols * (cw + 6), height: Math.ceil(SWAPS.length / cols) * (ch + 22), channels: 3, background: '#222' } }).composite(comps).jpeg({ quality: 80 }).toFile(out);
  console.log('preview ->', out);
}

async function apply() {
  const { storeFile } = await import('../src/routes/media.js');
  const { pool } = await import('../src/db.js');
  for (const [id, where, crop, W, H, alt] of SWAPS) {
    const m = await storeFile(await render(crop, W, H), `ananta-denim-${id}.jpg`, { category: 'brand', title: `Denim — ${where}`, alt, replaceId: id });
    console.log(id, where, '->', m.id);
  }
  await pool.end();
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'preview') await preview(arg);
else if (cmd === 'apply') await apply();
