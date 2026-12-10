import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { get, fmtDate, timeAgo } from '../api.js';
import { useApp } from '../App.jsx';
import { Badge, Icon, L, Spinner, useAsync } from '../ui.jsx';
import type { ContentStatus, Reference } from '../types';

/** Per-module status counts: key/label/group plus one numeric entry per status present. */
type ModuleCounts = { key: string; label: string; group: string } & Partial<Record<ContentStatus, number>>;

/** Response of GET /api/admin/dashboard. */
interface DashboardData {
  counts: ModuleCounts[];
  pendingApproval: (Reference & { updated_at: string })[];
  expiring: { id: number; name: string; expiry_date: string; status: string }[];
  reviewsDue: (Reference & { review_date: string })[];
  enquiries: { new: number; open: number; period: number; byType: { type: string; n: number }[] } | null;
  activity: { id: number; user_email: string | null; action: string; module: string; record_id: string | null; summary: string | null; created_at: string }[];
  recent: (Reference & { status: ContentStatus; updated_at: string })[];
  health: { failed_emails: number; queued_emails: number; failed_logins_24h: number } | null;
}

const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

export default function Dashboard() {
  const { me, meta } = useApp();
  const [days, setDays] = useState(30);
  const nav = useNavigate();
  const { data, loading } = useAsync(() => get<DashboardData>(`/api/admin/dashboard?days=${days}`), [days]);
  if (loading && !data) return <Spinner />;
  const d = data!;
  const total = (k: ContentStatus) => d.counts.reduce((a, c) => a + (c[k] || 0), 0);
  const mod = (k: string) => meta.modules.find((m) => m.key === k);
  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">{fmtDate(new Date())}</div>
          <h1>{hello()}, {me.user.name.split(' ')[0]}</h1>
          <p>Here is what is happening across the Ananta Companies website.</p>
        </div>
        <div className="actions">
          <select className="input sm" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Date range" style={{ width: 150 }}>
            <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option>
          </select>
          {mod('news_articles')?.can.create && <Link className="btn primary" to="/content/news_articles/new"><L.Plus /> New article</Link>}
        </div>
      </div>

      <div className="grid g4 mb">
        <div className="card kpi accent"><div className="label">Published items</div><div className="value">{total('published')}</div><div className="sub">across {d.counts.length} modules</div></div>
        <div className="card kpi"><div className="label">Drafts</div><div className="value">{total('draft')}</div><div className="sub">{total('unpublished')} unpublished · {total('archived')} archived</div></div>
        <div className="card kpi"><div className="label">Awaiting approval</div><div className="value">{total('pending')}</div><div className="sub">submitted for review</div></div>
        {d.enquiries ? (
          <Link to="/enquiries?status=new" className="card kpi" style={{ color: 'inherit' }}><div className="label">New enquiries</div><div className="value">{d.enquiries.new}</div><div className="sub">{d.enquiries.open} open · {d.enquiries.period} in period</div></Link>
        ) : <div className="card kpi"><div className="label">Expiring certificates</div><div className="value">{d.expiring.length}</div><div className="sub">within 90 days</div></div>}
      </div>

      {d.health && (d.health.failed_emails > 0 || d.health.failed_logins_24h > 5) && (
        <div className="alert warn mb"><L.AlertTriangle /><div>
          {d.health.failed_emails > 0 && <div><b>{d.health.failed_emails}</b> notification email(s) failed. Enquiries are safe in the inbox; check SMTP settings in <code>server/.env</code>.</div>}
          {d.health.failed_logins_24h > 5 && <div><b>{d.health.failed_logins_24h}</b> failed sign-ins in the last 24 hours. <Link to="/audit?action=login_failed">Review</Link></div>}
        </div></div>
      )}

      <div className="grid" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
        <div className="grid">
          <div className="card">
            <div className="card-h"><L.LayoutGrid size={18} /><h3>Content overview</h3></div>
            <div className="table-wrap">
              <table className="t">
                <thead><tr><th>Module</th><th>Published</th><th>Draft</th><th>Pending</th><th style={{ width: '30%' }}>Mix</th></tr></thead>
                <tbody>
                  {d.counts.filter((c) => Object.keys(c).length > 3).map((c) => {
                    const sum = (['published', 'draft', 'pending', 'unpublished', 'archived'] as const).reduce((a, k) => a + (c[k] || 0), 0) || 1;
                    return (
                      <tr key={c.key} className="clickable" onClick={() => nav(`/content/${c.key}`)}>
                        <td className="title"><span className="row"><Icon name={mod(c.key)?.icon} size={16} color="var(--steel)" /> {c.label}</span></td>
                        <td>{c.published || 0}</td><td>{c.draft || 0}</td><td>{c.pending ? <Badge s="pending">{c.pending}</Badge> : 0}</td>
                        <td><div className="bar">
                          <span style={{ width: `${((c.published || 0) / sum) * 100}%`, background: 'var(--ok)' }} />
                          <span style={{ width: `${((c.pending || 0) / sum) * 100}%`, background: 'var(--warn)' }} />
                          <span style={{ width: `${((c.draft || 0) / sum) * 100}%`, background: '#aab7c4' }} />
                        </div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {d.activity.length > 0 && (
            <div className="card">
              <div className="card-h"><L.History size={18} /><h3>Recent activity</h3><Link className="muted small" to="/audit">Full audit log →</Link></div>
              <div className="card-b"><ul className="timeline">
                {d.activity.map((a) => (
                  <li key={a.id}><b>{a.user_email || 'System'}</b> <span className="muted">{a.action.replace(/_/g, ' ')}</span> {a.summary || `${a.module} #${a.record_id}`}<div className="small muted">{timeAgo(a.created_at)}</div></li>
                ))}
              </ul></div>
            </div>
          )}
        </div>

        <div className="grid" style={{ alignContent: 'start' }}>
          <div className="card">
            <div className="card-h"><L.Clock size={18} /><h3>Awaiting approval</h3></div>
            <div className="card-b" style={{ paddingTop: 6, paddingBottom: 6 }}>
              {d.pendingApproval.length ? <ul className="list-plain">{d.pendingApproval.map((p) => (
                <li key={`${p.module}${p.id}`}><span className="dot" style={{ background: 'var(--warn)' }} /><div style={{ minWidth: 0 }}><Link to={`/content/${p.module}/${p.id}`} className="title">{p.title}</Link><div className="small muted">{p.label} · {timeAgo(p.updated_at)}</div></div></li>
              ))}</ul> : <p className="muted small">Nothing is waiting for review.</p>}
            </div>
          </div>
          {d.expiring.length > 0 && (
            <div className="card">
              <div className="card-h"><L.BadgeAlert size={18} /><h3>Certificates expiring</h3></div>
              <div className="card-b" style={{ paddingTop: 6, paddingBottom: 6 }}><ul className="list-plain">{d.expiring.map((c) => {
                const expired = new Date(c.expiry_date) < new Date();
                return <li key={c.id}><span className="dot" style={{ background: expired ? 'var(--bad)' : 'var(--warn)' }} /><Link to={`/content/certifications/${c.id}`} className="title">{c.name}</Link><span className="muted small" style={{ marginLeft: 'auto' }}>{expired ? 'Expired' : 'Expires'} {fmtDate(c.expiry_date)}</span></li>;
              })}</ul></div>
            </div>
          )}
          {d.reviewsDue.length > 0 && (
            <div className="card">
              <div className="card-h"><L.CalendarClock size={18} /><h3>Reviews due</h3><span className="muted small">{d.reviewsDue.length}</span></div>
              <div className="card-b" style={{ paddingTop: 6, paddingBottom: 6 }}><ul className="list-plain">{d.reviewsDue.slice(0, 8).map((r) => (
                <li key={`${r.module}${r.id}`}><span className="dot" /><div style={{ minWidth: 0 }}><Link to={`/content/${r.module}/${r.id}`} className="title">{r.title}</Link><div className="small muted">{r.label} · review by {fmtDate(r.review_date)}</div></div></li>
              ))}</ul></div>
            </div>
          )}
          {(d.enquiries?.byType?.length ?? 0) > 0 && (
            <div className="card">
              <div className="card-h"><L.Inbox size={18} /><h3>Enquiries by type</h3></div>
              <div className="card-b">{d.enquiries!.byType.map((t) => <div key={t.type} className="row" style={{ justifyContent: 'space-between', padding: '4px 0' }}><span style={{ textTransform: 'capitalize' }}>{t.type}</span><b>{t.n}</b></div>)}</div>
            </div>
          )}
          <div className="card">
            <div className="card-h"><L.PenLine size={18} /><h3>Recently updated</h3></div>
            <div className="card-b" style={{ paddingTop: 6, paddingBottom: 6 }}><ul className="list-plain">{d.recent.map((r) => (
              <li key={`${r.module}${r.id}`}><Badge s={r.status} /><div style={{ minWidth: 0, flex: 1 }}><Link to={`/content/${r.module}/${r.id}`} className="title" style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.title}</Link><div className="small muted">{r.label} · {timeAgo(r.updated_at)}</div></div></li>
            ))}</ul></div>
          </div>
        </div>
      </div>
    </>
  );
}
