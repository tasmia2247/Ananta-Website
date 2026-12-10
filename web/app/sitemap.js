import { api } from '@/lib/api';

export default async function sitemap() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:35001';
  const statics = ['', '/about', '/business-units', '/products', '/capabilities', '/sustainability', '/certifications', '/clients', '/news', '/media', '/downloads', '/careers', '/contact'];
  const dyn = (await api('/sitemap')) || [];
  return [
    ...statics.map((p) => ({ url: `${base}${p}`, changeFrequency: 'weekly', priority: p ? 0.7 : 1 })),
    ...dyn.filter((d) => !['/careers-intro'].includes(d.path)).map((d) => ({ url: `${base}${d.path}`, lastModified: d.updated })),
  ];
}
