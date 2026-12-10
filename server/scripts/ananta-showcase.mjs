// Home "What we make" showcase: one elegant photo per product category.
// Crops each source to 3:4, warms it toward the site's beige (white backdrops become beige),
// stores it through the media pipeline and sets it as the category image.
// Usage (from server/): node scripts/ananta-showcase.mjs <srcdir>
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { storeFile } from '../src/routes/media.js';
import { q, one, pool } from '../src/db.js';

const SRC = process.argv[2];
const PICKS = {
  denim: { pos: 'attention', alt: 'Stack of folded blue jeans' },
  shirts: { pos: 'attention', alt: 'Woven shirts on wooden hangers' },
  trousers: { pos: 'attention', alt: 'Cream tailored trousers' },
  'formal-trousers': { pos: 'attention', alt: 'Beige wide-leg formal trousers' },
  'unlined-jackets': { pos: 'attention', alt: 'Camel unlined jacket on a hanger' },
  'sweaters-and-knitwear': { pos: 'attention', alt: 'Stack of folded knit sweaters' },
  schoolwear: { pos: 'attention', alt: 'Folded navy woven shirt' },
  'leather-bags-and-small-leather-goods': { pos: 'attention', alt: 'Tan leather tote bag' },
};
const BEIGE = { r: 250, g: 244, b: 233 }; // multiply: white -> beige, colours keep their depth

for (const [slug, o] of Object.entries(PICKS)) {
  const cat = await one('SELECT id, name, media_id FROM product_categories WHERE slug = $1', [slug]);
  if (!cat) { console.log('no category', slug); continue; }
  const base = await sharp(path.join(SRC, `${slug}.jpg`)).rotate()
    .resize(1500, 2000, { fit: 'cover', position: o.pos })
    .modulate({ saturation: 0.94 })
    .toBuffer();
  const out = await sharp(base)
    .composite([{ input: { create: { width: 1500, height: 2000, channels: 3, background: BEIGE } }, blend: 'multiply' }])
    .sharpen({ sigma: 0.8, m1: 0.4, m2: 1.6 })
    .jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toBuffer();
  // re-runs replace the showcase photo in place instead of adding another file
  const cur = await one("SELECT id FROM media_assets WHERE id = $1 AND original_name LIKE 'ananta-showcase-%'", [cat.media_id]).catch(() => null);
  const row = await storeFile(out, `ananta-showcase-${slug}.jpg`, { category: 'products', title: `${cat.name} — showcase`, alt: o.alt, replaceId: cur?.id || null });
  await q('UPDATE product_categories SET media_id = $1, updated_at = now() WHERE id = $2', [row.id, cat.id]);
  console.log(slug, 'old', cat.media_id, '-> new', row.id);
}
await pool.end();
