import { notFound } from 'next/navigation';
import { getItem, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import ParallaxImage from '@/components/ParallaxImage';
import RichContent, { stripHtml } from '@/components/RichContent';
import Blocks from '@/components/Blocks';
import PreviewBar from '@/components/PreviewBar';
import type { PageProps } from '@/lib/types';

const RESERVED = new Set(['about', 'careers-intro']);

export async function generateMetadata({ params, searchParams }: PageProps<{ slug: string }>) {
  const { slug } = await params;
  const sp = await searchParams;
  const data = await getItem('pages', slug, sp?.preview);
  if (!data) return {};
  const p = data.item;
  return pageMeta({ title: p.seo_title || p.title, description: p.meta_description || p.summary || stripHtml(p.body).slice(0, 160), path: `/${slug}`, canonical: p.canonical_url, image: p.og_image?.url || p.hero_media?.url, noindex: !!sp?.preview });
}

export default async function CmsPage({ params, searchParams }: PageProps<{ slug: string }>) {
  const { slug } = await params;
  const sp = await searchParams;
  if (RESERVED.has(slug)) notFound();
  const data = await getItem('pages', slug, sp?.preview);
  if (!data) notFound();
  const p = data.item;
  const legal = p.page_type === 'legal';
  return (
    <>
      <PageHero page="pages" eyebrow={p.eyebrow || (legal ? 'Legal' : p.page_type === 'sustainability' ? 'Sustainability' : null)} title={p.title} lead={p.summary}
        crumbs={[...(p.page_type === 'sustainability' ? [{ label: 'Responsibility & Achievements', href: '/sustainability' }] : []), { label: p.title }]} />
      <ParallaxImage media={p.hero_media} />
      {p.body && (
        <section className="sec white" data-tone="light">
          <div className="wrap" style={legal ? { maxWidth: 900 } : undefined}>
            {legal && p.updated_at && <p className="muted" style={{ fontSize: 14 }}>Last updated {new Date(p.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
            <RichContent html={p.body} />
          </div>
        </section>
      )}
      <Blocks blocks={p.sections} />
      <PreviewBar on={p.preview} />
    </>
  );
}
