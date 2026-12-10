import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getItem, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import ParallaxImage from '@/components/ParallaxImage';
import RichContent, { stripHtml, fmtDate } from '@/components/RichContent';
import Reveal from '@/components/Reveal';
import Img from '@/components/Img';
import PreviewBar from '@/components/PreviewBar';
import { Arrow, Download } from '@/components/Icons';
import type { PageProps } from '@/lib/types';
import type { Media, RefItem } from '@/lib/types';

export async function generateMetadata({ params, searchParams }: PageProps<{ slug: string }>) {
  const { slug } = await params; const sp = await searchParams;
  const d = await getItem('news_articles', slug, sp?.preview);
  if (!d) return {};
  const a = d.item;
  const m = await pageMeta({ title: a.seo_title || a.title, description: a.meta_description || a.summary || stripHtml(a.body).slice(0, 160), path: `/news/${slug}`, canonical: a.canonical_url, image: a.og_image?.url || a.cover?.url, noindex: !!sp?.preview });
  return { ...m, openGraph: { ...m.openGraph, type: 'article' } };
}

export default async function Article({ params, searchParams }: PageProps<{ slug: string }>) {
  const { slug } = await params; const sp = await searchParams;
  const d = await getItem('news_articles', slug, sp?.preview);
  if (!d) notFound();
  const { item: a, related } = d;
  const ld = { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.title, image: a.cover?.url ? [a.cover.url] : undefined, author: a.author ? { '@type': 'Person', name: a.author } : undefined };
  return (
    <>
      <PageHero page="news" eyebrow={[a.category?.title, a.event_date ? fmtDate(a.event_date, { day: 'numeric', month: 'long', year: 'numeric' }) : null].filter(Boolean).join(' · ') || 'News'} title={a.title} crumbs={[{ label: 'News', href: '/news' }, { label: a.category?.title || 'Article' }]} />
      <ParallaxImage media={a.cover} />
      <section className="sec white" data-tone="light">
        <div className="wrap split">
          <aside className="sticky">
            {a.author && <p className="muted" style={{ fontSize: 14 }}>By {a.author}</p>}
            {a.business_unit_items?.length > 0 && <div className="row">{a.business_unit_items.map((u: RefItem) => <Link key={u.id} href={`/business-units#${u.slug}`} className="chip">{u.title}</Link>)}</div>}
            {a.attachment_items?.length > 0 && <ul className="list-rows mt">{a.attachment_items.map((f: RefItem) => <li key={f.id}><a className="link" href={`/api/public/download/${f.id}`}><Download size={15} /> {f.title}</a></li>)}</ul>}
            <Link href="/news" className="link mt" style={{ display: 'inline-flex' }}>All news <Arrow size={15} /></Link>
          </aside>
          <article>
            {a.summary && <p className="lead" style={{ marginTop: 0 }}>{a.summary}</p>}
            <RichContent html={a.body} />
          </article>
        </div>
      </section>
      {a.gallery?.length > 0 && <section className="sec tight white" data-tone="light"><div className="wrap gallery">{a.gallery.map((m: Media) => <figure key={m.id}><Img media={m} sizes="(max-width: 760px) 100vw, 50vw" /></figure>)}</div></section>}
      {(related.more?.length ?? 0) > 0 && (
        <section className="sec light" data-tone="light"><div className="wrap">
          <h2 className="h3" style={{ marginBottom: 28 }}>More stories</h2>
          <div className="grid g3">{related.more!.map((x, i) => (
            <Reveal key={x.id} delay={i * 0.06}>
              <Link href={`/news/${x.slug}`} className="card news-card" data-cursor="Read" style={{ display: 'block' }}>
                <div className="card-media">{x.cover && <Img media={x.cover} sizes="33vw" />}</div>
                <div className="card-b"><div className="news-meta">{x.category?.title}</div><h3 className="h4">{x.title}</h3></div>
              </Link>
            </Reveal>
          ))}</div>
        </div></section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <PreviewBar on={a.preview} />
    </>
  );
}
