import { useState } from 'react';
import { get, put, fmtDate } from '../api.js';
import type { ApiError } from '../api.js';
import { useApp } from '../App.jsx';
import { MediaField } from '../fields.jsx';
import { Badge, L, Spinner, useAsync, useToast } from '../ui.jsx';
import type { FieldErrors } from '../types';

/** A setting's stored jsonb value: string, number, boolean, string list or media id depending on its type. */
type SettingValue = any; // genuinely loose JSON, shape depends on SettingRow.type

/** A row of site_settings (GET /api/admin/settings). */
interface SettingRow {
  key: string; value: SettingValue; grp: string; label: string; type: string;
  help: string | null; sensitive: boolean; sort_order: number; updated_at: string;
}

/** A row of email_outbox (GET /api/admin/outbox). */
interface OutboxRow {
  id: number; to_addr: string; subject: string; status: string; error: string | null;
  attempts: number; related: string | null; created_at: string; sent_at: string | null;
}

const GROUP_LABEL: Record<string, string> = { site: 'Site identity', contact: 'Official contact details', social: 'Social links', seo: 'SEO defaults', hero: 'Hero slider behaviour', home: 'Homepage text', pages: 'Page header photos', modules: 'Modules', forms: 'Forms & notifications', security: 'Security', theme: 'Theme' };

export default function Settings() {
  const { meta } = useApp();
  const can = meta.can.settings;
  const toast = useToast();
  const { data, loading, reload } = useAsync(() => get<{ items: SettingRow[] }>('/api/admin/settings'), []);
  const outbox = useAsync(() => get<{ items: OutboxRow[] }>('/api/admin/outbox'), []);
  const [vals, setVals] = useState<Record<string, SettingValue>>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [tab, setTab] = useState('site');
  if (loading && !data) return <Spinner />;
  const groups = [...new Set(data!.items.map((s) => s.grp))];
  const v = (s: SettingRow) => (s.key in vals ? vals[s.key] : s.value);
  const set = (k: string) => (x: SettingValue) => setVals({ ...vals, [k]: x });
  const save = async () => {
    setErrors({});
    try { await put('/api/admin/settings', { values: vals }); setVals({}); toast('Settings saved and the website refreshed', 'ok'); reload(); } catch (e) { setErrors((e as ApiError).errors || {}); toast((e as ApiError).message, 'err'); }
  };
  const input = (s: SettingRow) => {
    const val = v(s);
    const dis = !can.edit;
    switch (s.type) {
      case 'bool': return <label className="switch"><input type="checkbox" checked={!!val} disabled={dis} onChange={(e) => set(s.key)(e.target.checked)} /> {val ? 'On' : 'Off'}</label>;
      case 'text': return <textarea className="input" rows={4} value={val ?? ''} disabled={dis} onChange={(e) => set(s.key)(e.target.value)} />;
      case 'number': return <input className="input" type="number" value={val ?? ''} disabled={dis} onChange={(e) => set(s.key)(e.target.value)} />;
      case 'media': return <MediaField value={val} onChange={set(s.key)} />;
      case 'list': return <input className="input" value={Array.isArray(val) ? val.join(', ') : val || ''} disabled={dis} onChange={(e) => set(s.key)(e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} />;
      default: return <input className="input" type={s.type === 'email' ? 'email' : 'text'} value={val ?? ''} disabled={dis} onChange={(e) => set(s.key)(e.target.value)} />;
    }
  };
  const dirty = Object.keys(vals).length > 0;
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Administration</div><h1>Settings</h1><p>Site-wide text, contact details and behaviour. Every change is logged in the audit trail.</p></div>
        <div className="actions">{can.edit && <button className="btn primary" disabled={!dirty} onClick={save}><L.Save /> Save changes</button>}</div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '230px 1fr' }}>
        <div className="card" style={{ alignSelf: 'start', padding: 8 }}>
          {[...groups, 'email'].map((g) => (
            <button key={g} className={`btn ghost block ${tab === g ? 'on' : ''}`} style={{ justifyContent: 'flex-start', background: tab === g ? 'var(--steel-50)' : '', color: tab === g ? 'var(--steel-700)' : '' }} onClick={() => setTab(g)}>
              {g === 'email' ? 'Email delivery log' : GROUP_LABEL[g] || g}
            </button>
          ))}
        </div>
        <div className="card"><div className="card-b">
          {tab === 'email' ? (
            <>
              <div className="section-title">Email delivery log</div>
              <p className="small muted">Enquiries are saved before any email is attempted. Configure SMTP in <code>server/.env</code> to deliver queued messages.</p>
              <table className="t"><thead><tr><th>When</th><th>To</th><th>Subject</th><th>Status</th></tr></thead>
                <tbody>{(outbox.data?.items || []).map((m) => <tr key={m.id}><td className="small">{fmtDate(m.created_at, true)}</td><td>{m.to_addr}</td><td className="small">{m.subject}</td><td><Badge s={m.status} />{m.error && <div className="small" style={{ color: 'var(--bad)' }}>{m.error}</div>}</td></tr>)}</tbody></table>
            </>
          ) : (
            <>
              <div className="section-title">{GROUP_LABEL[tab] || tab}</div>
              {data!.items.filter((s) => s.grp === tab).map((s) => (
                <div key={s.key} className={`field ${errors[s.key] ? 'has-err' : ''}`}>
                  <label>{s.label}{s.sensitive && <L.Lock size={13} color="var(--muted)" />}</label>
                  {input(s)}
                  {s.help && <span className="help">{s.help}</span>}
                  {errors[s.key] && <span className="err">{errors[s.key]}</span>}
                  <span className="help" style={{ fontSize: 11 }}><code>{s.key}</code> · updated {fmtDate(s.updated_at)}</span>
                </div>
              ))}
            </>
          )}
        </div></div>
      </div>
    </>
  );
}
