import { NextResponse, type NextRequest } from 'next/server';

interface Redirect { from_path: string; to_path: string; status_code: number | string }

// Legacy URLs (e.g. /news.php?news_id=12) are redirected using the CMS redirect table.
const API = process.env.API_URL || 'http://localhost:3500';
let cache: { at: number; map: Map<string, Redirect> } = { at: 0, map: new Map() };

async function redirects() {
  if (Date.now() - cache.at < 60_000) return cache.map;
  try {
    const res = await fetch(`${API}/api/public/redirects`, { cache: 'no-store' });
    if (res.ok) {
      const rows: Redirect[] = await res.json();
      cache = { at: Date.now(), map: new Map(rows.map((r) => [r.from_path.toLowerCase(), r])) };
    }
  } catch { cache.at = Date.now() - 50_000; }
  return cache.map;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const map = await redirects();
  const hit = map.get(`${pathname}${search}`.toLowerCase()) || map.get(pathname.toLowerCase());
  if (!hit) return NextResponse.next();
  const to = hit.to_path.startsWith('/') ? new URL(hit.to_path, req.url) : new URL(hit.to_path);
  return NextResponse.redirect(to, Number(hit.status_code) || 301);
}

export const config = {
  matcher: ['/((?!_next/|api/|uploads/|favicon|icon|robots.txt|sitemap.xml).*)'],
};
