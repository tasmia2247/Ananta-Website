import Link from 'next/link';
import { api, pageMeta } from '@/lib/api';
import Stage from '@/components/three/LazyStage';
import { Search as SearchIcon } from '@/components/Icons';
import type { PageProps } from '@/lib/types';

interface SearchHit { [field: string]: any }

export async function generateMetadata() { return pageMeta({ title: 'Search', description: 'Search Ananta Companies: products, business units, news and policies.', path: '/search', noindex: true }); }

export default async function Search({ searchParams }: PageProps) {
  const sp = await searchParams;
  const q = typeof sp?.q === 'string' ? sp.q.slice(0, 80) : '';
  const data = q.length >= 2 ? await api(`/search?q=${encodeURIComponent(q)}`, { revalidate: 30 }) : null;
  const results = data?.results || [];
  return (
    <>
      <section className="phero" data-tone="dark">
        <Stage scene="thread" className="phero-canvas" />
        <div className="wrap">
          <h1 className="eyebrow">Search</h1>
          <form action="/search" role="search" className="search-box">
            <SearchIcon size={34} />
            <input name="q" defaultValue={q} placeholder="What are you looking for?" aria-label="Search the site" autoFocus maxLength={80} />
          </form>
        </div>
      </section>
      <section className="sec white" data-tone="light"><div className="wrap" style={{ maxWidth: 1000 }}>
        {q && <p className="muted">{results.length} result{results.length === 1 ? '' : 's'} for “{q}”</p>}
        {!q && <p className="muted">Search products, business units, news and policies.</p>}
        {results.length > 0 && <ul className="list-rows">
          {results.map((r: SearchHit, i: number) => (
            <li key={i} style={{ display: 'block' }}>
              <Link href={r.url} style={{ display: 'block' }}>
                <span className="news-meta">{r.type}</span>
                <strong className="h4" style={{ display: 'block' }}>{r.title}</strong>
                {r.summary && <span className="muted" style={{ fontSize: 15 }}>{r.summary}</span>}
              </Link>
            </li>
          ))}
        </ul>}
        {q && !results.length && <p className="empty">Nothing matched. Try a product, a business unit or a topic such as “washing”.</p>}
      </div></section>
    </>
  );
}
