/**
 * Splits a rich-text page body into story chapters.
 * Each <h3> starts a titled chapter; paragraphs before the first <h3> each become their own chapter.
 * For every chapter we pick a headline figure (a year, a percentage or a large number) and a short label.
 */

export interface Figure {
  value: string | null;
  kind?: 'year';
  suffix?: string;
  glyph?: string;
}

export interface Chapter {
  n: number;
  title: string;
  lede: string;
  rest: string;
  fig: Figure;
  label: string;
}

interface Topic { re: RegExp; title?: string; label?: string; pref?: 'num' }

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"');
const text = (html: unknown) => decode(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// Known topics → title / label. Anything else falls back to the heading or "Chapter n".
const TOPICS: Topic[] = [
  { re: /elephant road|started its voyage/i, title: 'Where it began', label: 'Founded on Elephant Road, Dhaka' },
  { re: /ashulia/i, title: 'Room to grow', label: 'Moved to Ashulia' },
  { re: /machines|production capacity/i, title: 'Built for scale', label: 'Modern machines on the floor' },
  { re: /export oriented|bgmea/i, title: 'Made for export', label: 'Export-oriented woven RMG' },
  { re: /workforce|ananta family/i, pref: 'num', label: 'People in the Ananta family' },
  { re: /commitment to the employees|wage and benefit/i, label: 'Free health, hygiene and education programmes' },
];

function figure(t: string, pref?: Topic['pref']): Figure {
  if (pref === 'num') { const b = t.match(/\b(\d{1,3}(?:,\d{3})+|\d{5,})\b/); if (b) return { value: b[1].replace(/,/g, '') }; }
  const y = t.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
  if (y) return { value: y[1], kind: 'year' };
  const pct = t.match(/\b(\d{1,3})\s?%/);
  if (pct) return { value: pct[1], suffix: '%' };
  const big = t.match(/\b(\d{1,3}(?:,\d{3})+|\d{4,})\b/);
  if (big) return { value: big[1].replace(/,/g, '') };
  return { value: null, glyph: '∞' };
}

function sentences(html: string): [string, string] {
  const t = text(html);
  const m = t.match(/^(.+?[.!?])\s+(?=[A-Z“"])/);
  return m ? [m[1], t.slice(m[0].length)] : [t, ''];
}

export function toChapters(html: string | null | undefined): Chapter[] {
  if (!html) return [];
  const parts = String(html).split(/(<h3[^>]*>[\s\S]*?<\/h3>)/i).filter((s) => s.trim());
  const raw: { heading: string | null; html: string }[] = [];
  let heading: string | null = null;
  for (const part of parts) {
    const h = part.match(/^<h3[^>]*>([\s\S]*?)<\/h3>$/i);
    if (h) { heading = text(h[1]); continue; }
    if (heading) { raw.push({ heading, html: part.trim() }); heading = null; continue; }
    for (const p of part.match(/<p[\s\S]*?<\/p>/gi) || [part]) if (text(p)) raw.push({ heading: null, html: p });
  }
  if (heading) raw.push({ heading, html: '' });
  return raw.map((c, i) => {
    const t = text(c.html);
    const topic: Partial<Topic> = TOPICS.find((x) => x.re.test(`${c.heading || ''} ${t}`)) || {};
    const title = c.heading || topic.title || `Chapter ${i + 1}`;
    const [lede, rest] = sentences(c.html);
    return { n: i + 1, title, lede, rest, fig: figure(t, topic.pref), label: topic.label || title };
  });
}
