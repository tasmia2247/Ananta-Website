import Link from 'next/link';
import { getList, getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import RichContent, { fmtDate } from '@/components/RichContent';
import Img from '@/components/Img';
import Marquee from '@/components/Marquee';
import { Mark } from '@/components/Logo';
import { Arrow, PILLAR_ICON, Spark } from '@/components/Icons';

export async function generateMetadata() {
  return pageMeta({ title: 'Sustainability', description: 'LEED-certified buildings, ACCORD-recognised safety, women-empowerment programmes and decades of community work.', path: '/sustainability' });
}

const PILLARS = [['environment', 'Environment'], ['safety', 'Safety'], ['social', 'Social'], ['welfare', 'Welfare'], ['community', 'Community']];

export default async function Sustainability() {
  const [init, pages, certs, { settings: s }] = await Promise.all([getList('initiatives', { limit: 200 }), getList('pages', { page_type: 'sustainability' }), getList('certifications'), getSite()]);
  return (
    <>
      <PageHero page="sustainability" eyebrow="Sustainability" title={s['home.sustain_title'] || 'Responsibility is part of the fabric.'} lead={s['home.sustain_body']} crumbs={[{ label: 'Sustainability' }]} />
      {pages.items.length > 0 && (
        <section className="sec tight light" data-tone="light"><div className="wrap">
          <div className="grid g4">
            {pages.items.map((p, i) => (
              <Reveal key={p.id} delay={i * 0.06}>
                <Link href={`/${p.slug}`} className="card card-b" style={{ display: 'block', minHeight: 200 }} data-cursor="Read">
                  <div className="eyebrow">Policy</div>
                  <h3 className="h3" style={{ marginTop: 18 }}>{p.title}</h3>
                  <div className="card-foot"><span className="muted" style={{ fontSize: 14 }}>Read more</span><span className="card-arrow"><Arrow size={16} /></span></div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div></section>
      )}
      {PILLARS.map(([key, label], pi) => {
        const list = init.items.filter((x) => x.pillar === key);
        if (!list.length) return null;
        const I = PILLAR_ICON[key] || Spark;
        return (
          <section key={key} id={key} className={`sec ${pi % 2 ? 'white' : 'dark'}`} data-tone={pi % 2 ? 'light' : 'dark'}>
            <div className="wrap">
              <div className="sec-head">
                <div><Reveal><span className="eyebrow"><I size={14} /> {label}</span></Reveal><h2 className="h2" style={{ marginTop: 18 }}><Reveal mask>{label}</Reveal></h2></div>
                <p className="muted">{list.length} initiative{list.length > 1 ? 's' : ''}</p>
              </div>
              <div className="grid g3">
                {list.map((it, i) => (
                  <Reveal key={it.id} className="card" delay={(i % 3) * 0.06}>
                    {it.media && <div className="card-media"><Img media={it.media} sizes="33vw" /></div>}
                    <div className="card-b">
                      <div className="news-meta">{it.metric}{it.event_date ? <><i />{fmtDate(it.event_date)}</> : null}</div>
                      <h3 className="h4">{it.title}</h3>
                      {it.summary && <p className="muted">{it.summary}</p>}
                      {it.body && <details style={{ marginTop: 14 }}><summary className="link" style={{ cursor: 'pointer', listStyle: 'none' }}>Read more</summary><div style={{ marginTop: 14 }}><RichContent html={it.body} /></div></details>}
                      {it.evidence && <a href={it.evidence.url} className="link mt-s" style={{ display: 'inline-flex' }}>Evidence (PDF)</a>}
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        );
      })}
      {certs.items.length > 0 && (
        <section className="sec tight dark" data-tone="dark">
          <div className="wrap row between" style={{ marginBottom: 32 }}><h2 className="h3">Certified & recognised</h2><Link href="/certifications" className="link" style={{ color: '#CFE2F0' }}>All certifications <Arrow size={16} /></Link></div>
          <Marquee speed={45} gap={20}>{certs.items.map((c) => <span key={c.id} className="cert"><Mark size={26} id={`s${c.id}`} />{c.name}</span>)}</Marquee>
        </section>
      )}
    </>
  );
}
