import Link from 'next/link';
import Stage from './three/LazyStage';
import Reveal from './Reveal';
import Img from './Img';
import { getSite } from '@/lib/api';
import type { ReactNode } from 'react';
import type { Media } from '@/lib/types';
import type { StageScene } from './three/Stage';

export interface Crumb {
  label: string;
  /** Omit for the current page (rendered as plain text). */
  href?: string;
}

export interface PageHeroProps {
  eyebrow?: string | null;
  /** Line breaks split the heading into separately revealed lines. */
  title: string;
  lead?: string | null;
  crumbs?: Crumb[];
  children?: ReactNode;
  /** Canvas scene for the dark fallback (no photo). */
  scene?: StageScene;
  /** Settings key for the page header photo. */
  page?: string;
  photo?: Media | null;
}

/**
 * Header for inner pages.
 * With a photo (passed in, or the page's photo from Admin → Settings → Page header photos)
 * it is a light editorial banner: off-white on the left, the photo on the right with a soft
 * powder-blue tint. Without one it falls back to the dark midnight header with the thread canvas.
 * `page` is the settings key: about, business_units, products, capabilities, sustainability,
 * news, careers, contact, certifications, clients, downloads, media, investors, pages.
 */
export default async function PageHero({ eyebrow, title, lead, crumbs = [], children, scene = 'thread', page = 'pages', photo }: PageHeroProps) {
  const { heroes = {} } = await getSite();
  const img = photo || heroes[page] || heroes.pages || null;
  const crumbNav = crumbs.length > 0 && (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link href="/">Home</Link>
      {crumbs.map((c, i) => (
        <span key={i} style={{ display: 'contents' }}><span aria-hidden="true">/</span>{c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}</span>
      ))}
    </nav>
  );
  const text = (
    <>
      {crumbNav}
      {eyebrow && <Reveal className="mt"><span className="eyebrow">{eyebrow}</span></Reveal>}
      <h1 className="h1">
        {String(title).split('\n').map((l, i) => <Reveal key={i} mask delay={0.1 + i * 0.08}>{l}</Reveal>)}
      </h1>
      {lead && <Reveal delay={0.3}><p className="lead">{lead}</p></Reveal>}
      {children}
    </>
  );

  if (img) {
    return (
      <section className="phero phero-ed" data-tone="dark">
        <div className="phero-ph" aria-hidden="true">
          <Img media={img} alt="" sizes="(max-width: 900px) 100vw, 64vw" priority />
          <span className="phero-tint" />
        </div>
        <div className="phero-veil" aria-hidden="true" />
        <div className="wrap phero-in">{text}</div>
        <span className="phero-rule" aria-hidden="true" />
      </section>
    );
  }

  return (
    <section className="phero" data-tone="dark">
      <Stage scene={scene} className="phero-canvas" />
      <div className="wrap">{text}</div>
    </section>
  );
}
