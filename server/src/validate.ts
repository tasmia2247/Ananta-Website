import sanitizeHtml from 'sanitize-html';
import type { FieldDef, ModuleDef, Row } from './types.ts';

/** Field name → message */
export type FieldErrors = Record<string, string>;

export class ValidationError extends Error {
  declare status: number;
  declare errors: FieldErrors;
  constructor(errors: FieldErrors) {
    super('Please correct the highlighted fields.');
    this.status = 422;
    this.errors = errors;
  }
}

const EMAIL = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/;
const PHONE = /^[+()\d][\d\s()+\-./]{5,39}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const RICH_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'figure', 'figcaption'],
  allowedAttributes: { a: ['href', 'title', 'target', 'rel'], img: ['src', 'alt', 'width', 'height'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'] },
  allowedSchemes: ['https', 'http', 'mailto', 'tel'],
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  allowProtocolRelative: false,
  transformTags: {
    a: (tag, attribs) => ({ tagName: 'a', attribs: { ...attribs, ...(attribs.target === '_blank' ? { rel: 'noopener noreferrer' } : {}) } }),
  },
};

export const sanitizeRich = (html: unknown): string => sanitizeHtml(String(html || ''), RICH_OPTIONS);
export const plain = (s: unknown): string => sanitizeHtml(String(s ?? ''), { allowedTags: [], allowedAttributes: {} }).trim();

/** Accepts site-relative paths ("/about", "#top") or absolute http(s)/mailto/tel URLs. */
export function safeUrl(v: unknown): string | null {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^\/(?!\/)/.test(s) || s.startsWith('#')) return s;
  try {
    const u = new URL(s);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(u.protocol)) return s;
  } catch { /* fallthrough */ }
  return null;
}

export const slugify = (s: unknown): string => String(s || '')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120);

const BLOCK_TYPES = ['text', 'image', 'quote', 'stats', 'cta', 'columns'];

function cleanBlocks(v: unknown, errors: FieldErrors, name: string): Row[] {
  if (!Array.isArray(v)) { errors[name] = 'Invalid blocks'; return []; }
  return v.slice(0, 50).filter((b) => b && BLOCK_TYPES.includes(b.type)).map((b) => {
    const o: Row = { type: b.type };
    if (b.title) o.title = plain(b.title).slice(0, 200);
    if (b.body) o.body = sanitizeRich(b.body);
    if (b.media_id) o.media_id = Number(b.media_id) || null;
    if (b.cite) o.cite = plain(b.cite).slice(0, 200);
    if (b.cta_label) o.cta_label = plain(b.cta_label).slice(0, 60);
    if (b.cta_url) o.cta_url = safeUrl(b.cta_url) || '';
    if (Array.isArray(b.items)) o.items = b.items.slice(0, 12).map((it: Row) => ({ label: plain(it.label).slice(0, 120), value: plain(it.value).slice(0, 300) }));
    return o;
  });
}

/**
 * Validate & normalise a payload against a module definition.
 * partial=true validates only provided keys (used for updates).
 */
