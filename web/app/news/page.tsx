import Link from 'next/link';
import { getList, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import Img from '@/components/Img';
import { fmtDate } from '@/components/RichContent';
import type { PageProps } from '@/lib/types';

const PER = 12;
export async function generateMetadata({ searchParams }: PageProps) {
  const sp = await searchParams;
  return pageMeta({ title: 'News', description: 'News, events and announcements from Ananta Companies.', path: '/news', noindex: Number(sp?.page) > 1 });
}

export default async function News({ searchParams }: PageProps) {
  const sp = await searchParams;
  const cats = await getList('news_categories');
  const active = cats.items.find((c) => c.slug === sp?.category);
  const page = Math.max(Number(sp?.page) || 1, 1);
  const list = await getList('news_articles', { category_id: active?.id, limit: PER, page });
  const pages = Math.ceil((list.total || 0) / PER);
  const href = (p: number, c: string | undefined = active?.slug) => `/news?${new URLSearchParams({ ...(c ? { category: c } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;
  return (
    <>
      <PageHero page="news" eyebrow="Newsroom" title={active ? active.name : 'News & stories'} lead={active?.description || 'Milestones, recognition, community work and life at Ananta.'} crumbs={[{ label: 'News', href: active ? '/news' : undefined }, ...(active ? [{ label: active.name }] : [])]} />
      <section className="sec white" data-tone="light"><div className="wrap">
        <nav className="tabs" aria-label="News categories">
          <Link href="/news" className={!active ? 'on' : ''} scroll={false}>All</Link>
          {cats.items.map((c) => <Link key={c.id} href={href(1, c.slug)} className={active?.id === c.id ? 'on' : ''} scroll={false}>{c.name}</Link>)}
        </nav>
        {list.items.length === 0 ? <p className="empty">No articles yet.</p> : (
          <div className="grid g3">
            {list.items.map((a, i) => (
              <Reveal key={a.id} delay={(i % 3) * 0.06}>
                <Link href={`/news/${a.slug}`} className="card news-card" data-cursor="Read" style={{ display: 'block', height: '100%' }}>
                  <div className="card-media">{a.cover && <Img media={a.cover} sizes="(max-width: 640px) 100vw, 33vw" />}</div>
                  <div className="card-b">
                    <div className="news-meta">{a.category?.title}{a.event_date ? <><i />{fmtDate(a.event_date)}</> : null}</div>
                    <h2 className="h4">{a.title}</h2>
                    {a.summary && <p className="muted" style={{ fontSize: 15, marginTop: 8, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.summary}</p>}
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
        {pages > 1 && (
          <nav className="pager" aria-label="Pages">
            {Array.from({ length: pages }, (_, k) => k + 1).map((p) => <Link key={p} href={href(p)} className={p === page ? 'on' : ''} aria-current={p === page ? 'page' : undefined}>{p}</Link>)}
          </nav>
        )}
      </div></section>
    </>
  );
}
