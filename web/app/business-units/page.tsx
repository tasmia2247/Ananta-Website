import { getList, getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import UnitExplorer from '@/components/UnitExplorer';

export async function generateMetadata() {
  return pageMeta({ title: 'Business units', description: 'Four woven apparel plants, a garment washing plant and a US marketing office in Texas.', path: '/business-units' });
}

export default async function Units() {
  const [{ items }, { settings: s }] = await Promise.all([getList('business_units'), getSite()]);
  return (
    <>
      <PageHero page="business_units" eyebrow="Business units" title={s['home.units_title'] || 'Six specialised companies.'} lead={s['home.units_body']} crumbs={[{ label: 'Business units' }]} />
      <section className="sec light" data-tone="light">
        <div className="wrap"><UnitExplorer units={items} hashSync /></div>
      </section>
    </>
  );
}
