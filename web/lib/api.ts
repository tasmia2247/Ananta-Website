import 'server-only';
import { cache } from 'react';
import type { Metadata } from 'next';
import type { Entry, ItemResult, ListResult, Site } from './types';

const API = process.env.API_URL || 'http://localhost:3500';

interface ApiOptions {
  /** Preview token: bypasses the cache. */
  preview?: string | boolean | null;
  /** Seconds before Next refetches. */
  revalidate?: number;
}

/**
 * Server-side fetch from the CMS public API. Every response is tagged "cms" so a
 * single publish in the admin panel refreshes the whole site (see /api/revalidate).
 */
export async function api<T = any>(path: string, { preview, revalidate = 120 }: ApiOptions = {}): Promise<T | null> {
  const url = `${API}/api/public${path}`;
  try {
    const res = await fetch(url, preview ? { cache: 'no-store' } : { next: { revalidate, tags: ['cms'] } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    console.error(`[cms] ${path} failed: ${(e as Error).message}`);
    return null;
  }
}

export const getSite = cache(async (): Promise<Site> => (await api<Site>('/site')) || { settings: {}, menus: {}, offices: [], legal: [] });

export const getList = <T = Entry>(module: string, query: Record<string, string | number | boolean | null | undefined> = {}): Promise<ListResult<T>> => {
  const s = new URLSearchParams(
    Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)]),
  ).toString();
  return api<ListResult<T>>(`/list/${module}${s ? `?${s}` : ''}`).then((r) => r || { items: [], total: 0 });
};

export const getItem = <T = Entry>(module: string, key: string | number, preview?: string | null): Promise<ItemResult<T> | null> =>
  api<ItemResult<T>>(`/item/${module}/${encodeURIComponent(key)}${preview ? `?preview=${encodeURIComponent(preview)}` : ''}`, { preview });

interface PageMetaInput {
  title?: string | null;
  description?: string | null;
  image?: string | null;
  path?: string;
  canonical?: string;
  noindex?: boolean;
}

export async function pageMeta({ title, description, image, path, canonical, noindex }: PageMetaInput): Promise<Metadata> {
  const { settings } = await getSite();
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:35001';
  // the root layout's title template appends the site name
  const t: string = title || settings['seo.default_title'];
  const d: string = description || settings['seo.default_description'];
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