export function validateRecord(
  mod: ModuleDef, input: Row,
  { partial = false, canField = () => true }: { partial?: boolean; canField?: (f: FieldDef) => boolean } = {},
): Row {
  const errors: FieldErrors = {};
  const out: Row = {};
  for (const f of mod.fields) {
    if (f.readonly) continue;
    if (!(f.name in input)) {
      if (!partial && f.required && f.type !== 'slug') errors[f.name] = `${f.label} is required.`;
      continue;
    }
    if (f.perm && !canField(f)) continue; // silently ignore fields the user may not set
    let v = input[f.name];
    const empty = v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
    if (empty) {
      if (f.required) { errors[f.name] = `${f.label} is required.`; continue; }
      if (f.type === 'refs' || f.type === 'media_multi') out[f.name] = [];
      else if (f.type === 'keyvalue' || f.type === 'blocks' || f.type === 'json') out[f.name] = JSON.stringify([]);
      else if (f.type === 'bool') out[f.name] = false;
      else out[f.name] = null;
      continue;
    }
    switch (f.type) {
      case 'string': case 'text': {
        v = plain(v);
        if (f.max && v.length > f.max) errors[f.name] = `${f.label} must be at most ${f.max} characters.`;
        break;
      }
      case 'richtext': v = sanitizeRich(v); break;
      case 'slug': v = slugify(v); if (!SLUG.test(v)) errors[f.name] = 'Use lowercase letters, numbers and hyphens.'; break;
      case 'email': v = String(v).trim().toLowerCase(); if (!EMAIL.test(v) || v.length > 200) errors[f.name] = 'Enter a valid email address.'; break;
      case 'phone': v = String(v).trim(); if (!PHONE.test(v)) errors[f.name] = 'Enter a valid phone number.'; break;
      case 'url': { const s = safeUrl(v); if (s === null) errors[f.name] = 'Use a path like /about or a full https:// link.'; else v = s; break; }
      case 'int': { const n = Number(v); if (!Number.isInteger(n)) errors[f.name] = 'Must be a whole number.'; else v = n; break; }
      case 'decimal': {
        const n = Number(v);
        if (!Number.isFinite(n)) errors[f.name] = 'Must be a number.';
        else if (f.min !== undefined && n < f.min) errors[f.name] = `Must be ≥ ${f.min}.`;
        else if (f.max_value !== undefined && n > f.max_value) errors[f.name] = `Must be ≤ ${f.max_value}.`;
        v = n; break;
      }
      case 'date': if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) errors[f.name] = 'Use a valid date.'; break;
      case 'datetime': { const d = new Date(v); if (Number.isNaN(d.getTime())) errors[f.name] = 'Use a valid date and time.'; else v = d.toISOString(); break; }
      case 'bool': v = v === true || v === 'true' || v === 1 || v === '1'; break;
      case 'select': if (!f.options!.some((o) => o.value === String(v))) errors[f.name] = 'Choose one of the listed options.'; else v = String(v); break;
      case 'media': case 'document': case 'ref': { const n = Number(v); if (!Number.isInteger(n) || n < 1) errors[f.name] = 'Invalid selection.'; else v = n; break; }
      case 'refs': case 'media_multi': {
        const arr = (Array.isArray(v) ? v : [v]).map(Number);
        if (arr.some((n) => !Number.isInteger(n) || n < 1)) errors[f.name] = 'Invalid selection.';
        v = [...new Set(arr)].slice(0, 200); break;
      }
      case 'keyvalue': {
        if (!Array.isArray(v)) { errors[f.name] = 'Invalid list.'; break; }
        v = JSON.stringify(v.slice(0, 60).map((r: Row) => ({ label: plain(r.label).slice(0, 120), value: plain(r.value).slice(0, 500) })).filter((r) => r.label || r.value));
        break;
      }
      case 'blocks': v = JSON.stringify(cleanBlocks(v, errors, f.name)); break;
      case 'json': v = JSON.stringify(v); break;
      default: break;
    }
    out[f.name] = v;
  }
  // Auto-slug
  const slugField = mod.fields.find((f) => f.type === 'slug');
  if (slugField && !out[slugField.name] && !partial) {
    const src = input[mod.slugFrom!] || input[mod.titleField];
    if (src) { out[slugField.name] = slugify(src); delete errors[slugField.name]; }
    else errors[slugField.name] = 'Slug is required.';
  }
  if (Object.keys(errors).length) throw new ValidationError(errors);
  return out;
}

/** A normalised public form submission (validateEnquiry output). */
export interface EnquiryData {
  type: string;
  name: string | null;
  email: string;
  phone: string | null;
  message: string | null;
  consent: boolean;
  subject?: string | null;
  company?: string | null;
  country?: string | null;
  product_interest?: string | null;
  estimated_requirement?: string | null;
  material_category?: string | null;
  position?: string | null;
  vacancy_id?: number | null;
}

export function validateEnquiry(type: string, b: Row): EnquiryData {
  const errors: FieldErrors = {};
  const s = (k: string, max: number, req: boolean): string | null => {
    const v = plain(b[k] ?? '');
    if (req && !v) errors[k] = 'Required.';
    if (v.length > max) errors[k] = `At most ${max} characters.`;
    return v || null;
  };
  const out: EnquiryData = {
    type,
    name: s('name', 120, true),
    email: String(b.email || '').trim().toLowerCase(),
    phone: s('phone', 40, false),
    message: s('message', 5000, type !== 'career'),
    consent: b.consent === true || b.consent === 'true' || b.consent === 'on',
  };
  if (!EMAIL.test(out.email)) errors.email = 'Enter a valid email address.';
  if (out.phone && !PHONE.test(out.phone)) errors.phone = 'Enter a valid phone number.';
  if (!out.consent) errors.consent = 'Please accept so we can respond to you.';
  if (type === 'buyer') {
    out.company = s('company', 160, true); out.country = s('country', 80, true);
    out.product_interest = s('product_interest', 200, false); out.estimated_requirement = s('estimated_requirement', 200, false);
    out.subject = out.product_interest ? `Buyer enquiry: ${out.product_interest}` : 'Buyer enquiry';
  } else if (type === 'investor') {
    out.company = s('organization', 160, true); out.subject = s('subject', 200, true);
  } else if (type === 'supplier') {
    out.company = s('company', 160, true); out.material_category = s('material_category', 160, true); out.country = s('country', 80, true);
    out.subject = `Supplier: ${out.material_category || ''}`.trim();
  } else if (type === 'career') {
    out.position = s('position', 160, true); out.subject = `Application: ${out.position || ''}`;
    out.vacancy_id = Number(b.vacancy_id) || null;
  } else {
    out.subject = s('subject', 200, true);
  }
  if (Object.keys(errors).length) throw new ValidationError(errors);
  return out;
}
