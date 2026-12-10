import { Fragment, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { get, qs, download, fmtDate } from '../api.js';
import { useApp } from '../App.jsx';
import { Empty, L, Pager, Spinner, useAsync } from '../ui.jsx';
import type { ListResult } from '../types';

/** A row of audit_logs as returned by GET /api/admin/audit (bigserial id arrives as a string). */
interface AuditEntry {
  id: string; created_at: string; user_email: string | null; action: string; module: string;
  record_id: string | null; summary: string | null; ip: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null;
}

export default function Audit() {
  const { meta } = useApp();
  const [sp, setSp] = useSearchParams();
  const p = Object.fromEntries(['module', 'action', 'user', 'from', 'to', 'page'].map((k) => [k, sp.get(k) || '']));
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); setSp(n, { replace: true }); };
  const { data, loading } = useAsync(() => get<ListResult<AuditEntry>>(`/api/admin/audit${qs(p)}`), [sp.toString()]);
  const [open, setOpen] = useState<string | null>(null);
  const modules = ['auth', 'media', 'enquiries', 'users', 'roles', 'settings', ...meta.modules.map((m) => m.key)];
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Administration</div><h1>Audit log</h1><p>A read-only record of sign-ins, content changes, publishing, permission changes, file changes and exports.</p></div>
        <div className="actions">{meta.can.audit.export && <button className="btn" onClick={() => download(`/api/admin/audit/export.csv${qs({ ...p, page: undefined })}`)}><L.FileDown /> Export CSV</button>}</div>
      </div>
      <div className="card">
        <div className="toolbar">
          <select className="input sm" style={{ width: 'auto' }} value={p.module} onChange={(e) => set('module', e.target.value)} aria-label="Module"><option value="">All modules</option>{modules.map((m) => <option key={m}>{m}</option>)}</select>
          <input className="input sm" style={{ width: 170 }} placeholder="Action (e.g. login)" value={p.action} onChange={(e) => set('action', e.target.value)} aria-label="Action" />
          <input className="input sm" style={{ width: 200 }} placeholder="User email" value={p.user} onChange={(e) => set('user', e.target.value)} aria-label="User" />
          <input className="input sm" type="date" style={{ width: 'auto' }} value={p.from} onChange={(e) => set('from', e.target.value)} aria-label="From" />
          <input className="input sm" type="date" style={{ width: 'auto' }} value={p.to} onChange={(e) => set('to', e.target.value)} aria-label="To" />
        </div>
        {loading && !data ? <Spinner /> : !data!.items.length ? <Empty icon="history" title="No matching entries" /> : (
          <div className="table-wrap"><table className="t">
            <thead><tr><th>When</th><th>User</th><th>Action</th><th>Module</th><th>Details</th><th>IP</th></tr></thead>
            <tbody>{data!.items.map((a) => (
              <Fragment key={a.id}>
                <tr className={a.before || a.after ? 'clickable' : ''} onClick={() => (a.before || a.after) && setOpen(open === a.id ? null : a.id)}>
                  <td className="small" style={{ whiteSpace: 'nowrap' }}>{fmtDate(a.created_at, true)}</td>
                  <td>{a.user_email || <span className="muted">system</span>}</td>
                  <td><span className={`badge plain ${/fail|lock|delete|blocked/.test(a.action) ? 'failed' : /publish|login$|create/.test(a.action) ? 'published' : ''}`}>{a.action.replace(/_/g, ' ')}</span></td>
                  <td>{a.module}{a.record_id ? <span className="muted"> #{a.record_id}</span> : ''}</td>
                  <td className="small">{a.summary}{(a.before || a.after) && <L.ChevronDown size={14} style={{ marginLeft: 4, verticalAlign: 'middle' }} />}</td>
                  <td className="small muted">{a.ip}</td>
                </tr>
                {open === a.id && <tr><td colSpan={6} style={{ background: '#f8fafc' }}><div className="grid g2">
                  <div><div className="small muted mb" style={{ marginBottom: 6 }}>Before</div><pre className="diff">{JSON.stringify(a.before, null, 2)}</pre></div>
                  <div><div className="small muted" style={{ marginBottom: 6 }}>After</div><pre className="diff">{JSON.stringify(a.after, null, 2)}</pre></div>
                </div></td></tr>}
              </Fragment>
            ))}</tbody>
          </table></div>
        )}
        {data && data.total > data.pageSize && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(x: number) => set('page', String(x))} />}
      </div>
    </>
  );
}
