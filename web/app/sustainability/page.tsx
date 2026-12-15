import Link from 'next/link';
import { getList, getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import RichContent, { fmtDate } from '@/components/RichContent';
import Img from '@/components/Img';
import SideFeature from '@/components/SideFeature';
import { Arrow, PILLAR_ICON, Spark } from '@/components/Icons';

/** Page name. Awards and certifications live on /certifications, not here. */
const PAGE_NAME = 'Sustainability';

export async function generateMetadata() {
  return pageMeta({ title: PAGE_NAME, description: 'LEED-certified buildings, ACCORD-recognised safety, women-empowerment programmes, decades of community work.', path: '/sustainability' });
}

const PILLARS = [['environment', 'Environment'], ['safety', 'Safety'], ['social', 'Social'], ['welfare', 'Welfare'], ['community', 'Community']];

export default async function Sustainability() {
  const [init, pages, { settings: s }] = await Promise.all([getList('initiatives', { limit: 200 }), getList('pages', { page_type: 'sustainability' }), getSite()]);
  return (
    <>
      <PageHero page="sustainability" eyebrow={PAGE_NAME} title={s['home.sustain_title'] || 'Responsibility is part of the fabric.'} lead={s['home.sustain_body']} crumbs={[{ label: PAGE_NAME }]} />
      {pages.items.length > 0 && (
        <section className="sec tight light" data-tone="light"><div className="wrap">
          <div className="grid g4 slide-x">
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
        // the first initiative with a photo leads the pillar, photo and text side by side
        const lead = list.find((x) => x.media);
        const rest = list.filter((x) => x !== lead);
        return (
          <section key={key} id={key} className={`sec ${pi % 2 ? 'white' : 'dark'}`} data-tone={pi % 2 ? 'light' : 'dark'}>
            <div className="wrap">
              <div className="sec-head">
                <div><Reveal from="left"><span className="eyebrow"><I size={14} /> {label}</span></Reveal><h2 className="h2" style={{ marginTop: 18 }}><Reveal mask>{label}</Reveal></h2></div>
                <Reveal from="right" delay={0.1}><p className="muted">{list.length} initiative{list.length > 1 ? 's' : ''}</p></Reveal>
              </div>
              {lead && (
                <SideFeature media={lead.media} flip={pi % 2 === 1} className="sus-feat"
                  badge={lead.metric ? <><b>{lead.metric}</b><small>{label}</small></> : null}>
                  <div className="news-meta">{label}{lead.event_date ? <><i />{fmtDate(lead.event_date)}</> : null}</div>
                  <h3 className="h3">{lead.title}</h3>
                  {lead.summary && <p className="lead">{lead.summary}</p>}
                  {lead.body && <details><summary className="link" style={{ cursor: 'pointer', listStyle: 'none' }}>Read more</summary><div style={{ marginTop: 14 }}><RichContent html={lead.body} /></div></details>}
                  {lead.evidence && <a href={lead.evidence.url} className="link mt-s" style={{ display: 'inline-flex' }}>Evidence (PDF)</a>}
                </SideFeature>
              )}
              {rest.length > 0 && <div className="grid g3 slide-x">
                {rest.map((it, i) => (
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
              </div>}
            </div>
          </section>
        );
      })}
    </>
  );
}
