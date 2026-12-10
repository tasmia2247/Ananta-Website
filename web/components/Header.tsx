'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Logo from './Logo';
import Img from './Img';
import Magnetic from './Magnetic';
import { Arrow, Search } from './Icons';
import type { Media, MenuItem, Settings } from '@/lib/types';

/** A menu item as the header uses it; product category children also carry a `media` preview. */
export interface NavItem extends Omit<MenuItem, 'id' | 'children'> {
  id: number | string;
  media?: Media | null;
  children?: NavItem[];
}

export interface HeaderProps {
  items?: NavItem[];
  settings?: Settings;
}

export default function Header({ items = [], settings = {} }: HeaderProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hide, setHide] = useState(false);
  const [tone, setTone] = useState('dark');
  const [drop, setDrop] = useState<NavItem['id'] | null>(null); // id of the open dropdown
  const [peek, setPeek] = useState<NavItem | null>(null); // category under the pointer, for the preview image
  const last = useRef(0);

  useEffect(() => { setOpen(false); setDrop(null); }, [pathname]);
  // A click inside a menu closes it at once: /products -> /products?category=denim keeps the same
  // pathname, so the effect above would not fire, and the clicked link would keep focus (re-opening it).
  const closeMenus = () => { setOpen(false); setDrop(null); setPeek(null); (document.activeElement as HTMLElement | null)?.blur?.(); };
  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (open) window.__lenis?.stop(); else window.__lenis?.start();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [open]);

  useEffect(() => {
    const check = () => {
      const y = window.scrollY;
      setScrolled(y > 30);
      setHide(y > 400 && y > last.current + 2);
      if (y < last.current - 2) setHide(false);
      last.current = y;
      // read the tone of the section under the header so the logo/text stays legible
      const under = document.elementsFromPoint(innerWidth / 2, 40).find((n) => !n.closest('.hdr, .menu, .cursor') && n.closest('[data-tone]'));
      setTone(under?.closest<HTMLElement>('[data-tone]')?.dataset.tone || 'dark');
    };
    check();
    addEventListener('scroll', check, { passive: true });
    return () => removeEventListener('scroll', check);
  }, [pathname]);

  const light = tone === 'light' && !open;
  // Top announcement strip: Admin → Settings → "site.announcement", items separated by |
  const bar: string[] = (settings['site.announcement'] || 'Est. 1992 · Dhaka, Bangladesh|Denim & woven apparel|Made for leading brands in Europe & North America|LEED-certified factories|From sample to shipment, under one roof').split('|').map((t: string) => t.trim()).filter(Boolean);
  const isOn = (url: string) => url !== '/' && (pathname === url || pathname.startsWith(`${url}/`));

  return (
    <>
      <header className={`hdr ${scrolled ? 'scrolled' : ''} ${hide && !open ? 'hide' : ''} ${light ? 'on-light' : ''} ${open ? 'menu-open' : ''}`}>
        <div className="hdr-bar" aria-label="Highlights">
          <div className="hdr-bar-track">
            {[0, 1].map((k) => (
              <span key={k} aria-hidden={k === 1 || undefined}>
                {bar.map((t, i) => <span key={i}><i aria-hidden="true">✦</i>{t}</span>)}
              </span>
            ))}
          </div>
        </div>
        <div className="wrap hdr-in">
          <Link href="/" className="hdr-logo" aria-label={`${settings['site.name'] || 'Ananta Companies'} home`}>
            <Logo tone={light ? 'light' : 'dark'} height={34} id="hdr" />
          </Link>
          <nav className="hdr-nav" aria-label="Main">
            {items.map((i) => (i.children?.length ? (
              <div key={i.id} className={`hdr-dd ${drop === i.id ? 'open' : ''}`} onMouseEnter={() => setDrop(i.id)} onMouseLeave={() => { setDrop(null); setPeek(null); }}
                onFocus={() => setDrop(i.id)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrop(null); }}>
                <Link href={i.url} onClick={closeMenus} className={isOn(i.url) ? 'on' : ''} aria-haspopup="true" aria-expanded={drop === i.id} aria-current={isOn(i.url) ? 'page' : undefined}>
                  {i.label}<svg className="dd-caret" width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
                </Link>
                <div className="dd-panel" role="menu">
                  <div className="dd-list">
                    <div className="dd-eyebrow">{i.label}</div>
                    {i.children.map((c, n) => (
                      <Link key={c.id} href={c.url} role="menuitem" onClick={closeMenus} onMouseEnter={() => setPeek(c)} onFocus={() => setPeek(c)} style={{ '--n': n } as CSSProperties}>
                        <span>{c.label}</span><Arrow size={13} />
                      </Link>
                    ))}
                    <Link href={i.url} onClick={closeMenus} className="dd-all" role="menuitem">View all {i.label.toLowerCase()} <Arrow size={13} /></Link>
                  </div>
                  <div className="dd-peek" aria-hidden="true">
                    {(() => { const c = peek || i.children.find((x) => x.media) || i.children[0]; return c ? (
                      <>
                        <div className="dd-img">{c.media && <Img key={c.id} media={c.media} sizes="320px" />}</div>
                        <div className="dd-cap"><b>{c.label}</b>{c.description && <p>{c.description}</p>}</div>
                      </>) : null; })()}
                  </div>
                </div>
              </div>
            ) : (
              <Link key={i.id} href={i.url} className={isOn(i.url) ? 'on' : ''} target={i.newTab ? '_blank' : undefined} aria-current={isOn(i.url) ? 'page' : undefined}>{i.label}</Link>
            )))}
          </nav>
          <div className="hdr-act">
            <Link href="/search" className="icon-btn" aria-label="Search"><Search size={19} /></Link>
            <Magnetic><Link href="/contact" className={`btn sm ${light ? '' : 'light'}`}>Contact <span className="arr"><Arrow size={15} /></span></Link></Magnetic>
            <button className="icon-btn burger" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((o) => !o)}>
              <span /><span />
            </button>
          </div>
        </div>
      </header>
      <div id="site-menu" className={`menu ${open ? 'open' : ''}`} aria-hidden={!open} inert={!open}>
        <div className="menu-in">
          <ul className="menu-links">
            {[...items, { id: 'c', label: 'Contact', url: '/contact' } as NavItem].map((i, n) => (
              <li key={i.id}>
                <Link href={i.url} onClick={closeMenus} style={{ transitionDelay: open ? `${0.25 + n * 0.05}s` : '0s' }}><small>0{n + 1}</small>{i.label}</Link>
                {(i.children?.length ?? 0) > 0 && (
                  <div className="menu-sub">{i.children!.map((c) => <Link key={c.id} href={c.url} onClick={closeMenus}>{c.label}</Link>)}</div>
                )}
              </li>
            ))}
          </ul>
          <div className="menu-side">
            <div><div className="eyebrow">Get in touch</div><p><a href={`mailto:${settings['contact.email']}`}>{settings['contact.email']}</a><br />{settings['contact.phone']}</p></div>
            <div><div className="eyebrow">Hours</div><p>{settings['contact.hours']}</p></div>
          </div>
        </div>
      </div>
    </>
  );
}
