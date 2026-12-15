import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getItem, getList, pageMeta } from '@/lib/api';
import ProductViewer from '@/components/ProductViewer';
import Swatches from '@/components/Swatches';
import { backdrop } from '@/lib/palette';
import RichContent, { stripHtml } from '@/components/RichContent';
import Reveal from '@/components/Reveal';
import Img from '@/components/Img';
import PreviewBar from '@/components/PreviewBar';
import { Arrow, Download } from '@/components/Icons';
import type { PageProps } from '@/lib/types';
import type { Product as ProductT } from '@/lib/types';

interface Spec { label?: string; value?: string }

export async function generateMetadata({ params, searchParams }: PageProps<{ slug: string }>) {
  const { slug } = await params; const sp = await searchParams;
  const d = await getItem('products', slug, sp?.preview);
  if (!d) return {};
  return pageMeta({ title: d.item.name, description: stripHtml(d.item.description).slice(0, 160) || `${d.item.name}: ${(d.item.product_type || 'apparel').toLowerCase()} made by Ananta Companies in Bangladesh.`, path: `/products/${slug}`, image: d.item.media?.url, noindex: !!sp?.preview });
}

export default async function Product({ params, searchParams }: PageProps<{ slug: string }>) {
  const { slug } = await params; const sp = await searchParams;
  const d = await getItem<ProductT>('products', slug, sp?.preview);
  if (!d) notFound();
  const { item: p, related } = d;
  const cat = p.category_items?.[0];
  const specs = (p.specifications || []).filter((r: Spec) => r.label && r.value);
  const cats = await getList('product_categories');
  const catFull = cats.items.find((c) => c.id === cat?.id);
  const fallback = catFull?.description;
  return (
    <>
      <section className="pd" data-tone="light" style={{ '--tint': backdrop(p.media?.palette, 0.55) || 'var(--powder)' }}>
        <div className="wrap pd-grid">
          <Reveal from="left" className="pd-view"><ProductViewer media={p.media} back={p.gallery?.[0]} name={p.name} /></Reveal>
          <div className="pd-info">
            <nav className="crumbs pd-crumbs" aria-label="Breadcrumb">
              <Link href="/products">Products</Link>
              {cat && <><span aria-hidden="true">/</span><Link href={`/products?category=${cat.slug}`}>{cat.title}</Link></>}
            </nav>
            {(p.product_type || cat) && <Reveal><span className="eyebrow">{p.product_type || p.category_items!.map((c) => c.title).join(' · ')}</span></Reveal>}
            <h1 className="pd-title"><Reveal mask delay={0.05}>{p.name}</Reveal></h1>
            <Reveal from="right" delay={0.15}>
              {p.description ? <RichContent html={p.description} /> : fallback && <p className="pd-lead">{fallback}</p>}
            </Reveal>
            {(p.product_type || p.materials || specs.length > 0 || (p.business_unit_items?.length ?? 0) > 0) && (
              <Reveal from="right" delay={0.22}>
                <dl className="pd-spec">
                  {p.product_type && <div><dt>Type</dt><dd>{p.product_type}</dd></div>}
                  {p.materials && <div><dt>Materials</dt><dd>{p.materials}</dd></div>}
                  {specs.map((r: Spec, i: number) => <div key={i}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
                  {(p.business_unit_items?.length ?? 0) > 0 && <div><dt>Made by</dt><dd>{p.business_unit_items!.map((u, i) => <span key={u.id}>{i ? ', ' : ''}<Link className="link" href={`/business-units#${u.slug}`}>{u.title}</Link></span>)}</dd></div>}
                </dl>
              </Reveal>
            )}
            {(p.media?.palette?.length ?? 0) > 0 && (
              <Reveal from="right" delay={0.25}>
                <div className="pd-colours"><span className="pd-k">Colour story</span><Swatches palette={p.media!.palette} variant="cards" n={4} /></div>
              </Reveal>
            )}
            <Reveal from="right" delay={0.28}>
              <div className="row pd-act">
                <Link href={`/contact?type=buyer&product=${encodeURIComponent(p.name)}`} className="btn">Enquire about this product<span className="arr"><Arrow size={16} /></span></Link>
                {p.document && <a href={p.document.url} className="link"><Download size={16} /> Spec sheet</a>}
              </div>
            </Reveal>
          </div>
        </div>
      </section>
      {(related.more?.length ?? 0) > 0 && (
        <section className="sec light pd-rel" data-tone="light"><div className="wrap">
          <h2 className="h3" style={{ marginBottom: 28 }}>More like this</h2>
          <div className="grid g4 slide-x">{related.more!.map((x, i) => (
            <Reveal key={x.id} delay={i * 0.06}>
              <Link href={`/products/${x.slug}`} className="pcard" data-cursor="View" style={{ display: 'block', '--tint': backdrop(x.media?.palette) || 'var(--paper)' }}>
                <div className="pcard-media">{x.media && <Img media={x.media} sizes="25vw" />}</div>
                <div className="pcard-b"><h3>{x.name}</h3><Swatches palette={x.media?.palette} /></div>
              </Link>
            </Reveal>
          ))}</div>
        </div></section>
      )}
      <PreviewBar on={p.preview} />
    </>
  );
}
