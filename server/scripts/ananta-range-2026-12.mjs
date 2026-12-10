// Denim and woven range, Dec 2026: the client's 10 product photos (.data/brand-photos/p31..p40) become
// the product and category images; the stock (Unsplash) denim/woven products are retired.
// Product names follow the old ananta.com.bd catalogue (Girls Pinny, Tanem, Kotshop-2 Mid, Franklin Trouser…).
//
//   node scripts/ananta-range-2026-12.mjs preview <out.jpg>   contact sheet of every crop, nothing written
//   node scripts/ananta-range-2026-12.mjs apply               import images, update products and categories
// Re-runs replace images in place (matched by product slug / category slug).
import path from 'node:path';
import sharp from 'sharp';

const SRC = path.resolve('../.data/brand-photos');
const CAT = { trousers: 1, shirts: 2, jackets: 3, overalls: 4, shorts: 5, schoolwear: 6, denim: 8, formal: 9, knit: 10 };
const BU = { agl: 1, ajl: 2, asl: 7 };

// [file, left, top, width, height]
export const PRODUCTS = [
  { slug: 'girls-pinny', name: 'Girls Pinny', crop: ['p32', 30, 105, 340, 650, 'pad'], cats: [CAT.overalls, CAT.denim, CAT.schoolwear], bu: [BU.ajl], type: 'Denim apparel', materials: 'Rinse-wash cotton denim',
    summary: 'Button-front denim pinafore with patch pockets and a gathered skirt. Category: Girls.', alt: 'Dark denim pinafore dress with patch pockets on a wooden hanger' },
  { slug: 'tanem', name: 'Tanem', crop: ['p32', 305, 110, 225, 460, 'pad'], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Light cotton denim, embroidered hem',
    summary: 'Light-wash denim pinafore dress with a frilled strap and an embroidered floral hem. Category: Baby girls.', alt: 'Light denim baby dress with frilled straps and embroidered hem' },
  { slug: 'western-shirt', name: 'Western Shirt', crop: ['p32', 500, 0, 340, 505, 'pad'], cats: [CAT.shirts, CAT.denim], bu: [BU.agl, BU.asl], type: 'Woven apparel', materials: 'Cotton denim, snap buttons',
    summary: 'Indigo denim western shirt with pointed yokes, flap pockets and pearl snaps. Category: Menz.', alt: 'Indigo denim western shirt with flap pockets on a hanger' },
  { slug: 'washed-denim-jacket', name: 'Washed Denim Jacket', crop: ['p32', 810, 25, 345, 445, 'pad'], cats: [CAT.jackets, CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Mid-wash cotton denim',
    summary: 'Mid-wash trucker jacket with flap chest pockets and shank buttons. Category: Boys.', alt: 'Mid-wash denim jacket on a wooden hanger' },
  { slug: 'menz-cargo-shorts', name: 'Menz Cargo Shorts', crop: ['p32', 335, 585, 320, 285, 'pad'], cats: [CAT.shorts, CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Rinse cotton denim',
    summary: 'Dark rinse denim cargo shorts with bellowed side pockets. Category: Menz.', alt: 'Dark denim cargo shorts with side pockets' },
  { slug: 'kotshop-2-mid', name: 'Kotshop-2 Mid', crop: ['p32', 650, 595, 300, 270, 'pad'], cats: [CAT.shorts, CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Stone-wash stretch denim',
    summary: 'Five-pocket mid-rise denim shorts in a light stone wash, with turn-up hems. Category: Teenage girls.', alt: 'Light-wash denim shorts with rolled hems' },
  { slug: 'burmuda-cargo-shorts', name: 'Burmuda Cargo Shorts', crop: ['p32', 915, 600, 315, 285, 'pad'], cats: [CAT.shorts], bu: [BU.agl, BU.asl], type: 'Woven apparel', materials: 'Printed cotton twill',
    summary: 'Bermuda-length cargo shorts in a blue camouflage print with flap pockets. Category: Menz.', alt: 'Blue camouflage cargo shorts' },
  { slug: 'skiny-jean', name: 'Skiny Jean', crop: ['p32', 1125, 35, 250, 615, 'pad'], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Stretch rinse denim',
    summary: 'Slim five-pocket jeans in a deep rinse with turn-up hems. Category: Girls.', alt: 'Dark rinse slim jeans hanging on a clip hanger' },
  { slug: 'belted-denim-shirt-dress', name: 'Belted Denim Shirt Dress', crop: ['p31', 690, 40, 520, 693], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Cotton denim',
    summary: 'Midi shirt dress in rinse denim with flap pockets, a tie belt and a button-through skirt. Category: Ladies.', alt: 'Woman in a belted dark denim midi shirt dress' },
  { slug: 'bootcut-jeans', name: 'Bootcut Jeans', crop: ['p33', 490, 80, 480, 830], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Mid-wash cotton denim',
    summary: 'Five-pocket bootcut jeans in a softly abraded mid wash. Category: Ladies.', alt: 'Mid-wash bootcut jeans draped over a beige plinth' },
  { slug: 'rinse-five-pocket-jeans', name: 'Rinse Five-Pocket Jeans', crop: ['p34', 60, 240, 760, 701], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Rigid indigo denim',
    summary: 'Classic five-pocket jeans in a deep indigo rinse with contrast stitching. Category: Menz.', alt: 'Deep indigo five-pocket jeans on a beige block' },
  { slug: 'vintage-straight-jeans', name: 'Vintage Straight Jeans', crop: ['p35', 95, 70, 335, 800], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Light vintage-wash denim',
    summary: 'Straight-leg jeans in a light vintage wash with whiskering and soft fades. Category: Menz.', alt: 'Light vintage-wash straight jeans' },
  { slug: 'raw-indigo-jeans', name: 'Raw Indigo Jeans', crop: ['p35', 415, 40, 335, 660], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Raw indigo denim',
    summary: 'Unwashed raw indigo straight jeans with copper rivets. Category: Menz.', alt: 'Raw indigo straight jeans' },
  { slug: 'mid-wash-relaxed-jeans', name: 'Mid-Wash Relaxed Jeans', crop: ['p35', 725, 50, 335, 640], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Mid-wash cotton denim',
    summary: 'Relaxed straight jeans in a mid blue wash with hand-sanded highlights. Category: Menz.', alt: 'Mid-wash relaxed straight jeans' },
  { slug: 'rinse-wide-leg-jeans', name: 'Rinse Wide-Leg Jeans', crop: ['p38', 280, 220, 590, 804], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Rinse cotton denim',
    summary: 'High-rise wide-leg jeans in a dark rinse with a long, fluid leg. Category: Ladies.', alt: 'Dark rinse wide-leg jeans on a beige plinth' },
  { slug: 'franklin-trouser', name: 'Franklin Trouser', crop: ['p38', 780, 110, 470, 870], cats: [CAT.formal, CAT.trousers], bu: [BU.agl, BU.asl], type: 'Woven apparel', materials: 'Cotton twill',
    summary: 'Pleated wide-leg trouser in khaki cotton twill with pressed creases. Category: Menz.', alt: 'Khaki pleated wide-leg trousers against a navy block' },
  { slug: 'baggy-jeans', name: 'Baggy Jeans', crop: ['p39', 410, 110, 680, 820], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Mid-wash cotton denim',
    summary: 'Baggy wide-leg jeans in a mid wash with a laser-etched texture. Category: Ladies.', alt: 'Mid-wash baggy wide-leg jeans on beige blocks' },
  { slug: 'charcoal-pleated-trouser', name: 'Charcoal Pleated Trouser', crop: ['p39', 870, 20, 480, 750], cats: [CAT.formal], bu: [BU.agl, BU.asl], type: 'Woven apparel', materials: 'Poly-viscose suiting',
    summary: 'Single-pleat tailored trouser in charcoal suiting with slant pockets. Category: Menz.', alt: 'Charcoal pleated tailored trousers' },
  { slug: 'black-straight-jeans', name: 'Black Straight Jeans', crop: ['p40', 150, 170, 690, 740], cats: [CAT.denim], bu: [BU.ajl], type: 'Denim apparel', materials: 'Black cotton denim',
    summary: 'Straight five-pocket jeans in washed black denim with turn-ups. Category: Menz.', alt: 'Washed black straight jeans on a beige block' },
  { slug: 'victoria-twill', name: 'Victoria Twill', crop: ['p40', 870, 50, 560, 790], cats: [CAT.trousers], bu: [BU.agl, BU.asl], type: 'Woven apparel', materials: 'Cotton twill',
    summary: 'Flat-front chino in stone cotton twill with a pressed crease. Category: Girls.', alt: 'Folded stone cotton twill chinos on a navy block' },
];

// category images: group shots, different framing from the single-product crops
export const CATEGORIES = [
  { slug: 'denim', crop: ['p37', 560, 80, 620, 807], alt: 'Models in dark and light denim on concrete blocks' },
  { slug: 'unlined-jackets', crop: ['p31', 230, 100, 600, 924], alt: 'Man in a dark denim trucker jacket and jeans' },
  { slug: 'trousers', crop: ['p33', 940, 150, 732, 791], alt: 'Khaki, navy and olive chinos folded on beige blocks' },
  { slug: 'formal-trousers', crop: ['p35', 1000, 40, 672, 860], alt: 'Khaki and navy pleated trousers with folded pairs below' },
  { slug: 'schoolwear', crop: ['p34', 700, 20, 972, 921], alt: 'Navy and khaki school trousers, pressed and folded' },
  { slug: 'sweaters-and-knitwear', crop: ['p36', 955, 100, 300, 787], alt: 'Woman in a cream knit sweater and navy trousers' },
  { slug: 'shirts', crop: ['p32', 500, 0, 660, 505, 'pad'], alt: 'Denim western shirt and denim jacket on hangers' },
  { slug: 'overalls', crop: ['p32', 20, 100, 515, 660], alt: 'Denim pinafore dresses on wooden hangers' },
  { slug: 'shorts', crop: ['p32', 330, 580, 905, 310, 'pad'], alt: 'Dark denim, light denim and camouflage cargo shorts' },
];

// crop -> 3:4 portrait. 'expand' (default) widens/heightens the crop into the real photo around its centre;
// 'pad' (or when the photo edge is reached) frames the crop on a blurred, dimmed copy of itself. Then enhanced.
export async function render([file, l, t, w, h, mode = 'expand'], W = 1500, H = 2000) {
  const src = path.join(SRC, `${file}.webp`);
  const meta = await sharp(src).metadata();
  const ratio = W / H;
  if (mode === 'expand' && Math.abs(w / h - ratio) > 0.02) {
    if (w / h < ratio) { const nw = Math.min(meta.width, Math.round(h * ratio)); l = Math.max(0, Math.min(meta.width - nw, Math.round(l - (nw - w) / 2))); w = nw; }
    else { const nh = Math.min(meta.height, Math.round(w / ratio)); t = Math.max(0, Math.min(meta.height - nh, Math.round(t - (nh - h) / 2))); h = nh; }
  }
  let img = await sharp(src).extract({ left: l, top: t, width: w, height: h }).toBuffer();
  // upscale small crops in two lanczos steps with light sharpening between
  const factor = Math.min(W / w, H / h);
  if (factor > 1.6) {
    const mid = Math.sqrt(factor);
    img = await sharp(img).resize({ width: Math.round(w * mid), kernel: 'lanczos3' }).sharpen({ sigma: 0.6, m1: 0.4, m2: 1.2 }).toBuffer();
  }
  if (Math.abs(w / h - ratio) > 0.02) {
    const bg = await sharp(img).resize(W, H, { fit: 'cover' }).blur(38).modulate({ brightness: 0.86 }).toBuffer();
    const fg = await sharp(img).resize(W, H, { fit: 'inside', kernel: 'lanczos3' }).toBuffer();
    img = await sharp(bg).composite([{ input: fg, gravity: 'center' }]).toBuffer();
  }
  return sharp(img)
    .resize(W, H, { fit: 'cover', kernel: 'lanczos3' })
    .clahe({ width: 96, height: 96, maxSlope: 2 })
    .sharpen({ sigma: 1.0, m1: 0.5, m2: 2.2 })
    .modulate({ saturation: 1.03 })
    .jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toBuffer();
}

async function preview(out) {
  const all = [...PRODUCTS.map((p) => [p.slug, p.crop]), ...CATEGORIES.map((c) => [`cat:${c.slug}`, c.crop])];
  const cw = 240, ch = 320, cols = 8;
  const comps = [];
  for (const [n, [label, crop]] of all.entries()) {
    const buf = await sharp(await render(crop, 600, 800)).resize(cw, ch).toBuffer();
    const x = (n % cols) * (cw + 6), y = Math.floor(n / cols) * (ch + 26);
    comps.push({ input: buf, left: x, top: y + 22 });
    comps.push({ input: Buffer.from(`<svg width="${cw}" height="20"><text x="2" y="15" font-size="13" font-family="Arial" fill="#fff">${label}</text></svg>`), left: x, top: y });
  }
  const rows = Math.ceil(all.length / cols);
  await sharp({ create: { width: cols * (cw + 6), height: rows * (ch + 26), channels: 3, background: '#1a2742' } }).composite(comps).jpeg({ quality: 80 }).toFile(out);
  console.log('preview', all.length, 'crops ->', out);
}

async function apply() {
  const { storeFile } = await import('../src/routes/media.ts');
  const { q, one, many, pool } = await import('../src/db.ts');
  let sort = 1; // the new range leads; the collage products follow
  const keep = new Set();
  for (const p of PRODUCTS) {
    const prev = await one('SELECT id, media_id FROM products WHERE slug = $1', [p.slug]);
    const owned = prev?.media_id ? await one(`SELECT id FROM media_assets WHERE id = $1 AND original_name LIKE 'ananta-range-%'`, [prev.media_id]) : null;
    const m = await storeFile(await render(p.crop), `ananta-range-${p.slug}.jpg`, { category: 'products', title: p.name, alt: p.alt, replaceId: owned?.id || null });
    const vals = [p.name, p.cats, p.bu, p.type, p.materials, p.summary, m.id, sort++];
    if (prev) {
      await q(`UPDATE products SET name=$1, category_ids=$2, business_unit_ids=$3, product_type=$4, materials=$5, summary=$6, media_id=$7, gallery='{}', sort_order=$8,
        status='published', featured=true, updated_at=now() WHERE id=$9`, [...vals, prev.id]);
      console.log('updated', p.slug, prev.id, 'media', m.id);
    } else {
      const r = await one(`INSERT INTO products (name, category_ids, business_unit_ids, product_type, materials, summary, media_id, sort_order, slug, status, featured, gallery, specifications, related_ids, published_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'published',true,'{}','[]'::jsonb,'{}',now()) RETURNING id`, [...vals, p.slug]);
      console.log('created', p.slug, r.id, 'media', m.id);
    }
    keep.add(p.slug);
  }
  for (const c of CATEGORIES) {
    const cat = await one('SELECT id, media_id FROM product_categories WHERE slug = $1', [c.slug]);
    const owned = cat?.media_id ? await one(`SELECT id FROM media_assets WHERE id = $1 AND original_name LIKE 'ananta-range-cat-%'`, [cat.media_id]) : null;
    const m = await storeFile(await render(c.crop), `ananta-range-cat-${c.slug}.jpg`, { category: 'products', title: `${c.slug} — category`, alt: c.alt, replaceId: owned?.id || null });
    await q('UPDATE product_categories SET media_id = $1, updated_at = now() WHERE id = $2', [m.id, cat.id]);
    console.log('category', c.slug, 'media', m.id);
  }
  // retire the remaining stock-photo apparel products (leather goods and the collage products stay)
  const old = await many(`SELECT id, slug FROM products WHERE status = 'published' AND NOT (7 = ANY(category_ids) AND array_length(category_ids,1) = 1)
    AND slug <> ALL($1) AND media_id IN (SELECT id FROM media_assets WHERE original_name LIKE 'unsplash-%')`, [[...keep]]);
  if (old.length) await q(`UPDATE products SET status='archived', updated_at=now() WHERE id = ANY($1)`, [old.map((o) => o.id)]);
  console.log('archived', old.map((o) => o.slug).join(', ') || 'none');
  // the six collage products follow the new range
  await q(`UPDATE products SET sort_order = $1 + sort_order WHERE media_id IN (SELECT id FROM media_assets WHERE original_name LIKE 'ananta-product-%') AND sort_order < $1`, [PRODUCTS.length]);
  await pool.end();
}

const direct = !!process.argv[1] && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href;
const [cmd, arg] = direct ? process.argv.slice(2) : [];
if (cmd === 'preview') await preview(arg);
else if (cmd === 'apply') await apply();
else if (direct) console.log('usage: preview <out.jpg> | apply');
