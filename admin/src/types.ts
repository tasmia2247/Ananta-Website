// Shapes of the admin API as the server returns them (see server/src/crud.js,
// server/src/modules.js and server/src/routes/*.js).

/** Permission action names (server/src/modules.js ACTIONS). */
export type Action = 'view' | 'create' | 'edit' | 'publish' | 'delete' | 'export' | 'approve';

/** Per-action booleans for one module or system screen. */
export type CanMap = Record<Action, boolean>;

/** Raw role permissions: `{ __all: true }` or `{ "*": [actions], "<module>": [actions] }`. */
export interface Permissions {
  __all?: boolean;
  [moduleKey: string]: string[] | boolean | undefined;
}

/** Content status lifecycle (server/src/modules.js STATUSES). */
export type ContentStatus = 'draft' | 'pending' | 'published' | 'unpublished' | 'archived';

// ── Session ────────────────────────────────────────────────────────────────
/** The signed-in user as returned inside GET /api/auth/me. */
export interface MeUser {
  id: number;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
}

/** GET /api/auth/me */
export interface Me {
  user: MeUser;
  permissions: Permissions;
  mustChangePassword: boolean;
  mfaSetupRequired: boolean;
  sessionIdleMinutes: number;
}

// ── Module schema (GET /api/admin/meta) ────────────────────────────────────
export type FieldType =
  | 'string' | 'text' | 'richtext' | 'int' | 'decimal' | 'date' | 'datetime' | 'bool' | 'select' | 'slug'
  | 'url' | 'email' | 'phone' | 'media' | 'document' | 'ref' | 'refs' | 'media_multi' | 'json' | 'keyvalue' | 'blocks';

export interface SelectOption {
  value: string;
  label: string;
}

/** One field of a content module, as sent to the admin by moduleMeta(). */
export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Max length (strings) */
  max?: number;
  min?: number;
  max_value?: number;
  help?: string;
  group?: string;
  list?: boolean;
  searchable?: boolean;
  filter?: boolean;
  unique?: boolean;
  default?: unknown;
  options?: SelectOption[];
  /** Target module key for ref/refs fields */
  ref?: string;
  /** Comma-separated media kinds for media fields, e.g. "image,video" */
  accept?: string;
  slugFrom?: string;
  /** Source field for slug placeholder (set client-side by EditView) */
  from?: string;
  readonly?: boolean;
  /** False when the user lacks the field's extra permission */
  editable?: boolean;
}

/** One content module as returned by GET /api/admin/meta (moduleMeta). */
export interface ModuleMeta {
  key: string;
  label: string;
  singular: string;
  group: string;
  icon: string;
  titleField: string;
  sortable: boolean;
  duplicable: boolean;
  revisions: boolean;
  preview: boolean;
  expiryField: string | null;
  approvalRequired: boolean;
  restricted: boolean;
  featureFlag: string | null;
  fields: FieldDef[];
  can: CanMap;
}

export type SystemScreen = 'media' | 'enquiries' | 'users' | 'roles' | 'audit' | 'settings';

/** GET /api/admin/meta */
export interface Meta {
  modules: ModuleMeta[];
  system: { dashboard: boolean } & Record<SystemScreen, boolean>;
  can: Record<SystemScreen, CanMap>;
}

// ── Records ────────────────────────────────────────────────────────────────
/** A content record: governance columns plus the module's dynamic fields. */
export interface ContentRecord {
  id: number;
  status?: ContentStatus;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
  [field: string]: any; // dynamic per-module field values
}

/** GET /api/admin/content/:module/options */
export interface RefOption {
  id: number;
  label: string;
  status: ContentStatus | string;
}

/** A record that references another one (409 on delete, and record detail). */
export interface Reference {
  module: string;
  label: string;
  id: number;
  title: string;
}

/** Paged list responses: { items, total, page, pageSize, ... } */
export interface ListResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  /** Count per status (content and enquiry lists) */
  counts?: Record<string, number>;
}

// ── Media ──────────────────────────────────────────────────────────────────
export type MediaKind = 'image' | 'video' | 'document' | string;

/** A row of media_assets. */
export interface MediaAsset {
  id: number;
  filename: string;
  original_name: string | null;
  path: string;
  mime: string;
  kind: MediaKind;
  size: number;
  width: number | null;
  height: number | null;
  /** Resized variants keyed by width, e.g. { 480: "/uploads/...", 960: "..." } */
  variants: Record<string | number, string>;
  title: string | null;
  alt_text: string | null;
  caption: string | null;
  category: string | null;
  is_private: boolean;
  status: string;
  palette?: unknown;
  replaced_at: string | null;
  created_by: number | null;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
}

// ── Field value shapes ─────────────────────────────────────────────────────
/** One row of a keyvalue field. */
export interface KeyValueRow {
  label?: string;
  value?: string;
}

export type BlockType = 'text' | 'image' | 'quote' | 'stats' | 'cta' | 'columns';

/** One block of a blocks field. */
export interface Block {
  type: BlockType;
  title?: string;
  body?: string;
  cite?: string;
  media_id?: number | null;
  cta_label?: string;
  cta_url?: string;
  items?: KeyValueRow[];
}

/** Field-name → message map returned with 422 validation errors. */
export type FieldErrors = Record<string, string>;

// ── Shared component contracts ─────────────────────────────────────────────
/**
 * Props for pages/MediaLibrary's MediaPickerModal, as fields.tsx calls it:
 * single pick → onPick(asset); `multi` → onPick(assets[]).
 */
export type MediaPickerModalProps = {
  /** Lock the library to one kind ('image' | 'video' | 'document'); '' = any */
  kind?: string;
  onClose: () => void;
} & (
  | { multi?: false; onPick: (asset: MediaAsset) => void }
  | { multi: true; onPick: (assets: MediaAsset[]) => void }
);
