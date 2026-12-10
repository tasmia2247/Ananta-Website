import { notFound } from 'next/navigation';
import { getItem, getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import RichContent, { stripHtml, fmtDate } from '@/components/RichContent';
import EnquiryForm from '@/components/EnquiryForm';
import PreviewBar from '@/components/PreviewBar';
import type { PageProps } from '@/lib/types';

export async function generateMetadata({ params, searchParams }: PageProps<{ slug: string }>) {
  const { slug } = await params; const sp = await searchParams;
  const d = await getItem('vacancies', slug, sp?.preview);
  if (!d) return {};
  return pageMeta({ title: d.item.title, description: stripHtml(d.item.description).slice(0, 160), path: `/careers/${slug}`, noindex: !!sp?.preview });
}

export default async function Vacancy({ params, searchParams }: PageProps<{ slug: string }>) {
  const { slug } = await params; const sp = await searchParams;
  const { settings: s } = await getSite();
  if (!s['modules.careers_enabled']) notFound();
  const d = await getItem('vacancies', slug, sp?.preview);
  if (!d) notFound();
  const j = d.item;
  const ld = { '@context': 'https://schema.org', '@type': 'JobPosting', title: j.title, description: j.description, datePosted: j.published_at, validThrough: j.deadline || undefined, employmentType: j.job_type?.toUpperCase(), hiringOrganization: { '@type': 'Organization', name: s['site.name'] }, jobLocation: { '@type': 'Place', address: j.location || 'Dhaka, Bangladesh' } };
  return (
    <>
      <PageHero page="careers" eyebrow={[j.department, j.location].filter(Boolean).join(' · ') || 'Vacancy'} title={j.title} lead={j.deadline ? `Apply by ${fmtDate(j.deadline, { day: 'numeric', month: 'long', year: 'numeric' })}` : null} crumbs={[{ label: 'Careers', href: '/careers' }, { label: j.title }]} />
      <section className="sec white" data-tone="light"><div className="wrap split rev">
        <div>
          <RichContent html={j.description} />
          {j.requirements && <><h2 className="h3 mt-l" style={{ marginBottom: 18 }}>Requirements</h2><RichContent html={j.requirements} /></>}
        </div>
        <div className="sticky">
          {j.apply_url ? <a className="btn" href={j.apply_url} target="_blank" rel="noopener noreferrer">Apply on the job portal</a> : <EnquiryForm initialType="career" types={['career']} lockType vacancy={{ id: j.id, title: j.title }} />}
        </div>
      </div></section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <PreviewBar on={j.preview} />
    </>
  );
}
