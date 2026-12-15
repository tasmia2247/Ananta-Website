import { getList, getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import Process from '@/components/home/Process';
import Img from '@/components/Img';
import type { Entry } from '@/lib/types';

export async function generateMetadata() {
  return pageMeta({ title: 'Capabilities', description: 'Sample development, CAD/CAM, sourcing, cutting, sewing, embroidery, washing, finishing, testing and logistics.', path: '/capabilities' });
}

const CAT_LABEL: Record<string, string> = { cutting: 'Cutting', sewing: 'Sewing', washing: 'Washing', finishing: 'Finishing', cad_cam: 'CAD / CAM', laboratory: 'Laboratory', leather: 'Leather', other: 'Other' };

export default async function Capabilities() {
  const [services, cats, facilities, equipment, { settings: s }] = await Promise.all([
    getList('services', { limit: 200 }), getList('service_categories'), getList('facilities', { limit: 200 }), getList('equipment', { limit: 200 }), getSite(),
  ]);
  const desc = Object.fromEntries(cats.items.map((c) => [c.id, c.description]));
  const groups = new Map();
  for (const sv of [...services.items].sort((a, b) => (a.process_stage || 99) - (b.process_stage || 99))) {
    const k = sv.category?.id || 0;
    if (!groups.has(k)) groups.set(k, { key: k, title: sv.category?.title || 'Services', description: desc[k], items: [] });
    groups.get(k).items.push(sv);
  }
  const eqGroups = equipment.items.reduce<Record<string, Entry[]>>((m, e) => ((m[e.category] = m[e.category] || []).push(e), m), {});
  return (
    <>
      <PageHero page="capabilities" eyebrow="Capabilities" title={s['home.process_title'] || 'From sample to shipment, under one roof.'} lead="Every stage of garment making — development, sourcing, production, finishing and quality assurance — handled in-house." crumbs={[{ label: 'Capabilities' }]} />
      <section className="sec dark-2" data-tone="dark"><div className="wrap"><Process steps={[...groups.values()]} /></div></section>
      <section className="sec white" data-tone="light">
        <div className="wrap">
          <div className="sec-head"><h2 className="h2"><Reveal mask>Every service, in detail</Reveal></h2></div>
          <div className="grid g3 slide-x">
            {services.items.map((sv, i) => (
              <Reveal key={sv.id} className="card" delay={(i % 3) * 0.06}>
                {sv.media && <div className="card-media"><Img media={sv.media} sizes="33vw" /></div>}
                <div className="card-b">
                  <div className="news-meta">{String(sv.process_stage || i + 1).padStart(2, '0')}<i />{sv.category?.title}</div>
                  <h3 className="h4">{sv.name}</h3>
                  <p className="muted">{sv.summary}</p>
                  {sv.technical_details && <p style={{ fontSize: 14, marginTop: 10 }}>{sv.technical_details}</p>}
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      {equipment.items.length > 0 && (
        <section className="sec dark" data-tone="dark"><div className="wrap">
          <div className="sec-head"><h2 className="h2"><Reveal mask>Machinery</Reveal></h2><p className="muted">Quantities as recorded by each business unit.</p></div>
          <div className="grid g3 slide-x">
            {Object.entries(eqGroups).map(([cat, list]) => (
              <Reveal key={cat}>
                <h3 className="h4" style={{ marginBottom: 10, color: '#CFE2F0' }}>{CAT_LABEL[cat] || cat}</h3>
                <ul className="list-rows">{list.map((e) => <li key={e.id}><span>{e.name}{e.brand_model ? <span className="muted"> · {e.brand_model}</span> : null}</span><span className="num" style={{ fontSize: 20 }}>{e.quantity ?? ''}</span></li>)}</ul>
              </Reveal>
            ))}
          </div>
        </div></section>
      )}
      {facilities.items.length > 0 && (
        <section className="sec light" data-tone="light"><div className="wrap">
          <div className="sec-head"><h2 className="h2"><Reveal mask>Facilities</Reveal></h2></div>
          <div className="grid g4 slide-x">
            {facilities.items.map((f, i) => (
              <Reveal key={f.id} className="card card-b" delay={(i % 4) * 0.05}>
                <div className="news-meta">{f.category}</div>
                <h3 className="h4">{f.name}</h3>
                {f.quantity && <p className="num" style={{ fontSize: 26, color: 'var(--steel)' }}>{f.quantity}</p>}
                {f.description && <p className="muted" style={{ fontSize: 14 }}>{f.description}</p>}
              </Reveal>
            ))}
          </div>
        </div></section>
      )}
    </>
  );
}
