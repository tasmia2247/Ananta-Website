import type { MetadataRoute } from 'next';
import { api } from '@/lib/api';

interface SitemapEntry { path: string; updated?: string }

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:35001';
  const statics = ['', '/about', '/business-units', '/products', '/capabilities', '/sustainability', '/certifications', '/clients', '/news', '/media', '/downloads', '/careers', '/contact'];
  const dyn = (await api<SitemapEntry[]>('/sitemap')) || [];
  // CMS pages that are part of a static route (about, careers-intro) must not be listed twice or as their own URL
  const skip = new Set([...statics, '/careers-intro']);
  return [
    ...statics.map((p) => ({ url: `${base}${p}`, changeFrequency: 'weekly' as const, priority: p ? 0.7 : 1 })),
    ...dyn.filter((d) => !skip.has(d.path)).map((d) => ({ url: `${base}${d.path}`, lastModified: d.updated })),
  ];
}
