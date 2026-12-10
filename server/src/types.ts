// Shared types for the API. Type-only module: import with `import type { … } from './types.ts'`.

/** A database row with dynamic columns (module tables are generated from the registry). */
export type Row = Record<string, any>;

// ── Module registry ─────────────────────────────────────────────────────────
export type FieldType =
  | 'string' | 'text' | 'richtext' | 'int' | 'decimal' | 'date' | 'datetime' | 'bool'
  | 'select' | 'slug' | 'url' | 'email' | 'phone' | 'media' | 'document' | 'ref' | 'refs'
  | 'media_multi' | 'json' | 'keyvalue' | 'blocks';

export interface FieldOption { value: string; label: string }

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Max length (strings) */
  max?: number;
  /** Min value (decimal) */
  min?: number;
  /** Max value (decimal) */
  max_value?: number;
  list?: boolean;
  searchable?: boolean;
  filter?: boolean;
  unique?: boolean;
  readonly?: boolean;
  group?: string;
  help?: string;
  options?: FieldOption[];
  default?: string | number | boolean;
  /** Target module key for ref / refs */
  ref?: string;
  /** Accepted media kinds, e.g. 'image,video' */
  accept?: string;
  /** RBAC action required to set this field (e.g. 'approve') */
  perm?: string;
}

export interface ModuleDef {
  key: string;
  table: string;
  label: string;
  singular: string;
  group: string;
  icon: string;
  titleField: string;
  fields: FieldDef[];
  slugFrom?: string;
  sortable?: boolean;
  duplicable?: boolean;
  revisions?: boolean;
  restricted?: boolean;
  approvalRequired?: boolean;
  previewPath?: string;
  publishWindow?: { start?: string; end?: string };
  publishDate?: string;
  expiryField?: string;
  defaultSort?: string;
  /** Extra SQL condition for public visibility */
  publicExtra?: string;
  /** Setting key that must be truthy for the module to be public */
  featureFlag?: string;
}

export type Status = 'draft' | 'pending' | 'published' | 'unpublished' | 'archived';
export type Action = 'view' | 'create' | 'edit' | 'publish' | 'delete' | 'export' | 'approve';

// ── Auth / RBAC ─────────────────────────────────────────────────────────────
/** role.permissions = { __all: true } | { "*": [actions], "<module>": [actions] } */
export interface Permissions {
  __all?: boolean;
  [moduleKey: string]: string[] | boolean | undefined;
}

/** Anything `can()` can check: needs a permissions object. */
export interface PermissionHolder { permissions?: Permissions | null }

/** The signed-in user attached to `req.user` by requireAuth (users ⋈ roles). */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  status: string;
  mfa_enabled: boolean;
  must_change_password: boolean;
  last_login_at: Date | null;
  role: string;
  role_label: string;
  permissions: Permissions;
}

/** A row of the sessions table, attached to `req.session` by requireAuth. */
export interface SessionRow {
  id: string;
  user_id: number;
  created_at: Date;
  last_seen_at: Date;
  expires_at: Date;
  mfa_passed: boolean;
  ip: string | null;
  user_agent: string | null;
  revoked: boolean;
}

// ── Express augmentation ────────────────────────────────────────────────────
declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth on /api/admin and authenticated /api/auth routes. */
      user?: AuthUser;
      /** Set by requireAuth. */
      session?: SessionRow;
      /** Set by getModule (crud.ts) from :module. */
      mod?: ModuleDef;
    }
  }
}

// ── Settings ────────────────────────────────────────────────────────────────
/** A site_settings definition (seed.ts → upsertSetting). */
export interface SettingDef {
  key: string;
  grp: string;
  label: string;
  type?: string;
  value?: unknown;
  help?: string | null;
  sensitive?: boolean;
  sort?: number;
}
