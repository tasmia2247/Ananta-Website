import Link from 'next/link';
import Img from './Img';
import Reveal from './Reveal';
import RichContent from './RichContent';
import { Arrow } from './Icons';
import type { Media } from '@/lib/types';

/** One CMS "sections" block. Which fields are set depends on `type`. */
export interface Block {
  /** text, image, quote, stats, columns or cta; anything else renders nothing. */
  type: string;
  title?: string | null;
  /** Sanitised HTML. */
  body?: string | null;
  cite?: string | null;
  media?: Media | null;
  media_id?: number | null;
  items?: { label?: string; value?: string | number }[] | null;
  cta_label?: string | null;
  cta_url?: string | null;
}

/** Renders the CMS "sections" blocks (text, image, quote, figures, CTA, feature list). */
export default function Blocks({ blocks = [] }: { blocks?: Block[] | null }) {
  if (!blocks?.length) return null;
  return blocks.map((b, i) => {
    const key = `${b.type}-${i}`;
    switch (b.type) {
      case 'text':
        return (
          <section key={key} className="sec tight white" data-tone="light"><div className="wrap split">
            <Reveal from="left">{b.title && <h2 className="h3">{b.title}</h2>}</Reveal>
            <Reveal from="right" delay={0.12}><RichContent html={b.body} /></Reveal>
          </div></section>
        );
      case 'image':
        return b.media ? (
          <section key={key} className="white" data-tone="light"><div className="wrap">
            <Reveal img><Img media={b.media} sizes="100vw" style={{ width: '100%', borderRadius: 4 }} /></Reveal>
            {b.media.caption && <p className="muted mt-s" style={{ fontSize: 14 }}>{b.media.caption}</p>}
          </div></section>
        ) : null;
      case 'quote':
        return (
          <section key={key} className="sec dark" data-tone="dark"><div className="wrap" style={{ maxWidth: 1100 }}>
            {b.title && <span className="eyebrow">{b.title}</span>}
            <Reveal><blockquote className="h2" style={{ margin: '24px 0 0', textTransform: 'none', fontFamily: 'var(--f-body)', fontWeight: 300, fontSize: 'clamp(28px,3.4vw,48px)', lineHeight: 1.25 }} dangerouslySetInnerHTML={{ __html: b.body || '' }} /></Reveal>
            {b.cite && <p className="muted mt">— {b.cite}</p>}
          </div></section>
        );
      case 'stats':
        return (
          <section key={key} className="sec tight dark" data-tone="dark"><div className="wrap">
            {b.title && <h2 className="h3" style={{ marginBottom: 32 }}>{b.title}</h2>}
            <div className="stats">{(b.items || []).map((it, j) => <Reveal key={j} className="stat" delay={j * 0.06}><div className="v">{it.value}</div><div className="n">{it.label}</div></Reveal>)}</div>
          </div></section>
        );
      case 'columns':
        return (
          <section key={key} className="sec tight light" data-tone="light"><div className="wrap">
            {b.title && <h2 className="h3" style={{ marginBottom: 32 }}>{b.title}</h2>}
            <div className="grid g3 slide-x">{(b.items || []).map((it, j) => <Reveal key={j} className="card card-b" delay={j * 0.06}><h3 className="h4">{it.label}</h3><p className="muted">{it.value}</p></Reveal>)}</div>
          </div></section>
        );
      case 'cta':
        return (
          <section key={key} className="cta" data-tone="dark" style={{ padding: 'clamp(70px,10vw,140px) 0' }}><div className="wrap">
            {b.title && <h2 className="h2">{b.title}</h2>}
            {b.body && <div className="lead" style={{ margin: '20px auto 30px', maxWidth: 620, color: 'rgba(255,255,255,.8)' }} dangerouslySetInnerHTML={{ __html: b.body }} />}
            {b.cta_label && b.cta_url && <Link href={b.cta_url} className="btn light">{b.cta_label}<span className="arr"><Arrow size={16} /></span></Link>}
          </div></section>
        );
      default: return null;
    }
  });
}
