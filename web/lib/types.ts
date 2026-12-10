// Shapes returned by the CMS public API (server/src/routes/public.js).

export type Settings = Record<string, any>;

export interface MenuItem {
  id: number;
  label: string;
  url: string;
  description?: string;
  newTab?: boolean;
  children: MenuItem[];
}

export interface Media {
  id: number;
  url: string;
  kind: string;
  mime: string;
  width: number | null;
  height: number | null;
  alt: string | null;
  caption: string | null;
  variants: Record<string, any> | null;
  /** Most common colours first, as '#rrggbb'. */
  palette: string[] | null;
}

/** A linked record as the API expands it (category_items, business_unit_items, …). */
export interface RefItem {
  id: number;
  title: string;
  slug: string;
}

/** Fields every CMS record has. */
export interface Entry {
  id: number;
  status: 'draft' | 'published' | 'archived' | string;
  sort_order: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  slug?: string;
  [field: string]: any;
}

export interface Product extends Entry {
  name: string;
  slug: string;
  /** "<Fabric> <garment>", e.g. "Denim shirt", "Woven pant". */
  product_type: string | null;
  materials: string | null;
  summary: string | null;
  category_ids: number[];
  category_items?: RefItem[];
  business_unit_ids: number[];
  business_unit_items?: RefItem[];
  media_id: number | null;
  media?: Media | null;
  gallery: Media[];
  featured: boolean;
}

export interface Site {
  settings: Settings;
  menus: Record<string, MenuItem[]>;
  offices: Entry[];
  legal: Entry[];
  /** Page hero photos keyed by page (settings "pagehero.<page>"). */
  heroes?: Record<string, Media | null>;
}

/** /item/:module/:key — the record plus related records (related.more for news and products). */
export interface ItemResult<T = Entry> {
  item: T & { preview?: boolean };
  related: { more?: T[]; [group: string]: any };
}

export interface ListResult<T = Entry> {
  items: T[];
  total: number;
  page?: number;
  limit?: number;
}

/** Query-string values as pages read them (repeated keys are not used on this site). */
export type Query = Record<string, string | undefined>;

/** Props Next passes to a page or generateMetadata (both are promises in Next 15). */
export interface PageProps<P extends Record<string, string> = Record<string, never>> {
  params: Promise<P>;
  searchParams: Promise<Query>;
}
