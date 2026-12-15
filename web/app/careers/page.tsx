import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getItem, getList, getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import RichContent, { fmtDate } from '@/components/RichContent';
import EnquiryForm from '@/components/EnquiryForm';
import { Arrow } from '@/components/Icons';

export async function generateMetadata() {
  return pageMeta({ title: 'Careers', description: 'Grow with Ananta Companies — open positions and general applications.', path: '/careers' });
}

const JOB: Record<string, string> = { full_time: 'Full time', part_time: 'Part time', contract: 'Contract', internship: 'Internship' };

export default async function Careers() {
  const { settings: s } = await getSite();
  if (!s['modules.careers_enabled']) notFound();
  const [intro, jobs] = await Promise.all([getItem('pages', 'careers-intro'), getList('vacancies', { limit: 100 })]);
  const p = intro?.item;
  return (
    <>
      <PageHero page="careers" eyebrow="Careers" title={p?.title || 'Grow with us'} lead={p?.summary || 'Join thousands of people building world-class apparel in Bangladesh.'} crumbs={[{ label: 'Careers' }]} />
      {p?.body && <section className="sec white" data-tone="light"><div className="wrap split"><div><h2 className="h3">Life at Ananta</h2></div><Reveal from="right"><RichContent html={p.body} /></Reveal></div></section>}
      <section className="sec light" data-tone="light"><div className="wrap">
        <div className="sec-head"><h2 className="h2"><Reveal mask>Open positions</Reveal></h2><p className="muted">{jobs.items.length ? `${jobs.items.length} open role${jobs.items.length > 1 ? 's' : ''}` : 'No open roles right now'}</p></div>
        {jobs.items.length === 0 ? <p className="muted">There are no advertised vacancies at the moment. You are welcome to send a general application below.</p> : (
          <ul className="plist">
            {jobs.items.map((j, i) => (
              <li key={j.id}>
                <Link href={`/careers/${j.slug}`} data-cursor="Apply">
                  <span className="i">{String(i + 1).padStart(2, '0')}</span>
                  <span><span className="t" style={{ fontSize: 'clamp(26px,3.4vw,48px)' }}>{j.title}</span><span className="muted" style={{ display: 'block', fontSize: 14, marginTop: 6 }}>{[j.department, j.location, j.business_unit?.title].filter(Boolean).join(' · ')}</span></span>
                  <span className="m">{JOB[j.job_type] || ''}{j.deadline ? ` · until ${fmtDate(j.deadline)}` : ''}</span>
                  <span className="card-arrow"><Arrow size={16} /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div></section>
      <section id="apply" className="sec white" data-tone="light"><div className="wrap split">
        <div className="sticky"><span className="eyebrow">General application</span><h2 className="h2" style={{ marginTop: 18 }}>Send us your CV</h2><p className="muted mt-s">We keep applications on file and contact you when a suitable role opens.</p></div>
        <EnquiryForm initialType="career" types={['career']} lockType />
      </div></section>
    </>
  );
}
