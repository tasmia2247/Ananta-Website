import { notFound } from 'next/navigation';
import { getList, getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import RichContent, { fmtDate } from '@/components/RichContent';
import EnquiryForm from '@/components/EnquiryForm';
import { Download, Mail } from '@/components/Icons';

export async function generateMetadata() {
  return pageMeta({ title: 'Investors', description: 'Investor information from Ananta Companies.', path: '/investors' });
}

// Only reachable once the investor module is switched on in Settings, and only approved content is published.
export default async function Investors() {
  const { settings: s } = await getSite();
  if (!s['modules.investor_enabled']) notFound();
  const { items } = await getList('investor_contents', { limit: 100 });
  const contacts = items.filter((x) => x.content_type === 'contact');
  const rest = items.filter((x) => x.content_type !== 'contact');
  return (
    <>
      <PageHero page="investors" eyebrow="Investors" title="Investor relations" crumbs={[{ label: 'Investors' }]} />
      <section className="sec white" data-tone="light"><div className="wrap split">
        <div>
          {rest.length === 0 && <p className="muted">Investor information will be published here.</p>}
          {rest.map((x) => (
            <Reveal key={x.id} className="card card-b" style={{ marginBottom: 20 }}>
              <div className="news-meta">{x.content_type}{x.publish_date ? <><i />{fmtDate(x.publish_date)}</> : null}</div>
              <h2 className="h4">{x.title}</h2>
              <RichContent html={x.body} />
              {x.document && <a className="link" href={x.document.url}><Download size={15} /> {x.document.title}</a>}
            </Reveal>
          ))}
        </div>
        <div className="sticky">
          {contacts.map((c) => <div key={c.id} className="card card-b" style={{ marginBottom: 20 }}><h3 className="h4">{c.contact_name || c.title}</h3>{c.contact_email && <a className="link" href={`mailto:${c.contact_email}`}><Mail size={15} /> {c.contact_email}</a>}{c.contact_phone && <p className="muted">{c.contact_phone}</p>}</div>)}
          <EnquiryForm initialType="investor" types={['investor']} lockType />
        </div>
      </div></section>
    </>
  );
}
