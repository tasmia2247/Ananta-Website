// Seeds roles, the first super-admin, settings, navigation and the content
// migrated from the current ananta.com.bd (server/seed/content.json + assets).
//   npm run seed            → seeds only what is missing
//   npm run seed -- --reset → wipes content + media first (keeps users/audit)
import fs from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import { config, ROOT } from './config.ts';
import { many, one, q, pool } from './db.ts';
import { MODULE_MAP, MODULES } from './modules.ts';
import { storeFile } from './routes/media.ts';
import { upsertSetting } from './settings.ts';
import { sanitizeRich, slugify } from './validate.ts';
import { tempPassword } from './security.ts';
import type { Row, SettingDef } from './types.ts';

/** The legacy-site scrape in seed/content.json (loose, untyped JSON). */
type SeedContent = Record<string, any>;

const SEED = path.join(ROOT, 'seed');
const RESET = process.argv.includes('--reset');
const now = new Date();
const plusDays = (d: number): string => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

// ── Roles ──────────────────────────────────────────────────────────────────
const ALL = ['view', 'create', 'edit', 'publish', 'delete', 'export', 'approve'];
const ROLES = [
  { name: 'super_admin', label: 'Super administrator', description: 'Full access including users, roles, settings and security.', permissions: { __all: true } },
  { name: 'admin', label: 'Administrator', description: 'Manages all content, media, enquiries and users (not super admins). No investor authoring.',
    permissions: { '*': ALL, media: ALL, enquiries: ALL, users: ['view', 'create', 'edit'], roles: ['view'], audit: ['view', 'export'], settings: ['view', 'edit'], investor_contents: ['view'] } },
  { name: 'publisher', label: 'Publisher', description: 'Creates, edits and publishes content. Cannot approve KPIs or delete.',
    permissions: { '*': ['view', 'create', 'edit', 'publish', 'export'], media: ['view', 'create', 'edit'] } },
  { name: 'editor', label: 'Content editor', description: 'Writes drafts and submits them for review.',
    permissions: { '*': ['view', 'create', 'edit'], media: ['view', 'create', 'edit'] } },
  { name: 'investor_officer', label: 'Investor relations officer', description: 'Restricted authoring and approval of investor content.',
    permissions: { investor_contents: ALL, download_documents: ['view', 'create', 'edit', 'publish'], media: ['view', 'create'], enquiries: ['view', 'edit'] } },
  { name: 'enquiry_officer', label: 'Enquiry officer', description: 'Handles the enquiry inbox.',
    permissions: { enquiries: ['view', 'edit', 'export'] } },
  { name: 'viewer', label: 'Viewer', description: 'Read-only access to content.', permissions: { '*': ['view'], media: ['view'] } },
];

