import type { MetadataRoute } from 'next';
import { api } from '@/lib/api';

interface SitemapEntry { path: string; updated?: string }

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:35001';
  const statics = ['', '/about', '/business-units', '/products', '/capabilities', '/sustainability', '/certifications', '/clients', '/news', '/media', '/downloads', '/careers', '/contact'];
  const dyn = (await api<SitemapEntry[]>('/sitemap')) || [];
  return [
    ...statics.map((p) => ({ url: `${base}${p}`, changeFrequency: 'weekly' as const, priority: p ? 0.7 : 1 })),
    ...dyn.filter((d) => !['/careers-intro'].includes(d.path)).map((d) => ({ url: `${base}${d.path}`, lastModified: d.updated })),
  ];
}
