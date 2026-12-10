// ─────────────────────────────────────────────────────────────────────────────
// Module registry: the single source of truth for every content type.
// It drives the database schema (migrate.js), the generic CRUD API (crud.js),
// public read rules (routes/public.js) and the admin forms (served via /meta).
// ─────────────────────────────────────────────────────────────────────────────
//
// Field types:
//   string, text, richtext, int, decimal, date, datetime, bool, select, slug,
//   url, email, phone, media (→ media_assets), document (→ download_documents),
//   ref (→ another module, single), refs (→ another module, many; int[]),
//   media_multi (int[] of media), json, keyvalue (json list of {label,value})
//
// Every content module also gets the governance columns:
//   status, sort_order, owner, review_date, created_by, updated_by,
//   published_by, published_at, created_at, updated_at

import type { FieldDef, FieldOption, ModuleDef } from './types.ts';

export const STATUSES: string[] = ['draft', 'pending', 'published', 'unpublished', 'archived'];

const seo: FieldDef[] = [
  { name: 'seo_title', label: 'SEO title', type: 'string', max: 70, group: 'SEO' },
  { name: 'meta_description', label: 'Meta description', type: 'text', max: 170, group: 'SEO' },
  { name: 'canonical_url', label: 'Canonical URL', type: 'url', group: 'SEO' },
  { name: 'og_image_id', label: 'Open Graph image', type: 'media', group: 'SEO' },
];

const LOCALES: FieldOption[] = [{ value: 'en', label: 'English' }, { value: 'bn', label: 'বাংলা (Bangla)' }];

const opts = (...xs: (string | FieldOption)[]): FieldOption[] => xs.map((x) => (typeof x === 'string' ? { value: x, label: x[0].toUpperCase() + x.slice(1).replace(/_/g, ' ') } : x));

