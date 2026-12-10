import { getSite } from '@/lib/api';

// Indexing stays off until "Allow search engines" is switched on in the admin panel (Settings → SEO).
export default async function robots() {
  const { settings } = await getSite();
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:35001';
  return settings['seo.allow_indexing']
    ? { rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/search'] }], sitemap: `${base}/sitemap.xml` }
    : { rules: [{ userAgent: '*', disallow: '/' }] };
}