// ── Settings ───────────────────────────────────────────────────────────────
const SETTINGS = (c: SeedContent): SettingDef[] => [
  { key: 'pagehero.about', grp: 'pages', label: 'Header photo: About', type: 'media', value: 329, sort: 1 },
  { key: 'pagehero.business_units', grp: 'pages', label: 'Header photo: Business units', type: 'media', value: 330, sort: 2 },
  { key: 'pagehero.products', grp: 'pages', label: 'Header photo: Products', type: 'media', value: 331, sort: 3 },
  { key: 'pagehero.capabilities', grp: 'pages', label: 'Header photo: Capabilities', type: 'media', value: 332, sort: 4 },
  { key: 'pagehero.sustainability', grp: 'pages', label: 'Header photo: Sustainability', type: 'media', value: 333, sort: 5 },
  { key: 'pagehero.news', grp: 'pages', label: 'Header photo: News', type: 'media', value: 334, sort: 6 },
  { key: 'pagehero.careers', grp: 'pages', label: 'Header photo: Careers', type: 'media', value: 335, sort: 7 },
  { key: 'pagehero.contact', grp: 'pages', label: 'Header photo: Contact', type: 'media', value: 336, sort: 8 },
  { key: 'pagehero.certifications', grp: 'pages', label: 'Header photo: Certifications & awards', type: 'media', value: 337, sort: 9 },
  { key: 'pagehero.clients', grp: 'pages', label: 'Header photo: Clients', type: 'media', value: 338, sort: 10 },
  { key: 'pagehero.downloads', grp: 'pages', label: 'Header photo: Downloads', type: 'media', value: 339, sort: 11 },
  { key: 'pagehero.media', grp: 'pages', label: 'Header photo: Media centre', type: 'media', value: 340, sort: 12 },
  { key: 'pagehero.investors', grp: 'pages', label: 'Header photo: Investors', type: 'media', value: null, sort: 13 },
  { key: 'pagehero.pages', grp: 'pages', label: 'Header photo: Other pages (legal, policies, custom pages)', type: 'media', value: 341, sort: 14 },
  { key: 'site.name', grp: 'site', label: 'Site name', value: 'Ananta Companies', sort: 1 },
  { key: 'site.tagline', grp: 'site', label: 'Tagline', value: 'Denim & woven apparel · Bangladesh · Since 1992', sort: 2 },
  { key: 'site.announcement', grp: 'site', label: 'Top announcement strip (items separated by |)', type: 'text', value: 'Est. 1992 · Dhaka, Bangladesh|Denim & woven apparel|Made for leading brands in Europe & North America|LEED-certified factories|From sample to shipment, under one roof', sort: 3 },
  { key: 'site.logo_media', grp: 'site', label: 'Logo (optional upload; the vector logo is used when empty)', type: 'media', value: null, sort: 3 },
  { key: 'site.founded', grp: 'site', label: 'Year founded', type: 'number', value: 1992, sort: 4 },
  { key: 'contact.email', grp: 'contact', label: 'Official email', type: 'email', value: 'info@ananta.com.bd', sort: 1 },
  { key: 'contact.phone', grp: 'contact', label: 'Phone', value: '(+880) 9611686013-18', sort: 2 },
  { key: 'contact.hotline', grp: 'contact', label: 'Hotline', value: '+8801713199799', sort: 3 },
  { key: 'contact.hours', grp: 'contact', label: 'Business hours', value: c.extras?.business_hours || '', sort: 4 },
  { key: 'contact.map_embed', grp: 'contact', label: 'Google Maps embed URL', type: 'url', value: c.extras?.map_embed_url || '', sort: 5 },
  { key: 'social.facebook', grp: 'social', label: 'Facebook', type: 'url', value: 'https://www.facebook.com/AnantaGroupOfCompanies', sort: 1 },
  { key: 'social.linkedin', grp: 'social', label: 'LinkedIn', type: 'url', value: 'https://www.linkedin.com/company-beta/10244912/', sort: 2 },
  { key: 'social.youtube', grp: 'social', label: 'YouTube', type: 'url', value: '', sort: 3 },
  { key: 'seo.default_title', grp: 'seo', label: 'Default SEO title', value: 'Ananta Companies — Denim & Woven Apparel Manufacturer in Bangladesh', sort: 1 },
  { key: 'seo.default_description', grp: 'seo', label: 'Default meta description', value: 'Since 1992, Ananta Companies has manufactured denim and woven apparel in Bangladesh for leading global brands.', sort: 2 },
  { key: 'seo.og_image', grp: 'seo', label: 'Default social image', type: 'media', value: null, sort: 3 },
  { key: 'seo.allow_indexing', grp: 'seo', label: 'Allow search engines to index the site', type: 'bool', value: false, help: 'Keep off on development/staging.', sort: 4 },
  { key: 'hero.autoplay_ms', grp: 'hero', label: 'Autoplay interval (ms)', type: 'number', value: 7000, sort: 1 },
  { key: 'hero.transition_ms', grp: 'hero', label: 'Transition duration (ms)', type: 'number', value: 1200, sort: 2 },
  { key: 'hero.fallback_title', grp: 'hero', label: 'Fallback headline (no active slides)', value: 'Infinite craft. Global reach.', sort: 3 },
  { key: 'hero.fallback_subtitle', grp: 'hero', label: 'Fallback supporting text', value: 'Denim and woven apparel, made in Bangladesh since 1992.', sort: 4 },
  { key: 'hero.fallback_cta_label', grp: 'hero', label: 'Fallback CTA label', value: 'Discover Ananta', sort: 5 },
  { key: 'hero.fallback_cta_url', grp: 'hero', label: 'Fallback CTA URL', type: 'url', value: '/about', sort: 6 },
  { key: 'home.intro_eyebrow', grp: 'home', label: 'Intro eyebrow', value: 'Since 1992', sort: 1 },
  { key: 'home.intro_title', grp: 'home', label: 'Intro headline', value: '“Ananta” means infinite.', sort: 2 },
  { key: 'home.intro_body', grp: 'home', label: 'Intro text', type: 'text', value: c.about.intro[0].replace(/^1992,/, 'In 1992,'), sort: 3 },
  { key: 'home.stats_title', grp: 'home', label: 'Statistics heading', value: 'Scale, measured honestly.', sort: 4 },
  { key: 'home.units_title', grp: 'home', label: 'Business units heading', value: 'Six specialised companies. One standard.', sort: 5 },
  { key: 'home.units_body', grp: 'home', label: 'Business units text', type: 'text', value: 'Four cut-to-pack woven apparel plants, a dedicated garment washing plant and a marketing office in Texas. Choose a company to see how it works.', sort: 6 },
  { key: 'home.process_title', grp: 'home', label: 'Process heading', value: 'From sample to shipment, under one roof.', sort: 7 },
  { key: 'home.products_title', grp: 'home', label: 'Products heading', value: 'What we make', sort: 8 },
  { key: 'home.clients_title', grp: 'home', label: 'Clients heading', value: 'Trusted by global brands', sort: 9 },
  { key: 'home.sustain_title', grp: 'home', label: 'Sustainability heading', value: 'Responsibility is part of the fabric.', sort: 10 },
  { key: 'home.sustain_body', grp: 'home', label: 'Sustainability text', type: 'text', value: 'LEED-certified buildings, structural and fire safety recognised by ACCORD, women-empowerment programmes and decades of community work.', sort: 11 },
  { key: 'home.news_title', grp: 'home', label: 'News heading', value: 'Latest from Ananta', sort: 12 },
  { key: 'home.cta_title', grp: 'home', label: 'Closing call-to-action heading', value: 'Visit our factories. See the craft first-hand.', sort: 13 },
  { key: 'home.cta_body', grp: 'home', label: 'Closing call-to-action text', type: 'text', value: 'We welcome prospective customers to visit and evaluate our factories in person.', sort: 14 },
  { key: 'home.hero_image', grp: 'home', label: 'Hero background photo (cursor-reactive 3D)', type: 'media', value: null, sort: 15 },
  { key: 'home.products_body', grp: 'home', label: 'Products text', type: 'text', value: 'Denim and woven pants, shirts, jackets, shorts and overalls, developed with your design team and made to your standard.', sort: 16 },
  { key: 'home.capabilities_body', grp: 'home', label: 'Capabilities banner text', type: 'text', value: 'Sample development, CAD, sourcing, cutting, sewing, washing, finishing and shipping, managed under one roof by one team.', sort: 17 },
  { key: 'home.showcase_denim_image', grp: 'home', label: 'What we make: extra denim photo (card 3)', type: 'media', value: null, sort: 17 },
  { key: 'home.showcase_woven_image', grp: 'home', label: 'What we make: extra woven photo (card 4)', type: 'media', value: null, sort: 17 },
  { key: 'home.capabilities_image', grp: 'home', label: 'Capabilities banner photo (leave empty for the 3D woven fabric)', type: 'media', value: 328, sort: 18 },
  { key: 'home.journey_title', grp: 'home', label: 'Production journey heading', value: 'The production journey', sort: 19 },
  { key: 'home.facilities_title', grp: 'home', label: 'Facilities heading', value: 'Inside our factories', sort: 20 },
  { key: 'home.sustain_image', grp: 'home', label: 'Sustainability banner photo (leave empty for the 3D globe)', type: 'media', value: 327, sort: 21 },
  { key: 'home.hero_panel_1', grp: 'home', label: 'Hero photo panel 1 of 4 (editorial portrait; the four panels replace the 3D globe)', type: 'media', value: 316, sort: 22 },
  { key: 'home.hero_panel_1_b', grp: 'home', label: 'Hero panel 1: photo it changes to (B)', type: 'media', value: 321, sort: 22 },
  { key: 'home.hero_panel_1_c', grp: 'home', label: 'Hero panel 1: photo it changes to (C)', type: 'media', value: 324, sort: 22 },
  { key: 'home.hero_panel_2', grp: 'home', label: 'Hero photo panel 2 of 4 (editorial portrait; the four panels replace the 3D globe)', type: 'media', value: 317, sort: 23 },
  { key: 'home.hero_panel_2_b', grp: 'home', label: 'Hero panel 2: photo it changes to (B)', type: 'media', value: 322, sort: 23 },
  { key: 'home.hero_panel_2_c', grp: 'home', label: 'Hero panel 2: photo it changes to (C)', type: 'media', value: null, sort: 23 },
  { key: 'home.hero_panel_3', grp: 'home', label: 'Hero photo panel 3 of 4 (editorial portrait; the four panels replace the 3D globe)', type: 'media', value: 318, sort: 24 },
  { key: 'home.hero_panel_3_b', grp: 'home', label: 'Hero panel 3: photo it changes to (B)', type: 'media', value: 320, sort: 24 },
  { key: 'home.hero_panel_3_c', grp: 'home', label: 'Hero panel 3: photo it changes to (C)', type: 'media', value: null, sort: 24 },
  { key: 'home.hero_panel_4', grp: 'home', label: 'Hero photo panel 4 of 4 (editorial portrait; the four panels replace the 3D globe)', type: 'media', value: 319, sort: 25 },
  { key: 'home.hero_panel_4_b', grp: 'home', label: 'Hero panel 4: photo it changes to (B)', type: 'media', value: 323, sort: 25 },
  { key: 'home.hero_panel_4_c', grp: 'home', label: 'Hero panel 4: photo it changes to (C)', type: 'media', value: 325, sort: 25 },
  { key: 'home.hero_slide_1', grp: 'home', label: 'Hero background slide 1 of 8 (zooms, then changes; 16:9, subject on the right)', type: 'media', value: null, sort: 31 },
  { key: 'home.hero_slide_2', grp: 'home', label: 'Hero background slide 2 of 8 (zooms, then changes; 16:9, subject on the right)', type: 'media', value: null, sort: 32 },
  { key: 'home.hero_slide_3', grp: 'home', label: 'Hero background slide 3 of 8 (zooms, then changes; 16:9, subject on the right)', type: 'media', value: null, sort: 33 },
  { key: 'home.hero_slide_4', grp: 'home', label: 'Hero background slide 4 of 8 (zooms, then changes; 16:9, subject on the right)', type: 'media', value: null, sort: 34 },
  { key: 'home.hero_slide_5', grp: 'home', label: 'Hero background slide 5 of 8 (zooms, then changes; 16:9, subject on the right)', type: 'media', value: null, sort: 35 },
  { key: 'home.hero_slide_6', grp: 'home', label: 'Hero background slide 6 of 8 (zooms, then changes; 16:9, subject on the right)', type: 'media', value: null, sort: 36 },
  { key: 'home.hero_slide_7', grp: 'home', label: 'Hero background slide 7 of 8 (zooms, then changes; 16:9, subject on the right)', type: 'media', value: null, sort: 37 },
  { key: 'home.hero_slide_8', grp: 'home', label: 'Hero background slide 8 of 8 (zooms, then changes; 16:9, subject on the right)', type: 'media', value: null, sort: 38 },
  { key: 'home.cta_image', grp: 'home', label: 'Factory visit banner photo (leave empty for the 3D woven fabric)', type: 'media', value: 326, sort: 26 },
  { key: 'modules.careers_enabled', grp: 'modules', label: 'Careers module enabled', type: 'bool', value: true, sort: 1 },
  { key: 'modules.investor_enabled', grp: 'modules', label: 'Investor section enabled (only after approved content exists)', type: 'bool', value: false, sort: 2 },
  { key: 'modules.search_enabled', grp: 'modules', label: 'Site search enabled', type: 'bool', value: true, sort: 3 },
  { key: 'forms.notify_email', grp: 'forms', label: 'Default enquiry recipient', type: 'email', value: 'info@ananta.com.bd', sort: 1 },
  { key: 'forms.notify_buyer', grp: 'forms', label: 'Buyer enquiry recipient', type: 'email', value: '', sort: 2 },
  { key: 'forms.notify_investor', grp: 'forms', label: 'Investor enquiry recipient', type: 'email', value: '', sort: 3 },
  { key: 'forms.notify_supplier', grp: 'forms', label: 'Supplier enquiry recipient', type: 'email', value: '', sort: 4 },
  { key: 'forms.notify_career', grp: 'forms', label: 'Career application recipient', type: 'email', value: '', sort: 5 },
  { key: 'forms.ack_enabled', grp: 'forms', label: 'Send acknowledgement email to sender', type: 'bool', value: true, sort: 6 },
  { key: 'security.mfa_required_roles', grp: 'security', label: 'Roles that must use two-factor authentication', type: 'list', value: [], sensitive: true, sort: 1 },
];

