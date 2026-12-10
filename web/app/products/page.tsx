import Link from 'next/link';
import { getList, getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import TiltCard from '@/components/TiltCard';
import Img from '@/components/Img';
import Swatches from '@/components/Swatches';
import Rail from '@/components/Rail';
import { backdrop } from '@/lib/palette';
import type { PageProps } from '@/lib/types';
import type { RefItem } from '@/lib/types';

export async function generateMetadata({ searchParams }: PageProps) {
  const sp = await searchParams;
  return pageMeta({ title: 'Products', description: 'Denim and woven pants, shirts, jackets, shorts and overalls made in Bangladesh.', path: sp?.category ? `/products?category=${sp.category}` : '/products' });
}

export default async function Products({ searchParams }: PageProps) {
  const sp = await searchParams;
  const [cats, { settings: s }] = await Promise.all([getList('product_categories'), getSite()]);
  // Categories were cut to four in Dec 2026; old ?category= links land on the nearest new one.
  const LEGACY: Record<string, string> = { 'denim-pants': 'denim', bootcut: 'denim', overalls: 'denim', trousers: 'woven', 'formal-trousers': 'woven', shirts: 'woven', 'unlined-jackets': 'woven', shorts: 'woven', schoolwear: 'woven', 'sweaters-and-knitwear': 'woven' };
  const want = (sp?.category && LEGACY[sp.category]) || sp?.category;
  const active = cats.items.find((c) => c.slug === want);
  const prods = await getList('products', { category_ids: active?.id, limit: 200 });
  // The rail: pieces in this view, no photo hung twice.
  // On "All", take one piece from each category in turn so the rail is mixed.
  const seen = new Set();
  const pool = prods.items.filter((p) => p.media?.url && !seen.has(p.media.id) && seen.add(p.media.id));
  const groups = new Map();
  for (const p of pool) { const k = active ? 0 : (p.category_ids?.[0] ?? 0); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const mixed = [];
  while (mixed.length < 16 && [...groups.values()].some((g) => g.length)) for (const g of groups.values()) if (g.length && mixed.length < 16) mixed.push(g.shift());
  const rail = mixed
    .map((p) => ({ id: p.id, slug: p.slug, name: p.name, media: p.media, category: p.product_type || p.category_items?.map((c: RefItem) => c.title).join(' · ') }));
  return (
    <>
      <PageHero page="products" photo={active?.media?.url ? active.media : undefined} eyebrow="Products" title={active ? active.name : (s['home.products_title'] || 'What we make')} lead={active?.description || 'Cut-to-pack denim and woven apparel, developed with buyers and produced in our own factories.'} crumbs={[{ label: 'Products', href: active ? '/products' : undefined }, ...(active ? [{ label: active.name }] : [])]} />
      {rail.length > 2 && <Rail items={rail} label={active ? active.name : 'Denim & woven apparel'} />}
      <section className="sec light" data-tone="light">
        <div className="wrap">
          <nav className="tabs" aria-label="Product categories">
            <Link href="/products" className={!active ? 'on' : ''} scroll={false}>All</Link>
            {cats.items.map((c) => <Link key={c.id} href={`/products?category=${c.slug}`} className={active?.id === c.id ? 'on' : ''} scroll={false}>{c.name}</Link>)}
          </nav>
          {prods.items.length === 0 ? <p className="empty">No products in this category yet.</p> : (
            <div className="grid g4 pgrid">
              {prods.items.map((p, i) => (
                <Reveal key={p.id} delay={(i % 4) * 0.06}>
                  <TiltCard as={Link} href={`/products/${p.slug}`} className="pcard" data-cursor="View" max={6} style={{ '--tint': backdrop(p.media?.palette) || 'var(--paper)' }}>
                    <div className="pcard-media">{p.media && <Img media={p.media} sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 25vw" />}</div>
                    <div className="pcard-b">
                      <small>{p.product_type || p.category_items?.map((c: RefItem) => c.title).join(' · ')}</small>
                      <h3>{p.name}</h3>
                      <Swatches palette={p.media?.palette} />
                    </div>
                  </TiltCard>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
