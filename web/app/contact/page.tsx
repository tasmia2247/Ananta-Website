import { getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import EnquiryForm from '@/components/EnquiryForm';
import { Mail, Phone, Pin } from '@/components/Icons';
import type { PageProps } from '@/lib/types';

export async function generateMetadata() {
  return pageMeta({ title: 'Contact', description: 'Contact Ananta Companies — buyer, supplier, career and general enquiries.', path: '/contact' });
}

const OFFICE: Record<string, string> = { corporate: 'Corporate office', factory: 'Factory', c_and_f: 'C&F office', overseas: 'Overseas office', liaison: 'Liaison office' };

export default async function Contact({ searchParams }: PageProps) {
  const sp = await searchParams;
  const { settings: s, offices } = await getSite();
  const types = ['buyer', 'supplier', ...(s['modules.careers_enabled'] ? ['career'] : []), ...(s['modules.investor_enabled'] ? ['investor'] : []), 'general'];
  const map = typeof s['contact.map_embed'] === 'string' && s['contact.map_embed'].startsWith('https://www.google.com/maps/embed') ? s['contact.map_embed'] : null;
  return (
    <>
      <PageHero page="contact" eyebrow="Contact" title={'Let’s make\nsomething together'} lead={s['contact.hours']} crumbs={[{ label: 'Contact' }]}>
        <div className="row mt" style={{ gap: 28 }}>
          {s['contact.email'] && <a className="link" href={`mailto:${s['contact.email']}`} style={{ color: '#CFE2F0' }}><Mail size={16} /> {s['contact.email']}</a>}
          {s['contact.phone'] && <span className="row" style={{ color: '#CFE2F0' }}><Phone size={16} /> {s['contact.phone']}</span>}
          {s['contact.hotline'] && <a className="row" href={`tel:${s['contact.hotline'].replace(/[^\d+]/g, '')}`} style={{ color: '#CFE2F0' }}>Hotline {s['contact.hotline']}</a>}
        </div>
      </PageHero>
      <section className="sec light" data-tone="light"><div className="wrap split">
        <div className="sticky">
          <span className="eyebrow">Send an enquiry</span>
          <h2 className="h2" style={{ marginTop: 18 }}>How can we help?</h2>
          <p className="muted mt-s">Choose the type of enquiry so it reaches the right team. You will receive an acknowledgement by email.</p>
        </div>
        <EnquiryForm initialType={typeof sp?.type === 'string' ? sp.type : 'buyer'} types={types} />
      </div></section>
      {offices.length > 0 && (
        <section className="sec white" data-tone="light"><div className="wrap">
          <div className="sec-head"><h2 className="h2"><Reveal mask>Our offices</Reveal></h2></div>
          <div className="grid g3">
            {offices.map((o, i) => (
              <Reveal key={o.id} className="card card-b" delay={(i % 3) * 0.06}>
                <div className="eyebrow">{OFFICE[o.office_type] || 'Office'}</div>
                <h3 className="h4" style={{ marginTop: 14 }}>{o.name}</h3>
                <p className="row muted" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', fontSize: 15 }}><Pin size={16} style={{ flexShrink: 0, marginTop: 4 }} /><span>{[o.address_line1, o.address_line2, o.city, o.country].filter(Boolean).join(', ')}</span></p>
                {o.phone && <p className="muted" style={{ fontSize: 15 }}>{o.phone}</p>}
                {o.email && <a className="link" href={`mailto:${o.email}`} style={{ fontSize: 15 }}>{o.email}</a>}
              </Reveal>
            ))}
          </div>
          {map && <Reveal className="mt-l" style={{ height: 460 }}><iframe className="map-frame" src={map} title="Map of the corporate office" loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></Reveal>}
        </div></section>
      )}
    </>
  );
}
