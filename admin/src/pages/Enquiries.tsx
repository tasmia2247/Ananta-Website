import { Fragment, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { get, patch, post, del, qs, download, fmtDate, timeAgo } from '../api.js';
import { useApp } from '../App.jsx';
import { Badge, Empty, L, Pager, Spinner, useAsync, useConfirm, useDebounced, useToast } from '../ui.jsx';
import type { ListResult } from '../types';

const STATUSES = ['new', 'assigned', 'in_progress', 'replied', 'closed', 'spam'];
const TYPES = ['buyer', 'investor', 'supplier', 'career', 'general'];
/** Inbox row from GET /api/admin/enquiries. */
interface EnquiryRow {
  id: number; type: string; name: string; company: string | null; email: string; subject: string | null;
  status: string; created_at: string; email_status: string | null; assigned_name: string | null;
}

/** Full enquiry from GET /api/admin/enquiries/:id (enquiries.* plus joined names). */
interface Enquiry extends EnquiryRow {
  country: string | null; phone: string | null; product_interest: string | null; estimated_requirement: string | null;
  material_category: string | null; position: string | null; vacancy_id: number | null; message: string | null;
  cv_media_id: number | null; cv_name: string | null; consent: boolean; assigned_to: number | null; source_page: string | null;
}

interface EnquiryEvent {
  id: number; enquiry_id: number; user_id: number | null; user_name: string | null; kind: 'note' | 'status' | 'assign' | string;
  body: string | null; from_value: string | null; to_value: string | null; created_at: string;
}

interface EnquiryDetailData { item: Enquiry; events: EnquiryEvent[]; assignees: { id: number; name: string }[] }

const TYPE_ICON: Record<string, L.LucideIcon> = { buyer: L.ShoppingBag, investor: L.Landmark, supplier: L.Truck, career: L.GraduationCap, general: L.MessageSquare };

export default function Enquiries() {
  const { meta } = useApp();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [search, setSearch] = useState(sp.get('q') || '');
  const q = useDebounced(search);
  const params = { status: sp.get('status') ?? '', type: sp.get('type') || '', assigned: sp.get('assigned') || '', from: sp.get('from') || '', to: sp.get('to') || '', page: sp.get('page') || 1, q };
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); setSp(n, { replace: true }); };
  const { data, loading } = useAsync(() => get<ListResult<EnquiryRow>>(`/api/admin/enquiries${qs(params)}`), [sp.toString(), q]);
  const tabs: [string, string][] = [['', 'Open'], ...STATUSES.map((s): [string, string] => [s, s.replace('_', ' ')]), ['all', 'All']];
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Inbox</div><h1>Enquiries</h1><p>Submissions from the website contact forms. They are private and never shown publicly.</p></div>
        <div className="actions">{meta.can.enquiries.export && <button className="btn" onClick={() => download(`/api/admin/enquiries/export.csv${qs({ ...params, page: undefined })}`)}><L.FileDown /> Export CSV</button>}</div>
      </div>
      <div className="card">
        <div className="tabs">{tabs.map(([v, l]) => <button key={v} className={params.status === v ? 'on' : ''} onClick={() => set('status', v)} style={{ textTransform: 'capitalize' }}>{l}{v && data?.counts?.[v] ? <span className="n">{data.counts[v]}</span> : null}</button>)}</div>
        <div className="toolbar">
          <div className="search"><L.Search /><input className="input sm" placeholder="Search name, email, company, message…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search enquiries" /></div>
          <select className="input sm" style={{ width: 'auto' }} value={params.type} onChange={(e) => set('type', e.target.value)} aria-label="Type"><option value="">All types</option>{TYPES.map((t) => <option key={t} value={t} style={{ textTransform: 'capitalize' }}>{t}</option>)}</select>
          <select className="input sm" style={{ width: 'auto' }} value={params.assigned} onChange={(e) => set('assigned', e.target.value)} aria-label="Assigned"><option value="">Anyone</option><option value="me">Assigned to me</option></select>
          <input className="input sm" type="date" style={{ width: 'auto' }} value={params.from} onChange={(e) => set('from', e.target.value)} aria-label="From date" />
          <input className="input sm" type="date" style={{ width: 'auto' }} value={params.to} onChange={(e) => set('to', e.target.value)} aria-label="To date" />
        </div>
        {loading && !data ? <Spinner /> : !data!.items.length ? <Empty icon="inbox" title="No enquiries">New website submissions will appear here.</Empty> : (
          <div className="table-wrap"><table className="t">
            <thead><tr><th>Type</th><th>From</th><th>Subject</th><th>Status</th><th>Assigned</th><th>Received</th></tr></thead>
            <tbody>{data!.items.map((e) => {
              const I = TYPE_ICON[e.type] || L.Mail;
              return (
                <tr key={e.id} className="clickable" onClick={() => nav(`/enquiries/${e.id}`)} style={e.status === 'new' ? { fontWeight: 650 } : undefined}>
                  <td><span className="row" style={{ textTransform: 'capitalize' }}><I size={16} color="var(--steel)" /> {e.type}</span></td>
                  <td><div className="title">{e.name}</div><div className="small muted">{e.company || e.email}</div></td>
                  <td style={{ maxWidth: 320 }}>{e.subject || '—'}</td>
                  <td><Badge s={e.status} /></td>
                  <td>{e.assigned_name || <span className="muted">—</span>}</td>
                  <td className="small muted">{timeAgo(e.created_at)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
        {data && data.total > data.pageSize && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => set('page', String(p))} />}
      </div>
    </>
  );
}

export function EnquiryDetail() {
  const { id } = useParams();
  const { meta } = useApp();
  const can = meta.can.enquiries;
  const toast = useToast();
  const confirm = useConfirm();
  const nav = useNavigate();
  const { data, loading, reload } = useAsync(() => get<EnquiryDetailData>(`/api/admin/enquiries/${id}`), [id]);
  const [note, setNote] = useState('');
  if (loading && !data) return <Spinner />;
  const e = data!.item;
  const update = async (body: { status?: string; assigned_to?: number | null }) => { try { await patch(`/api/admin/enquiries/${id}`, body); toast('Updated', 'ok'); reload(); } catch (x) { toast((x as Error).message, 'err'); } };
  const addNote = async () => { try { await post(`/api/admin/enquiries/${id}/notes`, { body: note }); setNote(''); reload(); } catch (x) { toast((x as Error).message, 'err'); } };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this enquiry?', message: 'This permanently deletes the submission and its notes. Consider marking it closed or spam instead.', confirm: 'Delete', danger: true }))) return;
    try { await del(`/api/admin/enquiries/${id}`); toast('Deleted', 'ok'); nav('/enquiries'); } catch (x) { toast((x as Error).message, 'err'); }
  };
  const rows = ([['Email', <a href={`mailto:${e.email}`}>{e.email}</a>], ['Phone', e.phone], ['Company / organisation', e.company], ['Country', e.country], ['Product interest', e.product_interest],
    ['Estimated requirement', e.estimated_requirement], ['Material / category', e.material_category], ['Position', e.position], ['Consent given', e.consent ? 'Yes' : 'No'], ['Submitted from', e.source_page]] as [string, ReactNode][]).filter(([, v]) => v);
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow"><Link to="/enquiries">Enquiries</Link> · #{e.id}</div><h1 style={{ textTransform: 'none', fontSize: 30 }}>{e.subject || `${e.type} enquiry`}</h1><p>From <b>{e.name}</b> · {fmtDate(e.created_at, true)} · <Badge s={e.type}>{e.type}</Badge></p></div>
        <div className="actions">
          <a className="btn primary" href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.subject || 'Your enquiry'} [#${e.id}]`)}`}><L.Reply /> Reply by email</a>
          {can.edit && e.status !== 'spam' && <button className="btn" onClick={() => update({ status: 'spam' })}><L.ShieldX /> Mark spam</button>}
          {can.delete && <button className="btn danger" onClick={remove}><L.Trash2 /></button>}
        </div>
      </div>
      <div className="editor">
        <div className="grid">
          <div className="card"><div className="card-b">
            <div className="section-title">Message</div>
            <div className="msg">{e.message || <span className="muted">No message</span>}</div>
            {e.cv_media_id && <a className="btn mt" href={`/api/admin/media/${e.cv_media_id}/file`}><L.FileDown /> Download CV ({e.cv_name})</a>}
          </div></div>
          <div className="card"><div className="card-b">
            <div className="section-title">Activity & internal notes</div>
            <ul className="timeline">
              <li><b>Received</b> via website<div className="small muted">{fmtDate(e.created_at, true)} · notification {e.email_status}</div></li>
              {data!.events.map((ev) => (
                <li key={ev.id}>
                  {ev.kind === 'note' ? <><b>{ev.user_name}</b> added a note<div className="note mt" style={{ marginTop: 6 }}>{ev.body}</div></> :
                    ev.kind === 'status' ? <><b>{ev.user_name}</b> changed status <Badge s={ev.from_value} /> → <Badge s={ev.to_value} /></> :
                      <><b>{ev.user_name}</b> assigned to <b>{ev.to_value}</b></>}
                  <div className="small muted">{fmtDate(ev.created_at, true)}</div>
                </li>
              ))}
            </ul>
            {can.edit && <div className="mt"><textarea className="input" rows={3} placeholder="Add an internal note (not visible to the sender)…" value={note} onChange={(x) => setNote(x.target.value)} /><button className="btn mt" disabled={!note.trim()} onClick={addNote}><L.StickyNote /> Add note</button></div>}
          </div></div>
        </div>
        <aside className="editor-side">
          <div className="card"><div className="card-b">
            <div className="section-title">Handling</div>
            <div className="field"><label>Status</label>
              <select className="input" value={e.status} disabled={!can.edit} onChange={(x) => update({ status: x.target.value })}>{STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select></div>
            <div className="field"><label>Assigned to</label>
              <select className="input" value={e.assigned_to || ''} disabled={!can.edit} onChange={(x) => update({ assigned_to: x.target.value ? Number(x.target.value) : null })}>
                <option value="">Unassigned</option>{data!.assignees.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
          </div></div>
          <div className="card"><div className="card-b">
            <div className="section-title">Sender</div>
            <dl className="meta-list"><dt>Name</dt><dd>{e.name}</dd>{rows.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd style={{ wordBreak: 'break-word' }}>{v}</dd></Fragment>)}</dl>
          </div></div>
        </aside>
      </div>
    </>
  );
}
