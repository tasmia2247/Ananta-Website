import Link from 'next/link';
import { api, getSite, pageMeta } from '@/lib/api';
import PhotoHero from '@/components/home/PhotoHero';
import GroupCarousel from '@/components/home/GroupCarousel';
import Showcase from '@/components/home/Showcase';
import BuyerCarousel from '@/components/home/BuyerCarousel';
import TiltCard from '@/components/TiltCard';
import { STEP_ICON, FACILITY_ICON } from '@/components/StepIcons';
import Timeline from '@/components/home/Timeline';
import Stage from '@/components/three/LazyStage';
import Reveal from '@/components/Reveal';
import Marquee from '@/components/Marquee';
import Magnetic from '@/components/Magnetic';
import Img from '@/components/Img';
import SideFeature from '@/components/SideFeature';
import { Mark } from '@/components/Logo';
import { Arrow, ArrowUR, PILLAR_ICON, Spark } from '@/components/Icons';

const JOURNEY = ['sample', 'sourcing', 'cutting', 'sewing', 'washing', 'finishing', 'logistics'];
const JOURNEY_TONE = ['#244B68', '#2F5F82', '#3A7096', '#2B3D62', '#2F5F82', '#244B68', '#1F2E4D'];
const HOUSE = [['Midnight', '#1A2742'], ['Slate blue', '#48668F'], ['Airy blue', '#A5BDDA'], ['Powder blue', '#BCCDE3'], ['Cream', '#F7F3EB']];
import { fmtDate } from '@/components/RichContent';
import type { Entry, Media, PageProps } from '@/lib/types';
import type { HeroPanel, HeroSlide, HeroStat } from '@/components/home/PhotoHero';

/** GET /home: everything the home page shows, in one call. */
interface HomeData {
  slides: HeroSlide[];
  stats: Entry[];
  units: Entry[];
  categories: Entry[];
  services: Entry[];
  buyers: Entry[];
  certifications: Entry[];
  awards: Entry[];
  news: Entry[];
  initiatives: Entry[];
  milestones: Entry[];
  facilities?: Entry[];
  /** The company profile PDF (first 'company_profile' download). */
  profile?: Entry | null;
  photos?: { hero?: Media | null; panels?: HeroPanel[]; slides?: Media[]; [key: string]: any };
  fallbackHero?: Partial<HeroSlide> | null;
}

export async function generateMetadata({ searchParams }: PageProps) {
  const sp = await searchParams;
  return pageMeta({ path: '/', noindex: !!sp?.preview });
}


