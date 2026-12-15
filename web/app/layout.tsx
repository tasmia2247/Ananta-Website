import '@fontsource/antonio/500.css';
import '@fontsource/antonio/600.css';
import '@fontsource/antonio/700.css';
import '@fontsource-variable/manrope';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import './globals.css';
import { getSite, pageMeta } from '@/lib/api';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SmoothScroll from '@/components/SmoothScroll';
import NavProgress from '@/components/NavProgress';
import PauseOffscreen from '@/components/PauseOffscreen';

export async function generateMetadata() {
  const { settings } = await getSite();
  const meta = await pageMeta({ path: '/' });
  return { ...meta, title: { default: settings['seo.default_title'] || 'Ananta Companies', template: `%s · ${settings['site.name'] || 'Ananta Companies'}` } };
}

export const viewport = { themeColor: '#1A2742', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite();
  const s = site.settings;
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: s['site.name'] || 'Ananta Companies',
    url: process.env.NEXT_PUBLIC_SITE_URL,
    foundingDate: s['site.founded'] ? String(s['site.founded']) : undefined,
    email: s['contact.email'],
    telephone: s['contact.phone'],
    sameAs: [s['social.facebook'], s['social.linkedin'], s['social.youtube']].filter(Boolean),
  };
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <SmoothScroll />
        <NavProgress />
        <PauseOffscreen />
        <Header items={site.menus.header || []} settings={s} />
        {children}
        <Footer site={site} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org).replace(/</g, '\u003c') }} />
      </body>
    </html>
  );
}
