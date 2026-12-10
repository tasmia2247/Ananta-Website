import { many, one, q } from './db.ts';
import type { SettingDef } from './types.ts';

type SettingsMap = Record<string, unknown>;

let cache: SettingsMap | null = null;
let cachedAt = 0;

export async function allSettings(): Promise<SettingsMap> {
  if (!cache || Date.now() - cachedAt > 10_000) {
    const rows = await many<{ key: string; value: unknown }>('SELECT key, value FROM site_settings');
    cache = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    cachedAt = Date.now();
  }
  return cache;
}

export async function getSetting(key: string): Promise<any> {
  return (await allSettings())[key];
}

export function bustSettings(): void { cache = null; }

// Settings exposed to the public website (never "sensitive" ones).
export async function publicSettings(): Promise<SettingsMap> {
  const rows = await many<{ key: string; value: unknown }>(`SELECT key, value FROM site_settings WHERE NOT sensitive AND grp IN ('site','contact','social','seo','hero','home','pages','modules','theme')`);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function upsertSetting(def: SettingDef): Promise<void> {
  const exists = await one('SELECT key FROM site_settings WHERE key = $1', [def.key]);
  if (exists) {
    await q('UPDATE site_settings SET grp=$2, label=$3, type=$4, help=$5, sensitive=$6, sort_order=$7 WHERE key=$1',
      [def.key, def.grp, def.label, def.type || 'string', def.help || null, !!def.sensitive, def.sort || 0]);
  } else {
    await q('INSERT INTO site_settings (key, value, grp, label, type, help, sensitive, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [def.key, JSON.stringify(def.value ?? null), def.grp, def.label, def.type || 'string', def.help || null, !!def.sensitive, def.sort || 0]);
  }
}
