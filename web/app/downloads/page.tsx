import { getList, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import { fmtDate } from '@/components/RichContent';
import { Download, File } from '@/components/Icons';
import type { Entry } from '@/lib/types';

export async function generateMetadata() {
  return pageMeta({ title: 'Downloads', description: 'Company profile, brochures, catalogues, certificates and policies.', path: '/downloads' });
}

const CAT: Record<string, string> = { company_profile: 'Company profile', brochure: 'Brochures', catalogue: 'Catalogues', certificate: 'Certificates', policy: 'Policies', investor: 'Investor documents', other: 'Other' };
const size = (b: number | null | undefined) => (b ? (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`) : '');

export default async function Downloads() {
  const { items } = await getList('download_documents', { limit: 200 });
  const groups = items.reduce<Record<string, Entry[]>>((m, d) => ((m[d.category] = m[d.category] || []).push(d), m), {});
  return (
    <>
      <PageHero page="downloads" eyebrow="Resources" title="Downloads" lead="Current versions of our public documents." crumbs={[{ label: 'Downloads' }]} />
      <section className="sec white" data-tone="light"><div className="wrap" style={{ maxWidth: 1100 }}>
        {items.length === 0 && <p className="empty">Documents will appear here once they are published.</p>}
        {Object.entries(groups).map(([cat, list]) => (
          <div key={cat} style={{ marginBottom: 56 }}>
            <h2 className="h3" style={{ marginBottom: 16 }}>{CAT[cat] || cat}</h2>
            <ul className="list-rows">
              {list.map((d) => (
                <Reveal as="li" key={d.id}>
                  <div className="row" style={{ gap: 16 }}>
                    <File size={26} />
                    <div><strong>{d.title}</strong><div className="muted" style={{ fontSize: 13.5 }}>{[d.version && `Version ${d.version}`, d.language?.toUpperCase(), d.issue_date && fmtDate(d.issue_date), d.media && size(d.media.size)].filter(Boolean).join(' · ')}</div></div>
                  </div>
                  <a className="btn sm ghost" href={`/api/public/download/${d.id}`}>Download<span className="arr"><Download size={14} /></span></a>
                </Reveal>
              ))}
            </ul>
          </div>
        ))}
      </div></section>
    </>
  );
}
