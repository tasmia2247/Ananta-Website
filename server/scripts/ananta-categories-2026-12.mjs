// Dec 2026: product categories cut to four (Denim pants, Woven, Bootcut, Overalls) and leather taken off the site.
// Re-runnable. Run from server/:  node --env-file=.env scripts/ananta-categories-2026-12.mjs
// Everything removed is archived (not deleted), so it can be restored from the admin.
import { render } from './ananta-range-2026-12.mjs';

const { storeFile } = await import('../src/routes/media.js');
const { q, one, many, pool } = await import('../src/db.js');

const CATS = [
  { id: 8, name: 'Denim pants', slug: 'denim-pants', group: 'denim', sort: 10,
    description: 'Five-pocket jeans in straight, skinny, relaxed, wide-leg and baggy fits, washed and finished in our own laundry.' },
  { id: 1, name: 'Woven', slug: 'woven', group: 'woven', sort: 20,
    description: 'Chinos, tailored trousers, shirts, jackets and shorts in cotton twill, poplin, suiting and denim.' },
  { id: 9, name: 'Bootcut', slug: 'bootcut', group: 'denim', sort: 30, crop: ['p33', 430, 60, 600, 881],
    alt: 'Mid-wash bootcut jeans draped over beige blocks',
    description: 'Bootcut jeans with a fitted thigh and a soft kick at the hem, in rinse and mid washes.' },
  { id: 4, name: 'Overalls', slug: 'overalls', group: 'woven', sort: 40,
    description: 'Denim pinafores, dungarees and overall dresses for girls and baby girls, with button fronts and patch pockets.' },
];
const DENIM_PANTS = ['skiny-jean', 'bootcut-jeans', 'rinse-five-pocket-jeans', 'vintage-straight-jeans', 'raw-indigo-jeans', 'mid-wash-relaxed-jeans', 'rinse-wide-leg-jeans', 'baggy-jeans', 'black-straight-jeans'];
const BOOTCUT = ['bootcut-jeans'];
const OVERALLS = ['girls-pinny', 'tanem'];

// 1. the four categories
for (const c of CATS) {
  let mediaId = null;
  if (c.crop) {
    const cur = await one('SELECT media_id FROM product_categories WHERE id = $1', [c.id]);
    const owned = cur?.media_id ? await one(`SELECT id FROM media_assets WHERE id = $1 AND original_name = $2`, [cur.media_id, `ananta-range-cat-${c.slug}.jpg`]) : null;
    mediaId = (await storeFile(await render(c.crop), `ananta-range-cat-${c.slug}.jpg`, { category: 'products', title: `${c.name} — category`, alt: c.alt, replaceId: owned?.id || null })).id;
  }
  await q(`UPDATE product_categories SET name=$2, slug=$3, material_group=$4, sort_order=$5, description=$6, media_id=COALESCE($7, media_id), status='published', updated_at=now() WHERE id=$1`,
    [c.id, c.name, c.slug, c.group, c.sort, c.description, mediaId]);
}
const keepIds = CATS.map((c) => c.id);
const gone = await many(`UPDATE product_categories SET status='archived', updated_at=now() WHERE id <> ALL($1) AND status <> 'archived' RETURNING slug`, [keepIds]);
console.log('categories kept:', CATS.map((c) => c.slug).join(', '), '| archived:', gone.map((r) => r.slug).join(', ') || 'none');

// 2. leather products off the site
const leather = await many(`UPDATE products SET status='archived', updated_at=now() WHERE 7 = ANY(category_ids) AND status <> 'archived' RETURNING slug`);
console.log('leather products archived:', leather.length);

// 3. every live product into the new categories
const live = await many(`SELECT id, slug FROM products WHERE status = 'published'`);
for (const p of live) {
  const ids = [];
  if (DENIM_PANTS.includes(p.slug)) ids.push(8);
  if (BOOTCUT.includes(p.slug)) ids.push(9);
  if (OVERALLS.includes(p.slug)) ids.push(4);
  if (!ids.length) ids.push(1);
  await q('UPDATE products SET category_ids=$2, updated_at=now() WHERE id=$1', [p.id, ids]);
}
console.log('products recategorised:', live.length);

// 4. leather wording, menus and records
const SWAP = [
  ['Trousers, shirts, unlined jackets, overalls, shorts, schoolwear and leather goods', 'Denim pants, bootcut jeans, woven trousers, shirts, jackets and overalls'],
  ['Apparel & Leather Manufacturer', 'Denim & Woven Apparel Manufacturer'],
  ['Woven apparel & leather goods', 'Denim & woven apparel'],
  ['woven apparel & leather goods', 'denim & woven apparel'],
  ['Woven apparel and leather goods', 'Denim and woven apparel'],
  ['woven apparel and leather goods', 'denim and woven apparel'],
  ['Woven apparel & leather', 'Denim & woven apparel'],
];
const swap = (s) => SWAP.reduce((acc, [a, b]) => acc.split(a).join(b), s);
for (const r of await many(`SELECT key, value FROM site_settings WHERE value::text ILIKE '%leather%'`)) {
  if (typeof r.value !== 'string') { console.log('skip non-string setting', r.key); continue; }
  const v = swap(r.value);
  if (v !== r.value) { await q('UPDATE site_settings SET value=$2, updated_at=now() WHERE key=$1', [r.key, JSON.stringify(v)]); console.log('setting', r.key); }
  else console.log('setting left as is (no known phrase):', r.key);
}
for (const [t, col] of [['sliders', 'subtitle'], ['pages', 'meta_description'], ['navigation_items', 'description']]) {
  for (const r of await many(`SELECT id, ${col} v FROM ${t} WHERE ${col} ILIKE '%leather%' AND status <> 'archived'`)) {
    const v = swap(r.v);
    if (v !== r.v) { await q(`UPDATE ${t} SET ${col}=$2, updated_at=now() WHERE id=$1`, [r.id, v]); console.log(t, r.id, col); }
  }
}
await q(`UPDATE navigation_items SET status='archived', updated_at=now() WHERE url ILIKE '%leather%'`);
await q(`UPDATE milestones SET status='archived', updated_at=now() WHERE title ILIKE '%leather%'`);
await q(`UPDATE office_locations SET status='archived', updated_at=now() WHERE name ILIKE '%leather%'`);
await q(`UPDATE redirects SET to_path='/products', updated_at=now() WHERE to_path ILIKE '%leather%'`);
// old ?category= links are mapped to the new slugs in web/app/products/page.jsx (LEGACY)
console.log('menus, milestone, office and redirect updated');
await pool.end();