export default async function Home({ searchParams }: PageProps) {
  const sp = await searchParams;
  const preview = typeof sp?.preview === 'string' ? sp.preview : '';
  const [home, site] = await Promise.all([
    api<HomeData>(`/home${preview ? `?preview=${encodeURIComponent(preview)}` : ''}`, { preview }),
    getSite(),
  ]);
  // Showcase: one photo per product category (its category image), linking to that range.
  // Fixed order: denim, then woven; any other category follows.
  const MAT: Record<string, string> = { woven: 'Woven', knit: 'Knit', denim: 'Denim', other: 'Apparel' };
  const SC_ORDER = ['denim', 'woven'];
  const categoryCards = (() => {
    const cats = (home?.categories || []).filter((c) => c.media?.url);
    const rank = (c: Entry) => { const i = SC_ORDER.indexOf(c.slug ?? ''); return i < 0 ? 99 : i; };
    const seen = new Set();
    return [...cats].sort((a, b) => rank(a) - rank(b))
      .filter((c) => !seen.has(c.media.id) && seen.add(c.media.id)).slice(0, 8)
      .map((c) => ({ id: c.id, slug: c.slug, name: c.name, summary: c.description || c.summary, media: c.media, category: MAT[c.material_group] || 'Apparel', href: `/products?category=${c.slug}` }));
  })();
  // Then one more denim and one more woven photo (Settings → Home → "What we make: extra … photo").
  const EXTRA_CARDS = [
    { key: 'showcase_denim', name: 'Denim shirt & jacket', category: 'Denim', slug: 'denim', summary: 'Western shirts, trucker and sherpa-collar jackets in rinse and mid washes.' },
    { key: 'showcase_woven', name: 'Woven pant', category: 'Woven', slug: 'woven', summary: 'Chinos and tailored trousers in cotton twill.' },
  ];
  const extraCards = EXTRA_CARDS.flatMap(({ key, slug, ...card }) => {
    const media: Media | undefined = home?.photos?.[key];
    return media?.url ? [{ id: `sc-${key}`, slug, media, href: `/products?category=${slug}`, ...card }] : [];
  });
  const showcase = [...categoryCards, ...extraCards];
  const s = site.settings;
  const h: HomeData = home || { slides: [], stats: [], units: [], categories: [], services: [], buyers: [], certifications: [], awards: [], news: [], initiatives: [], milestones: [] };

  // Hero stats row: companies plus the approved headline figures.
  const stat = (re: RegExp) => h.stats.find((x) => re.test(x.name));
  const heroStats = ([
    h.units.length ? { label: 'Companies', value: h.units.length } : null,
    ...([[/workforce/i, 'Employees'], [/sewing lines/i, 'Sewing lines'], [/monthly capacity/i, 'Garments / month']] as [RegExp, string][]).map(([re, label]) => {
      const x = stat(re);
      if (!x) return null;
      const million = /million/i.test(x.unit || '');
      return { label, value: x.value, suffix: million ? 'M' : (x.prefix || ''), grouping: true };
    }),
  ] as (HeroStat | null)[]).filter((x): x is HeroStat => !!x);

  // Seven-step production journey, picked from services by icon (falls back to the first seven by stage).
  const byStage = [...h.services].sort((x, y) => (x.process_stage || 99) - (y.process_stage || 99));
  let journey = JOURNEY.map((k) => byStage.find((sv) => sv.icon === k)).filter((sv): sv is Entry => !!sv);
  if (journey.length < 4) journey = byStage.slice(0, 7);

  // Products: categories with photos first.
  // Three editorial features: preferred categories first, then any with a photo.

  // Facilities: one per icon, capabilities first.
  const seen = new Set();
  const facilities = [...(h.facilities || [])].sort((x, y) => (x.category === 'capability' ? -1 : 0) - (y.category === 'capability' ? -1 : 0))
    .filter((f) => (seen.has(f.icon) ? false : seen.add(f.icon))).slice(0, 6);

  // Sustainability highlights: initiatives that carry a headline metric.
  const highlights = h.initiatives.filter((it) => it.metric).slice(0, 3);
  const photos = h.photos || {};
  const [featured, ...moreNews] = h.news;

  return (
    <>
      <PhotoHero photo={photos.hero} panels={photos.panels || []} bgSlides={photos.slides || []} slides={h.slides} fallback={h.fallbackHero} settings={s} stats={heroStats} />

      {/* ── Our group ───────────────────────────────────────── */}
      {h.units.length > 0 && (
        <section id="group" className="sec white grp" data-tone="light">
          <div className="wrap">
            <div className="grp-head">
              <div>
                <Reveal from="left"><span className="eyebrow">Our group</span></Reveal>
                <h2 className="h2" style={{ marginTop: 18 }}><Reveal mask>{s['home.units_title'] || 'Six specialised companies.'}</Reveal></h2>
              </div>
              <Reveal from="right" delay={0.12} className="grp-intro">
                <p className="lead">{s['home.units_body']}</p>
                <div className="row" style={{ marginTop: 22, gap: 22 }}>
                  <Link href="/about" className="link">Our story <Arrow size={16} /></Link>
                  {h.profile?.document && <a href={h.profile.document.url} className="link">Company profile (PDF)</a>}
                </div>
              </Reveal>
            </div>
            <Reveal className="grp-rule" aria-hidden="true"><Mark size={34} id="grp" /><i /></Reveal>
          </div>
          <div className="wrap-bleed"><GroupCarousel units={h.units} /></div>
        </section>
      )}

      {/* ── What we make: floating products (interactive showcase) ── */}
      <Showcase items={showcase} className="prod-sc" head={
        <div className="ed-note">
          <Reveal><span className="ed-label">A note from<br />the factory floor</span></Reveal>
          <div>
            <h2 className="h2 ed-title"><Reveal mask>{s['home.products_title'] || 'What we make'},</Reveal><Reveal mask delay={0.08}><em>with quiet precision.</em></Reveal></h2>
            <Reveal delay={0.15}><p className="ed-body">{s['home.products_body']}</p></Reveal>
          </div>
        </div>
      }>
        <div className="wrap">
          <div className="ed-foot">
            <Reveal><Link href="/products" className="btn">All products<span className="arr"><Arrow size={16} /></span></Link></Reveal>
            <Reveal delay={0.1}>
              <div className="house">
                <span className="pd-k">The Ananta palette</span>
                <div className="house-row">
                  {HOUSE.map(([name, hex], i) => (
                    <figure key={hex} className="sw-card" style={{ '--sw': hex, '--n': i }}>
                      <span className="sw-chip" />
                      <figcaption><b>{name}</b><code>{hex}</code></figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </Showcase>

      {/* ── Capabilities: photo and text enter from opposite sides ── */}
      {photos.capabilities ? (
        <section className="sec dark feat-sec" data-tone="dark">
          <div className="wrap">
            <SideFeature media={photos.capabilities}
              badge={h.services.length > 0 ? <><b>{h.services.length}</b><small>in-house services, from sample to shipment</small></> : null}>
              <span className="eyebrow">Capabilities</span>
              <h2 className="h2 feat-title"><Reveal mask>{s['home.process_title'] || 'From idea to global delivery.'}</Reveal></h2>
              <p className="lead">{s['home.capabilities_body']}</p>
              <Magnetic strength={0.35}><Link href="/capabilities" className="btn light">Explore capabilities<span className="arr"><Arrow size={16} /></span></Link></Magnetic>
            </SideFeature>
          </div>
        </section>
      ) : (
        <section className="band" data-tone="dark">
          <Stage scene="fabric" className="band-canvas" amp={1.1} density={96} />
          <div className="band-shade" aria-hidden="true" />
          <div className="wrap band-in">
            <Reveal from="left"><span className="eyebrow">Capabilities</span></Reveal>
            <h2 className="h2 band-title" style={{ marginTop: 22 }}><Reveal mask>{s['home.process_title'] || 'From idea to global delivery.'}</Reveal></h2>
            <Reveal from="left" delay={0.15}><p className="lead">{s['home.capabilities_body']}</p></Reveal>
            <Reveal from="left" delay={0.25}>
              <Magnetic strength={0.35}><Link href="/capabilities" className="btn light">Explore capabilities<span className="arr"><Arrow size={16} /></span></Link></Magnetic>
            </Reveal>
          </div>
        </section>
      )}

      {/* ── Production journey ──────────────────────────────── */}
      {journey.length > 0 && (
        <section className="sec white" data-tone="light">
          <div className="wrap">
            <div className="sec-head">
              <div>
                <Reveal><span className="eyebrow">How we work</span></Reveal>
                <h2 className="h2" style={{ marginTop: 18 }}><Reveal mask>{s['home.journey_title'] || 'The production journey'}</Reveal></h2>
              </div>
              <Reveal from="right" delay={0.15}><Link href="/capabilities" className="link">Every capability <Arrow size={16} /></Link></Reveal>
            </div>
            <Reveal className="jr" style={{ '--n': journey.length }}>
              {journey.map((sv, n) => {
                const I = STEP_ICON[sv.icon] || STEP_ICON.sample;
                return (
                  <Link key={sv.id} href="/capabilities" className="jr-tile" style={{ '--tone': JOURNEY_TONE[n % JOURNEY_TONE.length] }} data-cursor="Open">
                    {sv.media && <Img media={sv.media} alt="" sizes="(max-width: 900px) 70vw, 30vw" className="jr-photo" />}
                    <span className="jr-num">{String(n + 1).padStart(2, '0')}</span>
                    <span className="jr-icon"><I size={30} /></span>
                    <span className="jr-b">
                      <b>{sv.name}</b>
                      {sv.summary && <small>{sv.summary}</small>}
                    </span>
                  </Link>
                );
              })}
            </Reveal>
          </div>
        </section>
      )}

      {/* ── Facilities ──────────────────────────────────────── */}
      {facilities.length > 0 && (
        <section className="sec light" data-tone="light">
          <div className="wrap">
            <div className="sec-head">
              <div>
                <Reveal><span className="eyebrow">Facilities</span></Reveal>
                <h2 className="h2" style={{ marginTop: 18 }}><Reveal mask>{s['home.facilities_title'] || 'Inside our factories'}</Reveal></h2>
              </div>
              <Reveal from="right" delay={0.15}><Link href="/business-units" className="link">Visit the companies <Arrow size={16} /></Link></Reveal>
            </div>
            <div className="fac slide-x">
              {facilities.map((f, n) => {
                const I = FACILITY_ICON[f.icon] || FACILITY_ICON.factory;
                return (
                  <Reveal key={f.id} delay={(n % 3) * 0.08}>
                    <TiltCard className="fac-card" max={8}>
                      <span className="fac-i tilt-pop"><I size={28} /></span>
                      <h3>{f.name}</h3>
                      <p>{f.description || f.quantity || ({ capability: 'In-house capability', infrastructure: 'On-site infrastructure', welfare: 'Worker welfare', amenity: 'On-site amenity' } as Record<string, string>)[f.category] || 'Facility'}</p>
                      {f.business_unit && <small>{f.business_unit.title.replace(/ and .*/, '')}</small>}
                    </TiltCard>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── Milestones ──────────────────────────────────────── */}
      {h.milestones.length > 0 && (
        <Timeline items={h.milestones}>
          <div className="sec-head" style={{ marginBottom: 0 }}>
            <div>
              <span className="eyebrow">Milestones</span>
              <h2 className="h2" style={{ marginTop: 18 }}>An infinite journey</h2>
            </div>
            <p className="muted">From a small start at Elephant Road in 1992 to purpose-built, certified factories.</p>
          </div>
        </Timeline>
      )}

      {/* ── Sustainability ──────────────────────────────────── */}
      <section className="band band-sus" data-tone="dark">
        {photos.sustain ? <div className="band-photo"><Img media={photos.sustain} alt="" sizes="100vw" /></div>
          : <Stage scene="globe" className="band-canvas" />}
        <div className="band-shade" aria-hidden="true" />
        <div className="wrap band-in">
          <Reveal from="left"><span className="eyebrow">Sustainability</span></Reveal>
          <h2 className="h2 band-title" style={{ marginTop: 22 }}><Reveal mask>{s['home.sustain_title'] || 'Responsibility is part of the fabric.'}</Reveal></h2>
          <Reveal from="left" delay={0.15}><p className="lead">{s['home.sustain_body']}</p></Reveal>
          <Reveal from="left" delay={0.25}><Link href="/sustainability" className="btn light">Our commitments<span className="arr"><Arrow size={16} /></span></Link></Reveal>
          {highlights.length > 0 && (
            <div className="sus-stats">
              {highlights.map((it, n) => {
                const I = PILLAR_ICON[it.pillar] || Spark;
                return (
                  <Reveal key={it.id} from="right" delay={0.15 + 0.12 * n} className="sus-stat">
                    <span className="sus-i"><I size={24} /></span>
                    <div><b>{it.metric}</b><small>{it.title}</small></div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
        {h.certifications.length > 0 && (
          <div className="band-marq">
            <Marquee speed={45} gap={20}>
              {h.certifications.map((c) => (
                <span key={c.id} className="cert">
                  {c.logo ? <Img media={c.logo} alt="" sizes="80px" /> : <Mark size={26} id={`c${c.id}`} />}
                  {c.name}
                </span>
              ))}
            </Marquee>
          </div>
        )}
      </section>

      {/* ── Clients (only when approved for public display) ─ */}
      {h.buyers.length > 0 && (
        <BuyerCarousel title={s['home.clients_title'] || 'Trusted by global brands'}
          buyers={h.buyers.map((b) => ({ id: b.id, name: b.name, logo: b.display_mode === 'logo' && b.logo?.url ? b.logo : null }))} />
      )}

      {/* ── News ────────────────────────────────────────────── */}
      {featured && (
        <section className="sec white" data-tone="light">
          <div className="wrap">
            <div className="sec-head">
              <div>
                <Reveal><span className="eyebrow">Newsroom</span></Reveal>
                <h2 className="h2" style={{ marginTop: 18 }}><Reveal mask>{s['home.news_title'] || 'Latest from Ananta'}</Reveal></h2>
              </div>
              <Reveal from="right" delay={0.15}><Link href="/news" className="link">All news <Arrow size={16} /></Link></Reveal>
            </div>
            <div className="grid g4" style={{ alignItems: 'start' }}>
              {[featured, ...moreNews.slice(0, 4)].map((a, i) => (
                <Reveal key={a.id} from={i === 0 ? 'left' : 'right'} className={i === 0 ? 'news-feature' : ''} delay={i === 0 ? 0 : 0.08 * i}>
                  <Link href={`/news/${a.slug}`} className="card news-card" data-cursor="Read" style={{ display: 'block' }}>
                    <div className="card-media">{a.cover ? <Img media={a.cover} sizes={i === 0 ? '(max-width: 1000px) 100vw, 50vw' : '(max-width: 1000px) 50vw, 25vw'} /> : null}</div>
                    <div className="card-b">
                      <div className="news-meta">{a.category?.title}{a.event_date ? <><i />{fmtDate(a.event_date)}</> : null}</div>
                      <h3 className="h4">{a.title}</h3>
                      {i === 0 && a.summary && <p className="muted" style={{ marginTop: 10 }}>{a.summary}</p>}
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── CTA ─────────────────────────────────────────────── */}
      <section className="cta" data-tone="dark">
        {photos.cta ? <div className="cta-photo" aria-hidden="true"><Img media={photos.cta} alt="" sizes="100vw" /></div>
          : <Stage scene="fabric" className="cta-canvas" amp={0.8} density={90} />}
        <div className="wrap">
          <Reveal><span className="eyebrow">Factory visits</span></Reveal>
          <h2 className="h1" style={{ marginTop: 22 }}><Reveal mask>{s['home.cta_title'] || 'Visit our factories.'}</Reveal></h2>
          <Reveal delay={0.15}><p className="lead">{s['home.cta_body']}</p></Reveal>
          <Reveal delay={0.25}>
            <Magnetic strength={0.4}><Link href="/contact?type=buyer" className="btn light">Plan a visit<span className="arr"><ArrowUR size={16} /></span></Link></Magnetic>
          </Reveal>
        </div>
      </section>
    </>
  );
}
