// CMS rich text is sanitized server-side (sanitize-html) before it is stored.
export default function RichContent({ html, className = '' }: { html?: string | null; className?: string }) {
  if (!html) return null;
  return <div className={`rich ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
export const stripHtml = (s: string | null | undefined = '') => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim();
export const fmtDate = (d: string | number | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d).toLocaleDateString('en-GB', opts) : '');
