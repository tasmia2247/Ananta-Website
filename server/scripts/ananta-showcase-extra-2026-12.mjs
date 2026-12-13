// Dec 2026: two more cards under "What we make, with quiet precision." on the home page:
// one more denim photo and one more woven photo, beside the Denim and Woven category cards.
// They are Settings → Home photo slots (home.showcase_denim_image, home.showcase_woven_image),
// so an editor can swap them in the admin later. Neither source photo is used elsewhere on the home page.
//   node scripts/ananta-showcase-extra-2026-12.mjs preview <out.jpg>
//   node --env-file=.env scripts/ananta-showcase-extra-2026-12.mjs apply
import sharp from 'sharp';
import { render } from './ananta-range-2026-12.mjs';

// [setting key, label, crop [file, l, t, w, h], output W, H, alt, sort]
const SLOTS = [
  ['home.showcase_denim_image', 'What we make: extra denim photo (card 3)', ['p32', 480, 0, 706, 941], 1500, 2000, 'Denim shirt and denim jacket on hangers above folded jeans and denim shorts', 17],
  ['home.showcase_woven_image', 'What we make: extra woven photo (card 4)', ['p33', 962, 0, 706, 941], 1500, 2000, 'Khaki, navy and olive woven chinos hanging on beige blocks', 17],
];

async function preview(out) {
  const bufs = await Promise.all(SLOTS.map(([, , crop]) => render(crop, 450, 600)));
  await sharp({ create: { width: 920, height: 600, channels: 3, background: '#222' } })
    .composite(bufs.map((input, i) => ({ input, left: i * 470, top: 0 }))).jpeg({ quality: 85 }).toFile(out);
  console.log('preview ->', out);
}

async function apply() {
  const { storeFile } = await import('../src/routes/media.ts');
  const { one, q, pool } = await import('../src/db.ts');
  const { upsertSetting } = await import('../src/settings.ts');
  for (const [key, label, crop, W, H, alt, sort] of SLOTS) {
    await upsertSetting({ key, grp: 'home', label, type: 'media', value: null, sort });
    // re-runnable: replace the photo already in this slot instead of adding another one
    const cur = await one('SELECT value FROM site_settings WHERE key = $1', [key]);
    const replaceId = Number(cur?.value) || undefined;
    const m = await storeFile(await render(crop, W, H), `ananta-showcase-${key.split('.')[1]}.jpg`, { category: 'brand', title: label, alt, replaceId });
    await q('UPDATE site_settings SET value = $2, updated_at = now() WHERE key = $1', [key, JSON.stringify(m.id)]);
    console.log(key, '->', m.id);
  }
  await pool.end();
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'preview') await preview(arg);
else if (cmd === 'apply') await apply();
else console.log('usage: preview <out.jpg> | apply');
