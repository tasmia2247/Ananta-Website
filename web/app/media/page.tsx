import Link from 'next/link';
import { getList, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import Img from '@/components/Img';
import { Arrow } from '@/components/Icons';
import type { Entry } from '@/lib/types';

export async function generateMetadata() {
  return pageMeta({ title: 'Media', description: 'Videos and photography from Ananta Companies.', path: '/media' });
}

function embed(v: Entry): string | null {
  try {
    const u = new URL(v.source_url);
    if (v.provider === 'youtube') {
      const id = u.hostname.includes('youtu.be') ? u.pathname.slice(1) : u.searchParams.get('v') || u.pathname.split('/').pop();
      return /^[\w-]{6,20}$/.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (v.provider === 'vimeo') { const id = u.pathname.split('/').filter(Boolean).pop(); return /^\d+$/.test(id || '') ? `https://player.vimeo.com/video/${id}` : null; }
  } catch { /* ignore */ }
  return null;
}

export default async function Media() {
  const [videos, news] = await Promise.all([getList('videos', { limit: 60 }), getList('news_articles', { limit: 12 })]);
  return (
    <>
      <PageHero page="media" eyebrow="Media" title="Media centre" lead="Films, photography and press material." crumbs={[{ label: 'Media' }]} />
      <section className="sec white" data-tone="light"><div className="wrap">
        <div className="sec-head"><h2 className="h2"><Reveal mask>Videos</Reveal></h2></div>
        {videos.items.length === 0 ? <p className="muted">Videos will appear here once published.</p> : (
          <div className="grid g2">
            {videos.items.map((v) => {
              const src = embed(v);
              return (
                <Reveal key={v.id} className="card">
                  <div className="card-media" style={{ aspectRatio: '16/9' }}>
                    {v.provider === 'upload' && v.media ? <video src={v.media.url} controls preload="none" poster={v.thumbnail?.url} style={{ width: '100%', height: '100%' }} /> :
                      src ? <iframe src={src} title={v.title} loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen style={{ width: '100%', height: '100%', border: 0 }} /> :
                        v.thumbnail ? <Img media={v.thumbnail} sizes="50vw" /> : null}
                  </div>
                  <div className="card-b"><h3 className="h4">{v.title}</h3>{v.caption && <p className="muted">{v.caption}</p>}</div>
                </Reveal>
              );
            })}
          </div>
        )}
      </div></section>
      <section className="sec light" data-tone="light"><div className="wrap">
        <div className="sec-head"><h2 className="h2"><Reveal mask>Photo stories</Reveal></h2><Link href="/news" className="link">Newsroom <Arrow size={16} /></Link></div>
        <div className="gallery">
          {news.items.filter((n) => n.cover).slice(0, 10).map((n) => (
            <figure key={n.id}><Link href={`/news/${n.slug}`} data-cursor="Open"><Img media={n.cover} sizes="(max-width: 760px) 100vw, 50vw" alt={n.title} /></Link></figure>
          ))}
        </div>
      </div></section>
    </>
  );
}
