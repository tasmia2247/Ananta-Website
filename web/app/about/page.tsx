import Link from 'next/link';
import { getItem, getList, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import { stripHtml } from '@/components/RichContent';
import Story from '@/components/about/Story';
import ScrollWords from '@/components/ScrollWords';
import { toChapters } from '@/lib/chapters';
import Blocks from '@/components/Blocks';
import Reveal from '@/components/Reveal';
import Timeline from '@/components/home/Timeline';
import TiltCard from '@/components/TiltCard';
import Img from '@/components/Img';
import Marquee from '@/components/Marquee';
import PreviewBar from '@/components/PreviewBar';
import { Arrow } from '@/components/Icons';
import type { PageProps } from '@/lib/types';
import type { Entry } from '@/lib/types';

export async function generateMetadata({ searchParams }: PageProps) {
  const sp = await searchParams;
  const d = await getItem('pages', 'about', sp?.preview);
  const p: Partial<Entry> = d?.item || {};
  return pageMeta({ title: p.seo_title || 'About us', description: p.meta_description || p.summary || stripHtml(p.body).slice(0, 160), path: '/about', image: p.hero_media?.url });
}

export default async function About({ searchParams }: PageProps) {
  const sp = await searchParams;
  const [d, milestones, people, awards] = await Promise.all([
    getItem('pages', 'about', sp?.preview), getList('milestones', { limit: 100 }), getList('people', { limit: 100 }), getList('awards', { limit: 30 }),
  ]);
  const p: Partial<Entry> = d?.item || { title: 'About Ananta' };
  const board = people.items.filter((x) => x.team === 'board');
  const mgmt = people.items.filter((x) => x.team !== 'board');
  const ms = [...milestones.items].sort((a, b) => a.year - b.year);
  return (
    <>
      <PageHero page="about" eyebrow={p.eyebrow || 'About us'} title={p.title || 'Infinite by name'} lead={p.summary} crumbs={[{ label: 'About' }]} />
      <Story chapters={toChapters(p.body)} />
      <section className="about-quote" data-tone="dark">
        <div className="wrap">
          <span className="aq-mark" aria-hidden="true">∞</span>
          <ScrollWords className="aq-text" text="Ananta means infinite. From one small workshop on Elephant Road to 15,000 people in Ashulia, we have kept growing as a family, and we still welcome every buyer to see the work first-hand." />
          <Reveal delay={0.1}><Link href="/contact" className="btn light">Plan a factory visit<span className="arr"><Arrow size={16} /></span></Link></Reveal>
        </div>
      </section>
      <Blocks blocks={p.sections} />
      {ms.length > 0 && (
        <Timeline items={ms}>
          <div className="sec-head" style={{ marginBottom: 0 }}><div><span className="eyebrow">Milestones</span><h2 className="h2" style={{ marginTop: 18 }}>Our journey</h2></div></div>
        </Timeline>
      )}
      {people.items.length > 0 && (
        <section id="leadership" className="sec light" data-tone="light">
          <div className="wrap">
            <div className="sec-head"><div><Reveal><span className="eyebrow">Leadership</span></Reveal><h2 className="h2" style={{ marginTop: 18 }}><Reveal mask>The people behind Ananta</Reveal></h2></div></div>
            {([['Board of directors', board], ['Management', mgmt]] as [string, Entry[]][]).map(([label, list]) => list.length > 0 && (
              <div key={label} style={{ marginBottom: 56 }}>
                <h3 className="h4" style={{ marginBottom: 24 }}>{label}</h3>
                <div className="grid g4 slide-x">
                  {list.map((x, i) => (
                    <Reveal key={x.id} delay={i * 0.06}>
                      <TiltCard className="card person" max={6}>
                        <div className="card-media">{x.photo && <Img media={x.photo} sizes="(max-width: 640px) 100vw, 25vw" alt={x.name} />}</div>
                        <div className="card-b"><h4 className="h4">{x.name}</h4><p className="muted">{x.designation}</p></div>
                      </TiltCard>
                    </Reveal>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {awards.items.length > 0 && (
        <section className="sec dark" data-tone="dark">
          <div className="wrap sec-head">
            <div><Reveal><span className="eyebrow">Recognition</span></Reveal><h2 className="h2" style={{ marginTop: 18 }}><Reveal mask>Awards & honours</Reveal></h2></div>
            <Link href="/certifications" className="link" style={{ color: '#CFE2F0' }}>Certifications & awards <Arrow size={16} /></Link>
          </div>
          <Marquee speed={60} gap={24}>
            {awards.items.map((a) => (
              <div key={a.id} className="card" style={{ width: 340, flexShrink: 0 }}>
                <div className="card-media" style={{ aspectRatio: '4/3' }}>{a.media && <Img media={a.media} sizes="340px" />}</div>
                <div className="card-b"><div className="news-meta" style={{ color: 'rgba(233,238,242,.55)' }}>{a.award_date ? new Date(a.award_date).getFullYear() : ''}</div><h3 className="h4" style={{ fontSize: 18 }}>{a.title}</h3></div>
              </div>
            ))}
          </Marquee>
        </section>
      )}
      <PreviewBar on={p.preview} />
    </>
  );
}
