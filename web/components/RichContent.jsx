// CMS rich text is sanitized server-side (sanitize-html) before it is stored.
export default function RichContent({ html, className = '' }) {
  if (!html) return null;
  return <div className={`rich ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
export const stripHtml = (s = '') => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim();
export const fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d).toLocaleDateString('en-GB', opts) : '');
