// Dec 2026: denim and woven are fabric families, each covering pants, shirts, jackets and shorts.
// The "Denim pants" category becomes "Denim" (every denim garment), "Woven" keeps only non-denim
// woven garments, and every product gets a "<fabric> <garment>" label (Denim shirt, Woven pant ...)
// shown on its card. Re-runnable. Run from server/:  node --env-file=.env scripts/ananta-fabric-labels-2026-12.mjs
const { q, many, pool } = await import('../src/db.js');

const DENIM = 8, WOVEN = 1, BOOTCUT = 9, OVERALLS = 4;

await q(`UPDATE product_categories SET name='Denim', slug='denim', material_group='denim', sort_order=10, updated_at=now(),
  description='Jeans, denim shirts, jackets, shorts and dresses in rinse, raw, mid and light washes, finished in our own laundry.' WHERE id=$1`, [DENIM]);
await q(`UPDATE product_categories SET material_group='woven', sort_order=20, updated_at=now(),
  description='Chinos, tailored trousers, shirts, jackets and shorts in cotton twill, poplin and suiting.' WHERE id=$1`, [WOVEN]);
// Bootcut and Overalls were dropped: only Denim and Woven remain (archived, restorable from the admin)
await q(`UPDATE product_categories SET status='archived', updated_at=now() WHERE id = ANY($1)`, [[BOOTCUT, OVERALLS]]);

// slug -> [label, categories]
const P = {
  'girls-pinny': ['Denim overall', [DENIM]],
  'tanem': ['Denim overall', [DENIM]],
  'western-shirt': ['Denim shirt', [DENIM]],
  'washed-denim-jacket': ['Denim jacket', [DENIM]],
  'denim-trucker-jacket': ['Denim jacket', [DENIM]],
  'sherpa-collar-denim-jacket': ['Denim jacket', [DENIM]],
  'menz-cargo-shorts': ['Denim shorts', [DENIM]],
  'kotshop-2-mid': ['Denim shorts', [DENIM]],
  'belted-denim-shirt-dress': ['Denim dress', [DENIM]],
  'skiny-jean': ['Denim pant', [DENIM]],
  'bootcut-jeans': ['Denim pant', [DENIM]],
  'rinse-five-pocket-jeans': ['Denim pant', [DENIM]],
  'vintage-straight-jeans': ['Denim pant', [DENIM]],
  'raw-indigo-jeans': ['Denim pant', [DENIM]],
  'mid-wash-relaxed-jeans': ['Denim pant', [DENIM]],
  'rinse-wide-leg-jeans': ['Denim pant', [DENIM]],
  'baggy-jeans': ['Denim pant', [DENIM]],
  'black-straight-jeans': ['Denim pant', [DENIM]],
  'franklin-trouser': ['Woven pant', [WOVEN]],
  'charcoal-pleated-trouser': ['Woven pant', [WOVEN]],
  'victoria-twill': ['Woven pant', [WOVEN]],
  'burmuda-cargo-shorts': ['Woven shorts', [WOVEN]],
  'striped-oxford-shirt': ['Woven shirt', [WOVEN]],
  'white-poplin-shirt': ['Woven shirt', [WOVEN]],
  'cotton-chore-jacket': ['Woven jacket', [WOVEN]],
  'navy-bomber-jacket': ['Woven jacket', [WOVEN]],
};
for (const [slug, [label, cats]] of Object.entries(P)) {
  const r = await many('UPDATE products SET product_type=$2, category_ids=$3, updated_at=now() WHERE slug=$1 RETURNING id', [slug, label, cats]);
  console.log(r.length ? 'ok ' : 'MISSING ', slug, '->', label, cats.join(','));
}
const left = await many(`SELECT slug, product_type FROM products WHERE status='published' AND NOT (slug = ANY($1))`, [Object.keys(P)]);
if (left.length) console.log('not labelled:', left);

// the home-page body text and nav used the old category name
await q(`UPDATE site_settings SET value = to_jsonb(replace(value #>> '{}', 'Denim pants, bootcut jeans, woven trousers, shirts, jackets and overalls', 'Denim and woven pants, shirts, jackets, shorts and overalls')) WHERE key='home.products_body' AND jsonb_typeof(value)='string'`).catch((e) => console.log('settings:', e.message));
await pool.end();
