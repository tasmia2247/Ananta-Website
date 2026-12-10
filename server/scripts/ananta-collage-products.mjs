// Adds the six editorial collage photos (u28, enhanced into .data/collage28) as products.
// Each photo gets a 3:4 product crop (main image) and its full editorial crop in the gallery.
// Re-runs update the same products (matched by slug) and replace their images in place.
// Usage (from server/): node scripts/ananta-collage-products.mjs ../.data/collage28
import path from 'node:path';
import sharp from 'sharp';
import { storeFile } from '../src/routes/media.ts';
import { q, one, pool } from '../src/db.ts';

const SRC = process.argv[2];
const CAT = { shirts: 2, jackets: 3, denim: 8 };
const BU = { garments: 1, jeans: 2 };
const ITEMS = [
  { key: 'c28a', slug: 'denim-trucker-jacket', name: 'Denim Trucker Jacket', cats: [CAT.denim, CAT.jackets], bu: [BU.jeans], type: 'Denim apparel', materials: '100% cotton rigid denim, rinse wash',
    summary: 'Classic indigo trucker jacket with chest flap pockets, shank buttons and contrast topstitching.', alt: 'Man in a dark indigo denim trucker jacket over a white tee' },
  { key: 'c28b', slug: 'cotton-chore-jacket', name: 'Cotton Chore Jacket', cats: [CAT.jackets], bu: [BU.garments], type: 'Woven apparel', materials: 'Cotton twill, corduroy collar',
    summary: 'Relaxed unlined chore jacket in sand cotton twill with a contrast corduroy collar and patch pockets.', alt: 'Woman in a sand cotton chore jacket with a brown collar and indigo jeans' },
  { key: 'c28c', slug: 'striped-oxford-shirt', name: 'Striped Oxford Shirt', cats: [CAT.shirts], bu: [BU.garments], type: 'Woven apparel', materials: '100% cotton oxford, yarn-dyed stripe',
    summary: 'Button-down oxford shirt in a blue and white yarn-dyed stripe, with a chest pocket and box pleat.', alt: 'Man in a blue striped button-down oxford shirt' },
  { key: 'c28d', slug: 'white-poplin-shirt', name: 'White Poplin Shirt', cats: [CAT.shirts], bu: [BU.garments], type: 'Woven apparel', materials: '100% cotton poplin',
    summary: 'Crisp white poplin shirt with a relaxed fit, chest pocket and rolled-sleeve tabs.', alt: 'Woman in a crisp white poplin shirt tucked into dark trousers' },
  { key: 'c28e', slug: 'sherpa-collar-denim-jacket', name: 'Sherpa Collar Denim Jacket', cats: [CAT.denim, CAT.jackets], bu: [BU.jeans], type: 'Denim apparel', materials: 'Cotton denim, faux-sherpa collar',
    summary: 'Boxy dark-wash denim jacket with a cream faux-sherpa collar and button chest pockets.', alt: 'Woman in a dark denim jacket with a cream sherpa collar' },
  { key: 'c28f', slug: 'navy-bomber-jacket', name: 'Navy Bomber Jacket', cats: [CAT.jackets], bu: [BU.garments], type: 'Woven apparel', materials: 'Cotton-nylon twill, rib trims',
    summary: 'Unlined navy bomber in a cotton-nylon twill with a rib collar, cuffs and hem and a metal zip.', alt: 'Man in a navy bomber jacket over a grey knit' },
];

async function put(buf, name, opts, existingId) {
  return storeFile(buf, name, { category: 'products', ...opts, replaceId: existingId || null });
}

let sort = 1;
for (const it of ITEMS) {
  const file = path.join(SRC, `${it.key}.jpg`);
  const meta = await sharp(file).metadata();
  // product image: 3:4, keep the head and garment (top-weighted), cropped from the enhanced still
  const w = Math.min(meta.width, Math.round(meta.height * 0.75));
  const h = Math.round(w / 0.75);
  const main = await sharp(file).extract({ left: Math.round((meta.width - w) / 2), top: 0, width: w, height: Math.min(h, meta.height) })
    .resize(1500, 2000, { fit: 'cover', position: 'north' }).jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
  const full = await sharp(file).jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();

  const prev = await one('SELECT id, media_id, gallery FROM products WHERE slug = $1', [it.slug]);
  const m = await put(main, `ananta-product-${it.slug}.jpg`, { title: it.name, alt: it.alt }, prev?.media_id);
  const g = await put(full, `ananta-product-${it.slug}-editorial.jpg`, { title: `${it.name} — editorial`, alt: it.alt }, prev?.gallery?.[0]);
  const vals = [it.name, it.slug, it.cats, it.bu, it.type, it.materials, it.summary, m.id, [g.id], sort++];
  if (prev) {
    await q(`UPDATE products SET name=$1, slug=$2, category_ids=$3, business_unit_ids=$4, product_type=$5, materials=$6, summary=$7, media_id=$8, gallery=$9, sort_order=$10, updated_at=now() WHERE id=$11`, [...vals, prev.id]);
    console.log('updated', it.slug, prev.id);
  } else {
    const r = await one(`INSERT INTO products (name, slug, category_ids, business_unit_ids, product_type, materials, summary, media_id, gallery, sort_order, status, featured, specifications, related_ids, published_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'published',true,'[]'::jsonb,'{}',now()) RETURNING id`, vals);
    console.log('created', it.slug, r.id, 'media', m.id, g.id);
  }
}
await pool.end();
