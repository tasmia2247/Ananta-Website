import Link from 'next/link';
import Logo from './Logo';
import { Facebook, LinkedIn, YouTube, Instagram, Arrow, type Icon } from './Icons';
import type { MenuItem, Site } from '@/lib/types';

const arch = (x: number, bar: boolean) => `M${x + 2} 40V9.5a4.5 4.5 0 0 1 9 0V40${bar ? `M${x + 2} 23h9` : ''}`;
const WORD = [arch(0, true), arch(22, false), arch(44, true), arch(66, false), 'M88 5h13M94.5 5v35', arch(110, true)].join('');

function Col({ title, items }: { title: string; items?: MenuItem[] }) {
  if (!items?.length) return null;
  return (
    <div>
      <h4>{title}</h4>
      <ul>{items.map((i) => <li key={i.id}><Link href={i.url} target={i.newTab ? '_blank' : undefined}>{i.label}</Link></li>)}</ul>
    </div>
  );
}

export default function Footer({ site }: { site: Site }) {
  const { settings: s = {}, menus = {}, offices = [], legal = [] } = site;
  const hq = offices.find((o) => o.is_primary) || offices[0];
  const socials = ([['social.facebook', Facebook, 'Facebook'], ['social.linkedin', LinkedIn, 'LinkedIn'], ['social.youtube', YouTube, 'YouTube'], ['social.instagram', Instagram, 'Instagram']] as [string, Icon, string][]).filter(([k]) => s[k]);
  return (
    <footer className="ftr" data-tone="dark">
      <div className="wrap">
        <div className="ftr-top">
          <div>
            <Logo tone="dark" height={40} id="ftr" />
            <p className="muted" style={{ maxWidth: 340, marginTop: 24 }}>{s['site.tagline']}</p>
            {hq && <address>{hq.address_line1}{hq.city ? <><br />{hq.city}, {hq.country}</> : null}</address>}
            <p style={{ marginTop: 16 }}>
              {s['contact.email'] && <a className="link" href={`mailto:${s['contact.email']}`}>{s['contact.email']}</a>}<br />
              {s['contact.phone'] && <a href={`tel:${String(s['contact.phone']).replace(/[^\d+]/g, '').slice(0, 14)}`} className="muted">{s['contact.phone']}</a>}
            </p>
            {socials.length > 0 && (
              <div className="socials">{socials.map(([k, I, label]) => <a key={k} href={s[k]} target="_blank" rel="noopener noreferrer" aria-label={label}><I /></a>)}</div>
            )}
          </div>
          <Col title="Company" items={menus.footer_company} />
          <Col title="Business" items={menus.footer_business} />
          <Col title="Resources" items={menus.footer_resources} />
        </div>
        <div className="ftr-big" aria-hidden="true">
          <svg viewBox="-2 -1 128 42" preserveAspectRatio="xMidYMid meet"><path d={WORD} fill="none" stroke="currentColor" strokeWidth="4" /></svg>
        </div>
        <div className="ftr-bot">
          <span>© {new Date().getFullYear()} {s['site.name'] || 'Ananta Companies'}. All rights reserved.</span>
          <nav aria-label="Legal">
            {(menus.legal?.length ? menus.legal : legal.map((l) => ({ id: l.slug, label: l.title, url: `/${l.slug}` }))).map((l) => <Link key={l.id} href={l.url}>{l.label}</Link>)}
            <Link href="/sitemap.xml">Sitemap</Link>
            <Link href="/contact" className="link">Start a conversation <Arrow size={14} /></Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