export const MODULES: ModuleDef[] = [
  // ── Home ──────────────────────────────────────────────────────────────────
  {
    key: 'sliders', table: 'sliders', label: 'Hero slider', singular: 'Slide', group: 'Home', icon: 'layers',
    titleField: 'title', sortable: true, duplicable: true, previewPath: '/?previewSlide={id}',
    publishWindow: { start: 'start_at', end: 'end_at' },
    fields: [
      { name: 'eyebrow', label: 'Eyebrow text', type: 'string', max: 60 },
      { name: 'title', label: 'Headline', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'subtitle', label: 'Supporting text', type: 'text', max: 300, searchable: true },
      { name: 'cta_label', label: 'CTA label', type: 'string', max: 40 },
      { name: 'cta_url', label: 'CTA destination', type: 'url', help: 'Internal path like /about or a full https:// URL' },
      { name: 'clickable', label: 'Whole slide is clickable', type: 'bool', default: false },
      { name: 'media_id', label: 'Desktop media', type: 'media', accept: 'image,video' },
      { name: 'mobile_media_id', label: 'Mobile media', type: 'media', accept: 'image,video' },
      { name: 'alt_text', label: 'Alternative text', type: 'string', max: 200 },
      { name: 'theme', label: 'Scene', type: 'select', options: opts('globe', 'fabric', 'image'), default: 'globe', help: '3D scene behind this slide' },
      { name: 'start_at', label: 'Publish from', type: 'datetime', list: true },
      { name: 'end_at', label: 'Publish until', type: 'datetime', list: true },
    ],
  },
  {
    key: 'statistics', table: 'statistics', label: 'Statistics / KPIs', singular: 'Statistic', group: 'Home', icon: 'chart',
    titleField: 'name', sortable: true, approvalRequired: true,
    fields: [
      { name: 'metric_key', label: 'Metric key', type: 'string', required: true, max: 60, help: 'Same key across periods keeps history, e.g. workforce', list: true, filter: true },
      { name: 'name', label: 'Metric name', type: 'string', required: true, max: 80, list: true, searchable: true },
      { name: 'value', label: 'Value', type: 'decimal', required: true, list: true },
      { name: 'prefix', label: 'Prefix', type: 'string', max: 10, help: 'e.g. USD' },
      { name: 'unit', label: 'Unit / suffix', type: 'string', required: true, max: 40, list: true, help: 'e.g. people, pcs/month, sq ft' },
      { name: 'reporting_period', label: 'Reporting period', type: 'string', required: true, max: 40, list: true, help: 'e.g. FY 2024-25' },
      { name: 'effective_date', label: 'Effective date', type: 'date', required: true },
      { name: 'source_owner', label: 'Source / owner', type: 'string', max: 120 },
      { name: 'business_unit_id', label: 'Business unit (blank = consolidated)', type: 'ref', ref: 'business_units' },
      { name: 'show_on_home', label: 'Show on homepage', type: 'bool', default: false, list: true, filter: true },
      { name: 'is_historical', label: 'Historical figure (label as such)', type: 'bool', default: false },
    ],
  },

  // ── Company ───────────────────────────────────────────────────────────────
  {
    key: 'pages', table: 'pages', label: 'Pages', singular: 'Page', group: 'Company', icon: 'file',
    titleField: 'title', slugFrom: 'title', revisions: true, previewPath: '/{slug}',
    fields: [
      { name: 'title', label: 'Title', type: 'string', required: true, max: 160, list: true, searchable: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true, list: true },
      { name: 'page_type', label: 'Page type', type: 'select', options: opts('standard', 'about', 'legal', 'sustainability', 'landing'), default: 'standard', list: true, filter: true },
      { name: 'locale', label: 'Language', type: 'select', options: LOCALES, default: 'en', filter: true },
      { name: 'eyebrow', label: 'Eyebrow', type: 'string', max: 60 },
      { name: 'summary', label: 'Summary', type: 'text', max: 400, searchable: true },
      { name: 'hero_media_id', label: 'Hero image', type: 'media' },
      { name: 'body', label: 'Body', type: 'richtext', searchable: true },
      { name: 'sections', label: 'Sections / blocks', type: 'blocks', help: 'Optional content blocks rendered after the body' },
      ...seo,
    ],
  },
  {
    key: 'milestones', table: 'milestones', label: 'History milestones', singular: 'Milestone', group: 'Company', icon: 'flag',
    titleField: 'title', sortable: true,
    fields: [
      { name: 'year', label: 'Year', type: 'int', required: true, list: true },
      { name: 'title', label: 'Title', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'description', label: 'Description', type: 'text', max: 600 },
      { name: 'media_id', label: 'Image', type: 'media' },
    ],
  },
  {
    key: 'people', table: 'people', label: 'Leadership', singular: 'Person', group: 'Company', icon: 'users',
    titleField: 'name', sortable: true,
    fields: [
      { name: 'name', label: 'Name', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'designation', label: 'Designation', type: 'string', max: 120, list: true },
      { name: 'team', label: 'Team', type: 'select', options: opts('board', 'management'), default: 'board', list: true, filter: true },
      { name: 'bio', label: 'Biography', type: 'richtext' },
      { name: 'photo_id', label: 'Photo', type: 'media' },
    ],
  },
  {
    key: 'business_units', table: 'business_units', label: 'Business units', singular: 'Business unit', group: 'Company', icon: 'factory',
    titleField: 'name', slugFrom: 'short_name', sortable: true, previewPath: '/business-units#{slug}',
    fields: [
      { name: 'name', label: 'Display name', type: 'string', required: true, max: 160, list: true, searchable: true },
      { name: 'legal_name', label: 'Legal name', type: 'string', max: 200 },
      { name: 'short_name', label: 'Short name', type: 'string', max: 60, list: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true },
      { name: 'unit_type', label: 'Unit type', type: 'select', options: opts('rmg', 'washing', 'leather', 'overseas', 'other'), list: true, filter: true },
      { name: 'tagline', label: 'Tagline', type: 'string', max: 160 },
      { name: 'overview', label: 'Overview', type: 'richtext', searchable: true },
      { name: 'address', label: 'Address', type: 'text', max: 400, group: 'Contact' },
      { name: 'country', label: 'Country', type: 'string', max: 60, default: 'Bangladesh', group: 'Contact' },
      { name: 'phone', label: 'Phone', type: 'phone', group: 'Contact' },
      { name: 'email', label: 'Email', type: 'email', group: 'Contact' },
      { name: 'workforce', label: 'Workforce', type: 'int', group: 'Capacity' },
      { name: 'production_lines', label: 'Production / sewing lines', type: 'int', group: 'Capacity' },
      { name: 'floor_area', label: 'Floor area', type: 'string', max: 60, group: 'Capacity' },
      { name: 'capacity', label: 'Capacity', type: 'string', max: 120, group: 'Capacity' },
      { name: 'machines', label: 'Machines', type: 'int', group: 'Capacity' },
      { name: 'figures_period', label: 'Figures reporting period', type: 'string', max: 40, group: 'Capacity' },
      { name: 'products_text', label: 'Products (summary)', type: 'text', max: 600 },
      { name: 'logo_id', label: 'Logo', type: 'media' },
      { name: 'cover_id', label: 'Cover image', type: 'media' },
      { name: 'gallery', label: 'Gallery', type: 'media_multi' },
      { name: 'featured', label: 'Featured', type: 'bool', default: false, list: true, filter: true },
      ...seo,
    ],
  },
  {
    key: 'office_locations', table: 'office_locations', label: 'Offices & locations', singular: 'Office', group: 'Company', icon: 'pin',
    titleField: 'name', sortable: true,
    fields: [
      { name: 'name', label: 'Office name', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'office_type', label: 'Office type', type: 'select', options: opts('corporate', 'factory', 'c_and_f', 'overseas', 'liaison'), list: true, filter: true },
      { name: 'business_unit_id', label: 'Business unit', type: 'ref', ref: 'business_units' },
      { name: 'address_line1', label: 'Address line 1', type: 'string', required: true, max: 200 },
      { name: 'address_line2', label: 'Address line 2', type: 'string', max: 200 },
      { name: 'city', label: 'City', type: 'string', max: 80, list: true },
      { name: 'postal_code', label: 'Postal code', type: 'string', max: 20 },
      { name: 'country', label: 'Country', type: 'string', max: 60, default: 'Bangladesh', list: true },
      { name: 'phone', label: 'Phone', type: 'phone' },
      { name: 'hotline', label: 'Hotline', type: 'phone' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'website', label: 'Website', type: 'url' },
      { name: 'contact_person', label: 'Contact person', type: 'string', max: 120 },
      { name: 'latitude', label: 'Latitude', type: 'decimal', min: -90, max_value: 90 },
      { name: 'longitude', label: 'Longitude', type: 'decimal', min: -180, max_value: 180 },
      { name: 'notes', label: 'Opening / contact notes', type: 'text', max: 400 },
      { name: 'is_primary', label: 'Primary office', type: 'bool', default: false, list: true },
    ],
  },
  {
    key: 'facilities', table: 'facilities', label: 'Facilities', singular: 'Facility', group: 'Company', icon: 'building',
    titleField: 'name', sortable: true,
    fields: [
      { name: 'name', label: 'Name', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'category', label: 'Category', type: 'select', options: opts('amenity', 'infrastructure', 'capability', 'welfare'), list: true, filter: true },
      { name: 'business_unit_id', label: 'Business unit', type: 'ref', ref: 'business_units', list: true, filter: true },
      { name: 'description', label: 'Description', type: 'text', max: 800, searchable: true },
      { name: 'quantity', label: 'Quantity', type: 'string', max: 60 },
      { name: 'technical_spec', label: 'Technical specification', type: 'text', max: 800 },
      { name: 'icon', label: 'Icon', type: 'select', options: opts('power', 'home', 'medical', 'tools', 'mosque', 'water', 'shield', 'leaf', 'cpu', 'factory') },
      { name: 'media_id', label: 'Image', type: 'media' },
    ],
  },
  {
    key: 'equipment', table: 'equipment', label: 'Machinery & equipment', singular: 'Equipment', group: 'Company', icon: 'cog',
    titleField: 'name', sortable: true,
    fields: [
      { name: 'name', label: 'Name', type: 'string', required: true, max: 160, list: true, searchable: true },
      { name: 'category', label: 'Capability', type: 'select', options: opts('cutting', 'sewing', 'washing', 'finishing', 'cad_cam', 'laboratory', 'leather', 'other'), list: true, filter: true },
      { name: 'business_unit_id', label: 'Business unit', type: 'ref', ref: 'business_units', list: true, filter: true },
      { name: 'brand_model', label: 'Brand / model', type: 'string', max: 120 },
      { name: 'quantity', label: 'Quantity', type: 'int', list: true },
      { name: 'technical_spec', label: 'Technical specification', type: 'text', max: 800 },
      { name: 'description', label: 'Description', type: 'text', max: 800 },
      { name: 'media_id', label: 'Image', type: 'media' },
    ],
  },

  // ── Products & capabilities ──────────────────────────────────────────────
  {
    key: 'product_categories', table: 'product_categories', label: 'Product categories', singular: 'Category', group: 'Products', icon: 'grid',
    titleField: 'name', slugFrom: 'name', sortable: true,
    fields: [
      { name: 'name', label: 'Name', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true, list: true },
      { name: 'material_group', label: 'Material group', type: 'select', options: opts('woven', 'knit', 'denim', 'leather', 'other'), list: true, filter: true },
      { name: 'description', label: 'Description', type: 'text', max: 600 },
      { name: 'media_id', label: 'Image', type: 'media' },
    ],
  },
  {
    key: 'products', table: 'products', label: 'Products', singular: 'Product', group: 'Products', icon: 'shirt',
    titleField: 'name', slugFrom: 'name', sortable: true, duplicable: true, previewPath: '/products/{slug}',
    fields: [
      { name: 'name', label: 'Product name', type: 'string', required: true, max: 160, list: true, searchable: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true },
      { name: 'category_ids', label: 'Categories', type: 'refs', ref: 'product_categories', required: true, list: true, filter: true },
      { name: 'business_unit_ids', label: 'Business units', type: 'refs', ref: 'business_units', filter: true },
      { name: 'product_type', label: 'Product type', type: 'string', max: 80 },
      { name: 'materials', label: 'Materials', type: 'string', max: 200 },
      { name: 'summary', label: 'Summary', type: 'text', max: 400, searchable: true },
      { name: 'description', label: 'Description', type: 'richtext', searchable: true },
      { name: 'specifications', label: 'Specifications', type: 'keyvalue' },
      { name: 'media_id', label: 'Main image', type: 'media' },
      { name: 'gallery', label: 'Gallery', type: 'media_multi' },
      { name: 'document_id', label: 'Catalogue / product document', type: 'document' },
      { name: 'related_ids', label: 'Related products', type: 'refs', ref: 'products' },
      { name: 'featured', label: 'Featured', type: 'bool', default: false, list: true, filter: true },
    ],
  },
  {
    key: 'service_categories', table: 'service_categories', label: 'Service categories', singular: 'Service category', group: 'Products', icon: 'folder',
    titleField: 'name', slugFrom: 'name', sortable: true,
    fields: [
      { name: 'name', label: 'Name', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true },
      { name: 'description', label: 'Description', type: 'text', max: 400 },
    ],
  },
  {
    key: 'services', table: 'services', label: 'Services & capabilities', singular: 'Service', group: 'Products', icon: 'spark',
    titleField: 'name', slugFrom: 'name', sortable: true,
    fields: [
      { name: 'name', label: 'Service name', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true },
      { name: 'category_id', label: 'Category', type: 'ref', ref: 'service_categories', list: true, filter: true },
      { name: 'process_stage', label: 'Process stage (order in flow)', type: 'int' },
      { name: 'summary', label: 'Summary', type: 'text', max: 300, searchable: true },
      { name: 'description', label: 'Description', type: 'richtext', searchable: true },
      { name: 'technical_details', label: 'Technical details', type: 'text', max: 1000 },
      { name: 'business_unit_ids', label: 'Responsible business units', type: 'refs', ref: 'business_units' },
      { name: 'product_category_ids', label: 'Product categories', type: 'refs', ref: 'product_categories' },
      { name: 'icon', label: 'Icon', type: 'select', options: opts('sample', 'cad', 'sourcing', 'cutting', 'sewing', 'washing', 'finishing', 'packing', 'fusing', 'embroidery', 'lab', 'test', 'logistics') },
      { name: 'media_id', label: 'Image', type: 'media' },
    ],
  },
  {
    key: 'buyers', table: 'buyers', label: 'Buyers / clients', singular: 'Buyer', group: 'Products', icon: 'handshake',
    titleField: 'name', sortable: true,
    publicExtra: "approval_status = 'approved'",
    fields: [
      { name: 'name', label: 'Name', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'country', label: 'Country', type: 'string', max: 60, list: true },
      { name: 'market', label: 'Market', type: 'string', max: 80 },
      { name: 'description', label: 'Relationship description', type: 'text', max: 400 },
      { name: 'logo_id', label: 'Approved logo', type: 'media' },
      { name: 'display_mode', label: 'Display as', type: 'select', options: opts('logo', 'text'), default: 'text' },
      { name: 'business_unit_ids', label: 'Associated business units', type: 'refs', ref: 'business_units' },
      { name: 'approval_status', label: 'Name / logo use approval', type: 'select', options: opts('pending', 'approved', 'rejected'), default: 'pending', list: true, filter: true, perm: 'approve' },
      { name: 'logo_use_approved', label: 'Logo use approved', type: 'bool', default: false, perm: 'approve' },
      { name: 'approval_note', label: 'Approval note / reference', type: 'text', max: 400, perm: 'approve' },
    ],
  },

  // ── Trust ─────────────────────────────────────────────────────────────────
  {
    key: 'certifications', table: 'certifications', label: 'Certifications', singular: 'Certification', group: 'Trust', icon: 'badge',
    titleField: 'name', sortable: true, expiryField: 'expiry_date',
    fields: [
      { name: 'name', label: 'Name', type: 'string', required: true, max: 120, list: true, searchable: true },
      { name: 'issuer', label: 'Issuer', type: 'string', max: 160, list: true },
      { name: 'certificate_number', label: 'Certificate number', type: 'string', max: 80 },
      { name: 'scope', label: 'Scope', type: 'text', max: 600 },
      { name: 'business_unit_id', label: 'Holder / business unit', type: 'ref', ref: 'business_units', list: true, filter: true },
      { name: 'issue_date', label: 'Issue date', type: 'date' },
      { name: 'expiry_date', label: 'Expiry date', type: 'date', list: true },
      { name: 'document_id', label: 'Certificate document', type: 'document' },
      { name: 'verification_url', label: 'Verification URL', type: 'url' },
      { name: 'logo_id', label: 'Logo', type: 'media' },
      { name: 'description', label: 'Description', type: 'text', max: 600 },
    ],
  },
  {
    key: 'awards', table: 'awards', label: 'Awards & recognitions', singular: 'Award', group: 'Trust', icon: 'trophy',
    titleField: 'title', sortable: true,
    fields: [
      { name: 'title', label: 'Award title', type: 'string', required: true, max: 200, list: true, searchable: true },
      { name: 'organization', label: 'Issuing organization', type: 'string', max: 160, list: true },
      { name: 'award_date', label: 'Award date', type: 'date', list: true },
      { name: 'business_unit_id', label: 'Recipient / unit', type: 'ref', ref: 'business_units' },
      { name: 'description', label: 'Description', type: 'text', max: 800, searchable: true },
      { name: 'media_id', label: 'Image', type: 'media' },
      { name: 'document_id', label: 'Evidence document', type: 'document' },
      { name: 'news_id', label: 'Related news', type: 'ref', ref: 'news_articles' },
    ],
  },
  {
    key: 'initiatives', table: 'initiatives', label: 'Sustainability & CSR', singular: 'Initiative', group: 'Trust', icon: 'leaf',
    titleField: 'title', slugFrom: 'title', sortable: true,
    fields: [
      { name: 'title', label: 'Title', type: 'string', required: true, max: 160, list: true, searchable: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true },
      { name: 'pillar', label: 'Pillar', type: 'select', options: opts('environment', 'social', 'safety', 'welfare', 'community'), list: true, filter: true },
      { name: 'summary', label: 'Summary', type: 'text', max: 400, searchable: true },
      { name: 'body', label: 'Body', type: 'richtext' },
      { name: 'metric', label: 'Headline metric', type: 'string', max: 80, help: 'e.g. LEED certified' },
      { name: 'event_date', label: 'Date', type: 'date', list: true },
      { name: 'business_unit_id', label: 'Business unit', type: 'ref', ref: 'business_units' },
      { name: 'evidence_id', label: 'Evidence document', type: 'document' },
      { name: 'media_id', label: 'Image', type: 'media' },
    ],
  },
  {
    key: 'investor_contents', table: 'investor_contents', label: 'Investor information', singular: 'Investor item', group: 'Trust', icon: 'lock',
    titleField: 'title', sortable: true, restricted: true, approvalRequired: true,
    fields: [
      { name: 'title', label: 'Section title', type: 'string', required: true, max: 200, list: true, searchable: true },
      { name: 'content_type', label: 'Type', type: 'select', options: opts('information', 'notice', 'document', 'contact'), list: true, filter: true },
      { name: 'body', label: 'Approved content', type: 'richtext' },
      { name: 'document_id', label: 'Document', type: 'document' },
      { name: 'contact_name', label: 'Enquiry contact name', type: 'string', max: 120 },
      { name: 'contact_email', label: 'Enquiry contact email', type: 'email' },
      { name: 'contact_phone', label: 'Enquiry contact phone', type: 'phone' },
      { name: 'publish_date', label: 'Publish date', type: 'date', list: true },
      { name: 'approval_reference', label: 'Approval reference', type: 'string', max: 160, help: 'Who approved this disclosure' },
    ],
  },

  // ── News & media ─────────────────────────────────────────────────────────
  {
    key: 'news_categories', table: 'news_categories', label: 'News categories', singular: 'News category', group: 'News & media', icon: 'tag',
    titleField: 'name', slugFrom: 'name', sortable: true,
    fields: [
      { name: 'name', label: 'Name', type: 'string', required: true, max: 80, list: true, searchable: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true, list: true },
      { name: 'description', label: 'Description', type: 'text', max: 300 },
    ],
  },
  {
    key: 'news_articles', table: 'news_articles', label: 'News & articles', singular: 'Article', group: 'News & media', icon: 'news',
    titleField: 'title', slugFrom: 'title', duplicable: true, previewPath: '/news/{slug}', revisions: true,
    publishDate: 'publish_date', defaultSort: 'publish_date desc',
    fields: [
      { name: 'title', label: 'Title', type: 'string', required: true, max: 220, list: true, searchable: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true },
      { name: 'category_id', label: 'Category', type: 'ref', ref: 'news_categories', list: true, filter: true },
      { name: 'locale', label: 'Language', type: 'select', options: LOCALES, default: 'en', filter: true },
      { name: 'publish_date', label: 'Publish date', type: 'datetime', required: true, list: true },
      { name: 'event_date', label: 'Date shown on website', type: 'date', list: true, help: 'Original/event date. Leave blank to show no date.' },
      { name: 'author', label: 'Author', type: 'string', max: 120 },
      { name: 'summary', label: 'Summary', type: 'text', max: 400, searchable: true },
      { name: 'body', label: 'Body', type: 'richtext', searchable: true },
      { name: 'cover_id', label: 'Cover image', type: 'media' },
      { name: 'gallery', label: 'Gallery', type: 'media_multi' },
      { name: 'attachment_ids', label: 'Attachments', type: 'refs', ref: 'download_documents' },
      { name: 'business_unit_ids', label: 'Business units', type: 'refs', ref: 'business_units' },
      { name: 'related_ids', label: 'Related news', type: 'refs', ref: 'news_articles' },
      { name: 'featured', label: 'Featured', type: 'bool', default: false, list: true, filter: true },
      { name: 'legacy_url', label: 'Legacy URL (for redirect)', type: 'string', max: 200 },
      ...seo,
    ],
  },
  {
    key: 'videos', table: 'videos', label: 'Videos', singular: 'Video', group: 'News & media', icon: 'play',
    titleField: 'title', sortable: true,
    fields: [
      { name: 'title', label: 'Title', type: 'string', required: true, max: 160, list: true, searchable: true },
      { name: 'provider', label: 'Source', type: 'select', options: opts('youtube', 'vimeo', 'upload'), required: true, list: true, filter: true },
      { name: 'source_url', label: 'YouTube / Vimeo URL', type: 'url', help: 'Only youtube.com, youtu.be and vimeo.com links are embedded' },
      { name: 'media_id', label: 'Uploaded video file', type: 'media', accept: 'video' },
      { name: 'thumbnail_id', label: 'Thumbnail', type: 'media' },
      { name: 'caption', label: 'Caption', type: 'text', max: 300 },
      { name: 'category', label: 'Category', type: 'string', max: 60, filter: true },
    ],
  },
  {
    key: 'download_documents', table: 'download_documents', label: 'Downloads & documents', singular: 'Document', group: 'News & media', icon: 'download',
    titleField: 'title', sortable: true, expiryField: 'expiry_date',
    fields: [
      { name: 'title', label: 'Document title', type: 'string', required: true, max: 200, list: true, searchable: true },
      { name: 'category', label: 'Category', type: 'select', options: opts('company_profile', 'brochure', 'catalogue', 'certificate', 'policy', 'investor', 'other'), list: true, filter: true },
      { name: 'media_id', label: 'File', type: 'media', accept: 'document', required: true },
      { name: 'language', label: 'Language', type: 'select', options: LOCALES, default: 'en' },
      { name: 'version', label: 'Version', type: 'string', max: 20, list: true },
      { name: 'issue_date', label: 'Issue date', type: 'date' },
      { name: 'expiry_date', label: 'Expiry date', type: 'date' },
      { name: 'visibility', label: 'Visibility', type: 'select', options: opts('public', 'private'), default: 'public', list: true, filter: true },
      { name: 'is_active', label: 'Active version', type: 'bool', default: true, list: true },
      { name: 'supersedes_id', label: 'Supersedes', type: 'ref', ref: 'download_documents' },
      { name: 'description', label: 'Description', type: 'text', max: 400 },
      { name: 'download_count', label: 'Downloads', type: 'int', readonly: true, list: true, default: 0 },
    ],
  },

  // ── Careers ──────────────────────────────────────────────────────────────
  {
    key: 'vacancies', table: 'vacancies', label: 'Careers', singular: 'Vacancy', group: 'Careers', icon: 'briefcase',
    titleField: 'title', slugFrom: 'title', duplicable: true, featureFlag: 'modules.careers_enabled',
    publishWindow: { end: 'deadline' },
    fields: [
      { name: 'title', label: 'Job title', type: 'string', required: true, max: 160, list: true, searchable: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, unique: true },
      { name: 'department', label: 'Department', type: 'string', max: 80, list: true, filter: true },
      { name: 'location', label: 'Location', type: 'string', max: 120, list: true },
      { name: 'business_unit_id', label: 'Business unit', type: 'ref', ref: 'business_units' },
      { name: 'job_type', label: 'Job type', type: 'select', options: opts('full_time', 'part_time', 'contract', 'internship') },
      { name: 'description', label: 'Job description', type: 'richtext', searchable: true },
      { name: 'requirements', label: 'Requirements', type: 'richtext' },
      { name: 'deadline', label: 'Application deadline', type: 'datetime', list: true },
      { name: 'apply_url', label: 'External application link', type: 'url', help: 'Leave blank to use the website application form' },
    ],
  },

  // ── Site ──────────────────────────────────────────────────────────────────
  {
    key: 'navigation_items', table: 'navigation_items', label: 'Navigation & footer', singular: 'Menu item', group: 'Site', icon: 'menu',
    titleField: 'label', sortable: true,
    fields: [
      { name: 'menu', label: 'Menu', type: 'select', required: true, options: opts('header', 'footer_company', 'footer_business', 'footer_resources', 'legal'), list: true, filter: true },
      { name: 'label', label: 'Label', type: 'string', required: true, max: 60, list: true, searchable: true },
      { name: 'url', label: 'Destination', type: 'url', required: true, list: true },
      { name: 'parent_id', label: 'Parent item', type: 'ref', ref: 'navigation_items' },
      { name: 'description', label: 'Mega-menu description', type: 'string', max: 120 },
      { name: 'new_tab', label: 'Open in new tab', type: 'bool', default: false },
    ],
  },
  {
    key: 'redirects', table: 'redirects', label: 'Redirects', singular: 'Redirect', group: 'Site', icon: 'redirect',
    titleField: 'from_path',
    fields: [
      { name: 'from_path', label: 'From path', type: 'string', required: true, unique: true, max: 300, list: true, searchable: true, help: 'e.g. /news.php?news_id=139' },
      { name: 'to_path', label: 'To path', type: 'url', required: true, list: true },
      { name: 'status_code', label: 'Type', type: 'select', options: [{ value: '301', label: '301 Permanent' }, { value: '302', label: '302 Temporary' }], default: '301', list: true },
    ],
  },
];

