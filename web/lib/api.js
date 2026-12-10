import 'server-only';
import { cache } from 'react';

const API = process.env.API_URL || 'http://localhost:3500';

/**
 * Server-side fetch from the CMS public API. Every response is tagged "cms" so a
 * single publish in the admin panel refreshes the whole site (see /api/revalidate).
 */
export async function api(path, { preview, revalidate = 120 } = {}) {
  const url = `${API}/api/public${path}`;
  try {
    const res = await fetch(url, preview ? { cache: 'no-store' } : { next: { revalidate, tags: ['cms'] } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.json();
  } catch (e) {
    console.error(`[cms] ${path} failed: ${e.message}`);
    return null;
  }
}

export const getSite = cache(async () => (await api('/site')) || { settings: {}, menus: {}, offices: [], legal: [] });
export const getList = (module, query = {}) => {
  const s = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  return api(`/list/${module}${s ? `?${s}` : ''}`).then((r) => r || { items: [], total: 0 });
};
export const getItem = (module, key, preview) => api(`/item/${module}/${encodeURIComponent(key)}${preview ? `?preview=${encodeURIComponent(preview)}` : ''}`, { preview });

export async function pageMeta({ title, description, image, path, canonical, noindex }) {
  const { settings } = await getSite();
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:35001';
  // the root layout's title template appends the site name
  const t = title || settings['seo.default_title'];
  const d = description || settings['seo.default_description'];
  return {
    title: title ? t : { absolute: t },
    description: d,
    metadataBase: new URL(site),
    alternates: { canonical: canonical || path || '/' },
    openGraph: { title: t, description: d, url: path || '/', siteName: settings['site.name'] || 'Ananta Companies', type: 'website', images: image ? [{ url: image }] : undefined },
    twitter: { card: 'summary_large_image', title: t, description: d },
    robots: noindex || !settings['seo.allow_indexing'] ? { index: false, follow: true } : { index: true, follow: true },
  };
}
