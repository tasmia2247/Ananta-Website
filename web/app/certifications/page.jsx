import { getList, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import TiltCard from '@/components/TiltCard';
import Img from '@/components/Img';
import { fmtDate } from '@/components/RichContent';
import { Mark } from '@/components/Logo';
import { ArrowUR, Download } from '@/components/Icons';

export async function generateMetadata() {
  return pageMeta({ title: 'Certifications & awards', description: 'Certifications, audits and awards held by Ananta Companies.', path: '/certifications' });
}

export default async function Certifications() {
  const [certs, awards] = await Promise.all([getList('certifications', { limit: 200 }), getList('awards', { limit: 200 })]);
  return (
    <>
      <PageHero page="certifications" eyebrow="Certifications & awards" title={'Standards we are\nheld to'} lead="Current certifications are listed with their scope and validity. Expired certificates are removed automatically." crumbs={[{ label: 'Certifications & awards' }]} />
      <section className="sec light" data-tone="light"><div className="wrap">
        <div className="grid g3">
          {certs.items.map((c, i) => (
            <Reveal key={c.id} delay={(i % 3) * 0.06}>
              <TiltCard className="card card-b" max={6} style={{ minHeight: 240 }}>
                <div className="row between">
                  {c.logo ? <Img media={c.logo} sizes="120px" style={{ maxHeight: 48, width: 'auto' }} /> : <Mark size={44} id={`ct${c.id}`} />}
                  {c.expiry_date && <span className="chip">Valid to {fmtDate(c.expiry_date)}</span>}
                </div>
                <h3 className="h3" style={{ marginTop: 26 }}>{c.name}</h3>
                {c.issuer && <p className="muted" style={{ fontSize: 14 }}>{c.issuer}</p>}
                {(c.description || c.scope) && <p style={{ marginTop: 10, fontSize: 15 }}>{c.scope || c.description}</p>}
                {c.business_unit && <p className="news-meta" style={{ marginTop: 14 }}>{c.business_unit.title}</p>}
                <div className="row" style={{ marginTop: 16 }}>
                  {c.document && <a href={c.document.url} className="link"><Download size={15} /> Certificate</a>}
                  {c.verification_url && <a href={c.verification_url} className="link" target="_blank" rel="noopener noreferrer">Verify <ArrowUR size={15} /></a>}
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </div></section>
      {awards.items.length > 0 && (
        <section className="sec dark" data-tone="dark"><div className="wrap">
          <div className="sec-head"><h2 className="h2"><Reveal mask>Awards</Reveal></h2></div>
          <div className="grid g3">
            {awards.items.map((a, i) => (
              <Reveal key={a.id} className="card" delay={(i % 3) * 0.06}>
                {a.media && <div className="card-media"><Img media={a.media} sizes="33vw" /></div>}
                <div className="card-b">
                  <div className="news-meta" style={{ color: 'rgba(233,238,242,.55)' }}>{a.award_date ? new Date(a.award_date).getFullYear() : ''}{a.organization ? <><i />{a.organization}</> : null}</div>
                  <h3 className="h4">{a.title}</h3>
                  {a.description && <p className="muted" style={{ fontSize: 15 }}>{a.description.split('\n')[0]}</p>}
                </div>
              </Reveal>
            ))}
          </div>
        </div></section>
      )}
    </>
  );
}