export const MODULE_MAP: Record<string, ModuleDef> = Object.fromEntries(MODULES.map((m) => [m.key, m]));

// System tables with custom screens (not generated CRUD)
export const SYSTEM_MODULES: string[] = ['media', 'enquiries', 'users', 'roles', 'audit', 'settings', 'dashboard'];

// Actions used by RBAC. "approve" is publish rights; "restricted" modules need explicit grants.
export const ACTIONS: string[] = ['view', 'create', 'edit', 'publish', 'delete', 'export', 'approve'];

export function fieldsOf(mod: ModuleDef): FieldDef[] { return mod.fields; }

// Which (module, field) pairs reference a target module, used for safe-deletion checks.
export interface ModuleReference { module: ModuleDef; field: FieldDef }

export function referencesTo(targetKey: string): ModuleReference[] {
  const out: ModuleReference[] = [];
  for (const m of MODULES) {
    for (const f of m.fields) {
      if ((f.type === 'ref' || f.type === 'refs') && f.ref === targetKey) out.push({ module: m, field: f });
      if (f.type === 'document' && targetKey === 'download_documents') out.push({ module: m, field: f });
      if ((f.type === 'media' || f.type === 'media_multi') && targetKey === 'media') out.push({ module: m, field: f });
    }
  }
  return out;
}