// ── Helpers ────────────────────────────────────────────────────────────────
const esc = (s: unknown): string => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Converts the migration's light markdown ("## ", "- ", "a | b") into HTML. */
function md(lines: string | string[] | undefined): string {
  const out: string[] = []; let list: string[] | null = null; let table: string[][] | null = null;
  const flush = () => { if (list) { out.push(`<ul>${list.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`); list = null; } if (table) { out.push(`<table><tbody>${table.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); table = null; } };
  for (const raw of ([] as string[]).concat(lines || [])) {
    for (const line of String(raw).split('\n')) {
      const l = line.trim();
      if (!l) continue;
      if (l.startsWith('## ')) { flush(); out.push(`<h3>${esc(l.slice(3))}</h3>`); } else if (/^[-•]\s+/.test(l)) { if (table) flush(); (list ||= []).push(l.replace(/^[-•]\s+/, '')); } else if (l.includes(' | ')) { if (list) flush(); (table ||= []).push(l.split(' | ')); } else { flush(); out.push(`<p>${esc(l)}</p>`); }
    }
  }
  flush();
  return sanitizeRich(out.join('\n'));
}
const paras = (s: unknown): string => sanitizeRich(String(s || '').split(/\n{2,}/).map((p) => `<p>${esc(p.trim())}</p>`).join(''));
/** Shorten to `max` characters at a word boundary (adds "…" when cut), so titles and descriptions never end mid-word. */
const clip = (s: string, max: number): string => { if (s.length <= max) return s; const cut = s.slice(0, max - 1); const sp = cut.lastIndexOf(' '); return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:–-]+$/, '')}…`; };
const firstSentence = (s: unknown, max = 300): string => { const t = String(s || '').replace(/\s+/g, ' ').trim(); const m = t.match(/^(.{40,}?[.!?])\s/); return clip(m ? m[1] : t, max); };
const toInt = (s: unknown): number | null => { const m = String(s ?? '').replace(/,/g, '').match(/\d+/); return m ? Number(m[0]) : null; };

async function insert(key: string, data: Row, status = 'published'): Promise<Row> {
  const mod = MODULE_MAP[key];
  const row: Row = { status, created_at: now, updated_at: now, ...(status === 'published' ? { published_at: now } : {}), ...data };
  for (const f of mod.fields) if (['keyvalue', 'blocks', 'json'].includes(f.type) && row[f.name] !== undefined) row[f.name] = JSON.stringify(row[f.name]);
  const cols = Object.keys(row);
  return one(`INSERT INTO "${mod.table}" (${cols.map((c) => `"${c}"`).join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(row)) as Promise<Row>; // INSERT … RETURNING always yields a row
}

const mediaCache = new Map<string, number | null>();
async function media(rel: string | null | undefined, { category, title, alt }: { category?: string; title?: string; alt?: string } = {}): Promise<number | null> {
  if (!rel) return null;
  if (mediaCache.has(rel)) return mediaCache.get(rel) as number | null;
  try {
    const buf = await fs.readFile(path.join(SEED, rel));
    const row = await storeFile(buf, path.basename(rel), { category: category || rel.split('/')[1], title, alt });
    mediaCache.set(rel, row.id);
    return row.id;
  } catch (e) {
    console.warn(`  ! media ${rel}: ${(e as Error).message}`);
    mediaCache.set(rel, null);
    return null;
  }
}

// ── Main ───────────────────────────────────────────────────────────────────
async function reset() {
  const owner = new pg.Client({ connectionString: config.migrateDatabaseUrl, options: '-c search_path=app' });
  await owner.connect();
  const tables = [...MODULES.map((m) => `"${m.table}"`), 'media_assets', 'revisions', 'site_settings', 'enquiry_events', 'enquiries', 'email_outbox', 'download_events'];
  await owner.query(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`);
  await owner.end();
  await fs.rm(path.join(config.uploadDir, 'public'), { recursive: true, force: true });
  console.log('✔ Content, media and settings cleared.');
}

async function seedRoles() {
  for (const r of ROLES) {
    await q(`INSERT INTO roles (name, label, description, permissions, is_system) VALUES ($1,$2,$3,$4,true)
      ON CONFLICT (name) DO UPDATE SET label=EXCLUDED.label, description=EXCLUDED.description, permissions=EXCLUDED.permissions, is_system=true`,
    [r.name, r.label, r.description, JSON.stringify(r.permissions)]);
  }
  const has = (await one<{ n: number }>('SELECT count(*)::int n FROM users'))!;
  if (has.n) return;
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@ananta.com.bd').toLowerCase();
  const pass = tempPassword();
  const role = (await one<{ id: number }>(`SELECT id FROM roles WHERE name='super_admin'`))!;
  await q('INSERT INTO users (name, email, password_hash, role_id, must_change_password) VALUES ($1,$2,$3,$4,true)',
    ['Super Administrator', email, await bcrypt.hash(pass, 12), role.id]);
  const file = path.resolve(ROOT, '..', '.data', 'admin-credentials.txt');
  await fs.writeFile(file, `Ananta admin panel – first sign-in\nURL: ${config.adminUrl}\nEmail: ${email}\nTemporary password: ${pass}\n\nYou will be asked to choose a new password and set up two-factor authentication.\nDelete this file after your first sign-in.\n`);
  console.log(`✔ First super-admin created. Credentials written to ${file}`);
}

async function seedContent(c: SeedContent): Promise<void> {
  const exists = (await one<{ n: number }>('SELECT count(*)::int n FROM business_units'))!;
  if (exists.n) { console.log('• Content already present – skipping (use --reset to reseed).'); return; }

  // Brand assets
  const logoId = await media('assets/brand/ananta_logo.png', { category: 'brand', title: 'Ananta logo (original PNG)', alt: 'Ananta Companies logo' });

  // Business units
  console.log('• Business units');
  const unitType: Record<string, string> = { AGL: 'rmg', AJL: 'rmg', ABM: 'rmg', PWPL: 'washing', ALCL: 'leather', BIMPEX: 'overseas' };
  const unitTag: Record<string, string> = {
    AGL: 'Nine production floors of 42,000 sq ft each, on eight acres at Ashulia.',
    AJL: 'Denim and woven bottoms from Tongi.', PWPL: 'Industrial garment washing for the group.',
    ALCL: 'Full-grain leather bags and small leather goods.', ABM: 'Woven apparel from Konabari, Gazipur.', BIMPEX: 'Sourcing and buyer liaison in Richardson, Texas.',
  };
  const units: Record<string, Row> = {};
  let i = 0;
  for (const u of c.business_units) {
    i += 10;
    const short = u.short_name || u.name;
    const misc: Record<string, string | null> = { AGL: 'assets/slider/agl.jpg', PWPL: null };
    units[short] = await insert('business_units', {
      name: u.name.replace(' (ALCL)', ''), legal_name: u.name.replace(' (ALCL)', ''), short_name: short, slug: slugify(short === 'BIMPEX' ? 'ananta-overseas' : short),
      unit_type: unitType[short] || 'other', tagline: unitTag[short] || null, overview: u.overview ? paras(u.overview) : null,
      address: u.address, country: /usa|texas/i.test(u.address || '') ? 'USA' : 'Bangladesh',
      workforce: toInt(u.workforce), production_lines: toInt(u.sewing_lines), floor_area: u.floor_space, capacity: u.capacity?.replace(/,\s*$/, ''), machines: toInt(u.machines),
      figures_period: 'Legacy website — verify', products_text: u.products,
      cover_id: misc[short] ? await media(misc[short], { category: 'units' }) : (u.image ? await media(u.image, { category: 'units' }) : null),
      featured: short !== 'BIMPEX', sort_order: i, review_date: plusDays(14), owner: 'Corporate communications',
    });
  }
  const unitId = (short: string): number | null => units[short]?.id || null;

  // Offices (coordinates for the corporate office come from the old site's map embed)
  console.log('• Offices');
  const offType = (o: Row): string => (/usa/i.test(o.type) ? 'overseas' : /c&f/i.test(o.name) ? 'c_and_f' : /leather/i.test(o.type) ? 'factory' : 'corporate');
  i = 0;
  for (const o of c.offices) {
    i += 10;
    const primary = /corporate/i.test(o.name);
    const contact = (o.notes || '').match(/Contact:\s*([^\n]+)/)?.[1] || null;
    await insert('office_locations', {
      name: o.name, office_type: offType(o), business_unit_id: /leather/i.test(o.name) ? unitId('ALCL') : /bimpex/i.test(o.name) ? unitId('BIMPEX') : null,
      address_line1: o.address, city: o.city, country: o.country, phone: o.phone?.slice(0, 30) || null, hotline: o.hotline, email: o.email,
      website: o.website ? (o.website.startsWith('http') ? o.website : `https://${o.website}`) : null, contact_person: contact,
      latitude: primary ? 23.871093684131026 : null, longitude: primary ? 90.3884602759302 : null,
      notes: primary ? c.extras?.business_hours || null : (o.notes || '').replace(/Source:.*$/m, '').trim() || null, is_primary: primary, sort_order: i,
    });
  }

  // Statistics (as published on the previous website; flagged for verification)
  console.log('• Statistics');
  const ki = Object.fromEntries(c.about.key_information.map((k: Row) => [k.label, k.value]));
  const stat = (metric_key: string, name: string, value: number | null, unit: string, extra: Row = {}) => insert('statistics', {
    metric_key, name, value, unit, reporting_period: 'Legacy website figure', effective_date: '2023-12-31', source_owner: 'ananta.com.bd (verify before relaunch)',
    show_on_home: true, review_date: plusDays(14), owner: 'Finance & Compliance', ...extra,
  });
  let s = 0;
  await stat('founded', 'Founded', 1992, 'year', { sort_order: s += 10, reporting_period: 'Company history', source_owner: 'Company history', review_date: null });
  await stat('workforce', 'Workforce', toInt(ki['Total workforce']), 'people', { sort_order: s += 10 });
  await stat('sewing_machines', 'Sewing machines', toInt(ki['Total sewing machines']), 'machines', { sort_order: s += 10 });
  await stat('monthly_capacity', 'Monthly capacity', 2.5, 'million pcs / month', { sort_order: s += 10 });
  await stat('sewing_lines', 'Sewing lines', toInt(ki['Total sewing line']), 'lines', { sort_order: s += 10 });
  await stat('floor_space', 'Production floor space', 900000, 'sq ft', { sort_order: s += 10 });
  await stat('lead_time', 'Lead time', 10, '–16 weeks', { sort_order: s += 10, show_on_home: false });
  await stat('annual_turnover', 'Annual turnover', 150, 'million', { prefix: 'USD', sort_order: s += 10, show_on_home: false });
  await stat('export_volume', 'Export volume', 96, 'million', { prefix: 'USD', reporting_period: 'FY 2014-15', effective_date: '2015-06-30', is_historical: true, show_on_home: false, sort_order: s += 10 });

  // Milestones: only years explicitly stated by the source
  console.log('• Milestones');
  const ms = [
    [1992, 'A voyage begins', 'Ananta starts on a limited scale at Elephant Road, Dhaka.'],
    [2000, 'Ananta Blood for Life', 'A voluntary blood-donation organisation of the Ananta family is established on 25 July 2000.'],
    [2002, 'Exporter of the Year', 'The Prime Minister of Bangladesh hands the Exporter of the Year 2002 award to Managing Director Mr. Inam Khan.'],
    [2005, 'Move to Ashulia', 'Ananta shifts to Ashulia with broader aspects — own power, dormitory, medical centre and modern facilities. Walmart names Ananta International Supplier of the Year 2004.'],
    [2008, 'Annual CSR Award of BGMEA', 'Recognised by BGMEA for practising CSR at the factory.'],
    [2009, 'Arthokantho Business Award', 'Best sportswear manufacturer recognition from The Arthokantho.'],
    [2012, 'Into leather', 'Ananta expands into leather products, starting with leather bags exported to Japan.'],
    [2014, 'Social & Environmental Excellence', 'Social & Environmental Excellence Award 2014 in the Women Empowerment category.'],
    [2019, 'Best Practice Award', 'Ananta Garments Ltd. wins the G. Güldenpfennig-RMG Times Best Practice Award 2019.'],
  ];
  for (const [k, [year, title, description]] of ms.entries()) await insert('milestones', { year, title, description, sort_order: (k + 1) * 10 });

  // People
  console.log('• Leadership');
  for (const [k, d] of c.directors.entries()) {
    await insert('people', { name: d.name, designation: d.designation, team: 'board', photo_id: await media(d.image, { category: 'people', alt: d.name }), sort_order: (k + 1) * 10 });
  }

  // Facilities (from the company description) + technical facilities
  console.log('• Facilities & equipment');
  const fac = [['Own power supply', 'power', 'infrastructure'], ['Dormitory', 'home', 'welfare'], ['Medical centre', 'medical', 'welfare'], ['Workshop', 'tools', 'infrastructure'],
    ['Mosque', 'mosque', 'amenity'], ['Water supply', 'water', 'infrastructure'], ['Open ground', 'leaf', 'amenity'], ['Trained & equipped security team', 'shield', 'infrastructure']];
  for (const [k, [name, icon, category]] of fac.entries()) await insert('facilities', { name, icon, category, business_unit_id: unitId('AGL'), sort_order: (k + 1) * 10 });
  for (const [k, f] of c.facilities.entries()) await insert('facilities', { name: f.name, description: f.description, icon: 'cpu', category: 'capability', sort_order: 100 + k * 10 });
  const eqCat = (n: string): string => (/cad|plotter|digiti|lectra|tuka/i.test(n) ? 'cad_cam' : /cut|spread|fus/i.test(n) ? 'cutting' : /wash|dryer|hydro/i.test(n) ? 'washing' : /iron|press|finish|needle|detect/i.test(n) ? 'finishing' : /test|light box|lab|weigh|inspection|crock|ph/i.test(n) ? 'laboratory' : /sew|lock|stitch|bartack|button/i.test(n) ? 'sewing' : 'other');
  for (const [k, e] of c.machinery.entries()) {
    await insert('equipment', { name: e.name, category: eqCat(e.name), quantity: e.quantity, description: e.description, media_id: await media(e.image, { category: 'machinery', alt: e.name }), sort_order: (k + 1) * 10 });
  }

  // Products
  console.log('• Products');
  const cats: Record<string, Row> = {};
  const catDefs = [['Trousers', 'woven'], ['Shirts', 'woven'], ['Unlined jackets', 'woven'], ['Overalls', 'woven'], ['Shorts', 'woven'], ['Schoolwear', 'woven'], ['Leather bags & small leather goods', 'leather']];
  for (const [k, [name, mg]] of catDefs.entries()) cats[name] = await insert('product_categories', { name, slug: slugify(name), material_group: mg, sort_order: (k + 1) * 10 });
  const catFor = (n: string): string => (/short/i.test(n) ? 'Shorts' : /shirt|top|blouse/i.test(n) ? 'Shirts' : /jacket|coat/i.test(n) ? 'Unlined jackets' : /overall|dungaree|jump/i.test(n) ? 'Overalls' : /school/i.test(n) ? 'Schoolwear' : 'Trousers');
  const seenSlug = new Set<string>();
  const uniqueSlug = (base: string): string => { let sl = slugify(base); let n = 2; while (seenSlug.has(sl)) sl = `${slugify(base)}-${n++}`; seenSlug.add(sl); return sl; };
  let ord = 0;
  for (const p of c.product_categories.flatMap((x: Row) => x.products)) {
    const cat = catFor(p.name);
    const img = await media(p.image, { category: 'products', alt: p.name });
    await insert('products', { name: p.name, slug: uniqueSlug(p.name), category_ids: [cats[cat].id], business_unit_ids: [unitId('AGL')].filter(Boolean), product_type: 'Woven apparel',
      summary: p.description, media_id: img, sort_order: ord += 10, featured: ord <= 60 });
  }
  const leatherIntro = c.leather.intro.filter((l: string) => !l.startsWith('## ') && !l.startsWith('- ')).slice(0, 3);
  await q('UPDATE product_categories SET description=$2, media_id=$3 WHERE id=$1', [cats['Leather bags & small leather goods'].id, leatherIntro.join(' ').slice(0, 600), await media(c.leather.items[0]?.image, { category: 'leather' })]);
  for (const p of c.leather.items) {
    await insert('products', { name: `Leather bag ${p.name.replace(/^Bag\s*/i, '')}`, slug: uniqueSlug(`leather-${p.name}`), category_ids: [cats['Leather bags & small leather goods'].id],
      business_unit_ids: [unitId('ALCL')].filter(Boolean), product_type: 'Leather goods', materials: 'Full-grain natural leather', media_id: await media(p.image, { category: 'leather', alt: `Leather bag ${p.name}` }), sort_order: ord += 10 });
  }
  // category covers from the first product with an image
  for (const cat of Object.values(cats)) {
    const first = await one('SELECT media_id FROM products WHERE $1 = ANY(category_ids) AND media_id IS NOT NULL ORDER BY sort_order LIMIT 1', [cat.id]);
    if (first) await q('UPDATE product_categories SET media_id = COALESCE(media_id, $2) WHERE id=$1', [cat.id, first.media_id]);
  }

  // Services / processes (definitions are new copy — review before launch)
  console.log('• Services');
  const sc: Record<string, Row> = {};
  for (const [k, n] of ['Development', 'Production', 'Finishing', 'Quality assurance', 'Supply chain'].entries()) sc[n] = await insert('service_categories', { name: n, slug: slugify(n), sort_order: (k + 1) * 10 });
  const svc = [
    ['Sample development', 'Development', 'sample', 'Prototypes and pre-production samples developed to buyer specifications.'],
    ['CAD / CAM', 'Development', 'cad', 'TUKA and Lectra systems with digitising board and full-width pattern plotter.'],
    ['Sourcing', 'Supply chain', 'sourcing', 'An extensive sourcing network to procure the best materials.'],
    ['Cutting', 'Production', 'cutting', 'CAD marker making, manual spreading, edge cutter machines, digital bundle numbering and cutting.'],
    ['Fusing', 'Production', 'fusing', 'Fusing of interlinings for collars, cuffs, waistbands and plackets.'],
    ['Sewing', 'Production', 'sewing', 'Modern sewing lines for woven tops, bottoms and jackets.'],
    ['Embroidery', 'Production', 'embroidery', 'In-house embroidery for logos and decorative details.'],
    ['Washing', 'Finishing', 'washing', 'Garment washing through Paradise Washing Plant Ltd.'],
    ['Finishing', 'Finishing', 'finishing', 'Pressing, trimming and final inspection.'],
    ['Packing', 'Finishing', 'packing', 'Folding, tagging and cartoning to buyer standards.'],
    ['Laboratory', 'Quality assurance', 'lab', 'In-house testing laboratory.'],
    ['Pull test', 'Quality assurance', 'test', 'Pull testing of buttons, snaps and trims for safety.'],
    ['Nickel test', 'Quality assurance', 'test', 'Nickel testing of metal trims.'],
    ['Logistics', 'Supply chain', 'logistics', 'Chittagong C&F office and timely delivery to global markets.'],
  ];
  for (const [k, [name, cat, icon, summary]] of svc.entries()) {
    await insert('services', { name, slug: slugify(name), category_id: sc[cat].id, process_stage: k + 1, icon, summary, sort_order: (k + 1) * 10,
      business_unit_ids: name === 'Washing' ? [unitId('PWPL')].filter(Boolean) : [], owner: 'Merchandising', review_date: plusDays(30) });
  }

  // Buyers: migrated as drafts pending name/logo-use approval (spec §11)
  console.log('• Buyers (draft, pending approval)');
  for (const [k, b] of c.clients.entries()) {
    await insert('buyers', { name: b.name, display_mode: b.logo ? 'logo' : 'text', logo_id: await media(b.logo, { category: 'clients', alt: `${b.name} logo` }),
      approval_status: 'pending', approval_note: 'Migrated from previous website – confirm current relationship and logo use.', sort_order: (k + 1) * 10 }, 'draft');
  }

  // Certifications & awards
  console.log('• Certifications & awards');
  for (const [k, ct] of c.certifications.entries()) {
    const holder = /agl|garments ltd|sportswear/i.test(ct.name) ? unitId('AGL') : null;
    await insert('certifications', { name: ct.name.slice(0, 120), issuer: ct.issuer, business_unit_id: holder, description: ct.notes?.includes('vendor COCs') ? 'Evaluated and certified under vendor codes of conduct.' : ct.notes?.replace(/^Source:[^-]*-\s*/, '').slice(0, 600),
      sort_order: (k + 1) * 10, review_date: plusDays(14), owner: 'Compliance' });
  }
  for (const [k, a] of c.awards.entries()) {
    const year = a.title.match(/\b(19|20)\d{2}\b/)?.[0];
    await insert('awards', { title: a.title, organization: a.organization, award_date: year ? `${year}-01-01` : null, description: a.description?.slice(0, 800), media_id: await media(a.image, { category: 'awards', alt: a.title }), sort_order: (k + 1) * 10 });
  }

  // News
  console.log('• News');
  const nc: Record<string, Row> = {};
  for (const [k, n] of ['Corporate', 'Awards & recognition', 'Sustainability', 'People & culture', 'Community', 'Safety'].entries()) nc[n] = await insert('news_categories', { name: n, slug: slugify(n), sort_order: (k + 1) * 10 });
  const newsCat = (t: string): string => (/award|wins|recogni|accredit|attain|certif/i.test(t) && !/leed/i.test(t) ? 'Awards & recognition' : /leed|sustain|green/i.test(t) ? 'Sustainability' : /accord|safety|health/i.test(t) ? 'Safety' : /relief|aid|donation|lions|flood|sudan/i.test(t) ? 'Community' : /women|employee|tournament|workshop|day|sanitary|wei|p\.a\.c\.e/i.test(t) ? 'People & culture' : 'Corporate');
  const newsMap: Record<number, Row> = {};
  for (const n of c.news) {
    const imgs: number[] = [];
    for (const im of n.images || []) { const id = await media(im, { category: 'news', alt: n.title }); if (id) imgs.push(id); }
    const yr = n.title.match(/\b(20\d{2})\b/)?.[1];
    const row = await insert('news_articles', {
      title: n.title.replace(/\.$/, ''), slug: uniqueSlug(n.title).slice(0, 120), category_id: nc[newsCat(n.title)].id,
      publish_date: new Date(Date.now() - (140 - n.source_id) * 3600_000), event_date: null,
      summary: firstSentence(n.body, 380), body: paras(n.body), cover_id: imgs[0] || null, gallery: imgs.slice(1),
      featured: [137, 135, 134, 130].includes(n.source_id), legacy_url: `/news.php?news_id=${n.source_id}`,
      business_unit_ids: /garments ltd|sportswear/i.test(n.title) ? [unitId('AGL')].filter(Boolean) : [],
      seo_title: clip(n.title, 70), meta_description: firstSentence(n.body, 160),
      owner: yr ? null : 'Corporate communications', review_date: plusDays(30),
    });
    newsMap[n.source_id] = row;
    await insert('redirects', { from_path: `/news.php?news_id=${n.source_id}`, to_path: `/news/${row.slug}`, status_code: '301' });
  }
  for (const [from, to] of [['/index.php', '/'], ['/sbus.php', '/business-units'], ['/products.php', '/products'], ['/ananta_leather.php', '/products?category=leather-bags-and-small-leather-goods'],
    ['/contact.php', '/contact'], ['/career.php', '/careers'], ['/clients.php', '/clients'], ['/recognitions.php', '/certifications'], ['/csr.php', '/sustainability'],
    ['/compliance_environment.php', '/environment'], ['/compliance_social.php', '/social-compliance'], ['/compliance_safety.php', '/safety'], ['/directors.php', '/about#leadership'],
    ['/machineries.php', '/capabilities'], ['/news.php', '/news'], ['/glance.php', '/bangladesh-at-a-glance'], ['/activities.php', '/news'], ['/gallery.php', '/media']]) {
    await insert('redirects', { from_path: from, to_path: to, status_code: '301' });
  }

  // Sustainability initiatives from CSR programmes
  console.log('• Sustainability & CSR');
  const programmesStart = c.csr.findIndex((x: Row) => /programs in brief/i.test(x.title));
  const policy = c.csr.slice(0, programmesStart > 0 ? programmesStart : 16);
  const programmes = c.csr.slice(programmesStart > 0 ? programmesStart + 1 : 16);
  const pillar = (t: string): string => (/tree|environment|green|plant/i.test(t) ? 'environment' : /safety|vaccin|eye|dental|blood|medical/i.test(t) ? 'welfare' : /relief|poor|children|school|education|community|slum/i.test(t) ? 'community' : 'social');
  for (const [k, p] of programmes.entries()) {
    await insert('initiatives', { title: p.title.replace(/[“”"]/g, '').slice(0, 160), slug: uniqueSlug(p.title), pillar: pillar(p.title + p.body), summary: firstSentence(p.body, 380), body: paras(p.body), sort_order: (k + 1) * 10 });
  }
  const leed = newsMap[137];
  await insert('initiatives', { title: 'LEED certified buildings', slug: uniqueSlug('leed-certified-buildings'), pillar: 'environment', metric: 'LEED v4.1', summary: firstSentence(leed?.summary || 'Ananta Garments Ltd. & Ananta Sportswear Ltd. achieved LEED certification from the U.S. Green Building Council.', 380), body: leed?.body, business_unit_id: unitId('AGL'), media_id: leed?.cover_id, sort_order: 1 });
  await insert('initiatives', { title: 'Structural & fire safety', slug: uniqueSlug('structural-and-fire-safety'), pillar: 'safety', metric: 'ACCORD', summary: 'Factories of Ananta Companies are recognised by ACCORD for structural and fire safety.', media_id: newsMap[127]?.cover_id, sort_order: 2 });
  await insert('initiatives', { title: 'Women empowerment', slug: uniqueSlug('women-empowerment'), pillar: 'social', metric: 'P.A.C.E. · WEI', summary: 'Programmes such as P.A.C.E. and WEI help women in our workforce reach their fullest potential, alongside upskilling with Swisscontact.', media_id: newsMap[125]?.cover_id, sort_order: 3 });

  // Pages
  console.log('• Pages');
  await insert('pages', { title: 'About Ananta', slug: 'about', page_type: 'about', eyebrow: 'Since 1992', summary: '“Ananta” means infinite — or unlimited — in Bengali, and embraces the spirit of global trade.',
    body: md([...c.about.intro, '## Dedicated workforce: our core strength', ...c.about.workforce, '## Commitment to the employees', ...c.about.commitment]),
    hero_media_id: await media('assets/slider/IMG_5725_opt.jpg', { category: 'slider', alt: 'Ananta factory floor' }), seo_title: 'About Ananta Companies', meta_description: 'Founded in 1992 at Elephant Road, Dhaka, Ananta manufactures denim and woven apparel for global brands.' });
  await insert('pages', { title: 'CSR policy', slug: 'csr-policy', page_type: 'sustainability', eyebrow: 'Sustainability', summary: firstSentence(policy[2]?.body || policy[0]?.body, 380),
    body: sanitizeRich(policy.map((p: Row) => `<h3>${esc(p.title)}</h3>${paras(p.body)}`).join('')) });
  await insert('pages', { title: 'Environment', slug: 'environment', page_type: 'sustainability', eyebrow: 'Compliance', body: md(c.compliance.environment) });
  await insert('pages', { title: 'Social compliance', slug: 'social-compliance', page_type: 'sustainability', eyebrow: 'Compliance', body: md(c.compliance.social) });
  await insert('pages', { title: 'Safety', slug: 'safety', page_type: 'sustainability', eyebrow: 'Compliance', body: md(c.compliance.safety) });
  await insert('pages', { title: 'Bangladesh at a glance', slug: 'bangladesh-at-a-glance', page_type: 'standard', eyebrow: 'Country profile', body: md(c.glance) });
  await insert('pages', { title: 'Careers at Ananta', slug: 'careers-intro', page_type: 'standard', eyebrow: 'Careers', body: md(c.career.filter((l: string) => !/no job opening|current job openings/i.test(l))) });
  const legalNote = '<p><em>Draft — to be reviewed and approved by Ananta\'s legal team before publication.</em></p>';
  await insert('pages', { title: 'Privacy policy', slug: 'privacy', page_type: 'legal', body: `${legalNote}<h3>What we collect</h3><p>When you submit an enquiry or application we store the details you provide so that we can respond. We do not sell personal data.</p><h3>Cookies</h3><p>This website uses only cookies that are strictly necessary for it to function.</p><h3>Contact</h3><p>For privacy questions contact info@ananta.com.bd.</p>` }, 'draft');
  await insert('pages', { title: 'Cookie notice', slug: 'cookies', page_type: 'legal', body: `${legalNote}<p>We use only essential cookies. No advertising or tracking cookies are set.</p>` }, 'draft');
  await insert('pages', { title: 'Terms of use', slug: 'terms', page_type: 'legal', body: `${legalNote}<p>Content on this website is provided for general information about Ananta Companies.</p>` }, 'draft');

  // Hero slides
  console.log('• Hero slides');
  const slides = [
    { eyebrow: 'Ananta Companies · Since 1992', title: 'Infinite craft. Global reach.', subtitle: 'Denim and woven apparel, made in Bangladesh for leading brands across Europe and North America.', cta_label: 'Discover Ananta', cta_url: '/about', theme: 'globe', media_id: await media('assets/slider/IMG_5725_opt.jpg', { category: 'slider' }) },
    { eyebrow: 'Manufacturing', title: 'From sample to shipment, under one roof.', subtitle: 'Sample development, CAD/CAM, cutting, sewing, embroidery, washing, finishing, testing and packing.', cta_label: 'Our capabilities', cta_url: '/capabilities', theme: 'fabric', media_id: await media('assets/slider/IMG_5984.JPG', { category: 'slider' }) },
    { eyebrow: 'Sustainability', title: 'LEED-certified, people-first factories.', subtitle: 'Ananta Garments Ltd. and Ananta Sportswear Ltd. achieved LEED certification from the U.S. Green Building Council.', cta_label: 'Our commitments', cta_url: '/sustainability', theme: 'image', media_id: newsMap[137]?.cover_id || await media('assets/slider/bg6.jpg', { category: 'slider' }) },
  ];
  for (const [k, sl] of slides.entries()) await insert('sliders', { ...sl, alt_text: sl.title, sort_order: (k + 1) * 10 });

  // Navigation
  console.log('• Navigation');
  const nav = async (menu: string, items: string[][]) => { let o = 0; for (const [label, url, description] of items) await insert('navigation_items', { menu, label, url, description: description || null, sort_order: o += 10 }); };
  await nav('header', [['About', '/about', 'Our story since 1992'], ['Business units', '/business-units', 'Six specialised companies'], ['Products', '/products', 'Denim & woven apparel'],
    ['Capabilities', '/capabilities', 'From sample to shipment'], ['Sustainability', '/sustainability', 'People, planet, safety'], ['News', '/news', 'Latest updates'], ['Careers', '/careers', 'Grow with us']]);
  await nav('footer_company', [['About Ananta', '/about'], ['Leadership', '/about#leadership'], ['Certifications & awards', '/certifications'], ['Clients', '/clients'], ['Careers', '/careers']]);
  await nav('footer_business', [['Business units', '/business-units'], ['Products', '/products'], ['Capabilities', '/capabilities']]);
  await nav('footer_resources', [['News', '/news'], ['Media', '/media'], ['Downloads', '/downloads'], ['Sustainability', '/sustainability'], ['Bangladesh at a glance', '/bangladesh-at-a-glance'], ['Contact', '/contact']]);

  // Settings referencing media
  await q(`UPDATE site_settings SET value = $1 WHERE key = 'seo.og_image'`, [JSON.stringify(slides[0].media_id)]);
  void logoId;
  console.log('✔ Content seeded.');
}

async function main() {
  if (RESET) await reset();
  await seedRoles();
  const c = JSON.parse(await fs.readFile(path.join(SEED, 'content.json'), 'utf8'));
  for (const def of SETTINGS(c)) await upsertSetting(def);
  console.log('✔ Settings ready.');
  await seedContent(c);
  const counts = await many<{ t: string; n: number }>(`SELECT 'media' AS t, count(*)::int n FROM media_assets UNION ALL ${MODULES.map((m) => `SELECT '${m.key}', count(*)::int FROM "${m.table}"`).join(' UNION ALL ')}`);
  console.log(counts.map((r) => `${r.t}: ${r.n}`).join(' · '));
  await pool.end();
}

main().catch(async (e) => { console.error('Seed failed:', e); await pool.end(); process.exit(1); });
