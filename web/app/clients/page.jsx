import Link from 'next/link';
import { getList, getSite, pageMeta } from '@/lib/api';
import PageHero from '@/components/PageHero';
import Reveal from '@/components/Reveal';
import Img from '@/components/Img';
import { Arrow } from '@/components/Icons';

export async function generateMetadata() {
  return pageMeta({ title: 'Clients', description: 'Brands and retailers Ananta Companies manufactures for.', path: '/clients' });
}

export default async function Clients() {
  const [buyers, { settings: s }] = await Promise.all([getList('buyers', { limit: 200 }), getSite()]);
  return (
    <>
      <PageHero page="clients" eyebrow="Clients" title={s['home.clients_title'] || 'Trusted by global brands'} lead="Global brands and retailers that trust Ananta with their denim and woven apparel." crumbs={[{ label: 'Clients' }]} />
      <section className="sec light" data-tone="light"><div className="wrap">
        {buyers.items.length === 0 ? (
          <div className="empty">
            <p className="lead">Our client list is being confirmed with each brand before it is published.</p>
            <Link href="/contact?type=buyer" className="btn mt">Talk to our merchandising team<span className="arr"><Arrow size={16} /></span></Link>
          </div>
        ) : (
          <div className="logo-grid">
            {buyers.items.map((b, i) => (
              <Reveal key={b.id} delay={(i % 6) * 0.04}>
                <div className="logo-cell" title={[b.name, b.country].filter(Boolean).join(' · ')}>
                  {b.display_mode === 'logo' && b.logo ? <><Img media={b.logo} alt={b.name} sizes="200px" /><small>{b.name}</small></> : <span>{b.name}</span>}
                </div>
              </Reveal>
            ))}
          </div>
        )}
      </div></section>
    </>
  );
}
