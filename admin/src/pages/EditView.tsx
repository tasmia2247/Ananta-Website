import { useEffect, useMemo, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { get, post, put, del, fmtDate, timeAgo } from '../api.js';
import type { ApiError } from '../api.js';
import { useApp } from '../App.jsx';
import { Field, invalidateOptions } from '../fields.jsx';
import type { FieldValue } from '../fields.jsx';
import { Badge, Empty, L, Modal, Spinner, useConfirm, useToast } from '../ui.jsx';
import type { ContentRecord, FieldDef, ModuleMeta, Reference } from '../types';

/** The record being edited: a new one has no id until its first save. */
type Draft = Partial<ContentRecord>;

/** Revision list entry (GET /api/admin/content/:module/:id → revisions). */
interface RevisionSummary { id: number; created_at: string; by: string | null }

/** A full revision (GET /api/admin/content/:module/:id/revisions/:rev). */
interface Revision { id: number; module: string; record_id: number; data: Record<string, FieldValue>; created_by: number | null; created_at: string }

/** GET /api/admin/content/:module/:id */
interface RecordDetail { item: ContentRecord; revisions: RevisionSummary[]; references: Reference[] }

const GOV_DEFAULT = (mod: ModuleMeta) => Object.fromEntries(mod.fields.filter((f) => f.default !== undefined).map((f) => [f.name, f.default]));

export default function EditView() {
  const { module, id } = useParams();
  const isNew = !id;
  const { meta } = useApp();
  const mod = meta.modules.find((m) => m.key === module);
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [rec, setRec] = useState<Draft | null>(null);
  const [orig, setOrig] = useState<Draft | null>(null);
  const [extra, setExtra] = useState<{ revisions: RevisionSummary[]; references: Reference[] }>({ revisions: [], references: [] });
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);
  const [rev, setRev] = useState<Revision | null>(null);
  const [refsErr, setRefsErr] = useState<{ msg: string; refs: Reference[] } | null>(null);

  useEffect(() => {
    if (!mod) return;
    setErrors({});
    if (isNew) { const r: Draft = { ...GOV_DEFAULT(mod), status: 'draft' }; setRec(r); setOrig(r); return; }
    get<RecordDetail>(`/api/admin/content/${module}/${id}`).then((d) => { setRec(d.item); setOrig(d.item); setExtra({ revisions: d.revisions, references: d.references }); })
      .catch((e) => { toast(e.message, 'err'); nav(`/content/${module}`); });
  }, [module, id]); // eslint-disable-line react-hooks/exhaustive-deps

  // null (nothing loaded yet) is only ever used as "not dirty"
  const dirty = useMemo(() => (rec && orig && JSON.stringify(rec) !== JSON.stringify(orig)) as boolean, [rec, orig]);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !busy && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state === 'blocked') {
      confirm({ title: 'Discard unsaved changes?', message: 'You have changes that have not been saved.', confirm: 'Discard', danger: true }).then((ok) => (ok ? blocker.proceed() : blocker.reset()));
    }
  }, [blocker.state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  if (!mod) return <Empty title="Module not available" />;
  if (!rec) return <Spinner />;

  const canEdit = isNew ? mod.can.create : mod.can.edit;
  const set = (k: string) => (v: FieldValue) => { setRec((r) => ({ ...r, [k]: v })); if (errors[k]) setErrors((e) => ({ ...e, [k]: null })); };
  const groups: Record<string, FieldDef[]> = {};
  mod.fields.filter((f) => !f.readonly || !isNew).forEach((f) => { (groups[f.group || 'Content'] ||= []).push(f); });

  const payload = (status?: string) => {
    const out: Record<string, FieldValue> = {};
    mod.fields.forEach((f) => { if (!f.readonly && f.editable !== false) out[f.name] = rec[f.name] ?? null; });
    out.owner = rec.owner || null; out.review_date = rec.review_date || null;
    if (status) out.status = status;
    if (!isNew) out._updated_at = orig!.updated_at;
    return out;
  };

  const save = async (status?: string) => {
    setBusy(true); setErrors({});
    try {
      const r = isNew ? await post<{ item: ContentRecord }>(`/api/admin/content/${module}`, payload(status || 'draft')) : await put<{ item: ContentRecord }>(`/api/admin/content/${module}/${id}`, payload(status));
      invalidateOptions(module!);
      setOrig(r.item); setRec(r.item);
      toast(status === 'published' ? 'Published to the website' : status === 'pending' ? 'Submitted for review' : 'Saved', 'ok');
      if (isNew) nav(`/content/${module}/${r.item.id}`, { replace: true });
      else get<RecordDetail>(`/api/admin/content/${module}/${id}`).then((d) => setExtra({ revisions: d.revisions, references: d.references }));
    } catch (e) {
      if ((e as ApiError).errors) { setErrors((e as ApiError).errors!); setTimeout(() => document.querySelector('.has-err')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }
      toast((e as ApiError).message, 'err');
    } finally { setBusy(false); }
  };

  const setStatus = async (status: string) => {
    if (dirty) return save(status);
    setBusy(true);
    try {
      const r = await post<{ item: ContentRecord }>(`/api/admin/content/${module}/${id}/status`, { status });
      setRec(r.item); setOrig(r.item); toast(`Status: ${status}`, 'ok');
    } catch (e) { if ((e as ApiError).errors) setErrors((e as ApiError).errors!); toast((e as ApiError).message, 'err'); } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!(await confirm({ title: `Delete “${rec[mod.titleField]}”?`, message: 'This permanently removes the record and its revision history. This cannot be undone.', confirm: 'Delete permanently', danger: true }))) return;
    try { await del(`/api/admin/content/${module}/${id}`); setOrig(rec); toast('Deleted', 'ok'); invalidateOptions(module!); nav(`/content/${module}`); } catch (e) {
      if ((e as ApiError).references) setRefsErr({ msg: (e as ApiError).message, refs: (e as ApiError).references! }); else toast((e as ApiError).message, 'err');
    }
  };

  const preview = async () => {
    try { const r = await post<{ url: string }>(`/api/admin/content/${module}/${id}/preview`); window.open(r.url, '_blank', 'noopener'); } catch (e) { toast((e as Error).message, 'err'); }
  };
  const duplicate = async () => { try { const r = await post<{ item: ContentRecord }>(`/api/admin/content/${module}/${id}/duplicate`); toast('Duplicated as draft', 'ok'); nav(`/content/${module}/${r.item.id}`); } catch (e) { toast((e as Error).message, 'err'); } };
  const openRev = async (r: RevisionSummary) => { try { setRev(await get<Revision>(`/api/admin/content/${module}/${id}/revisions/${r.id}`)); } catch (e) { toast((e as Error).message, 'err'); } };
  const restoreRev = async () => {
    if (!(await confirm({ title: 'Restore this revision?', message: 'The current version is kept in history, so you can undo this.', confirm: 'Restore' }))) return;
    try { const r = await post<{ item: ContentRecord }>(`/api/admin/content/${module}/${id}/revisions/${rev!.id}/restore`); setRec(r.item); setOrig(r.item); setRev(null); toast('Revision restored', 'ok'); } catch (e) { toast((e as Error).message, 'err'); }
  };

  const st = rec.status;
  const needsApproval = mod.approvalRequired && !mod.can.approve;
  const canPublish = mod.can.publish && !needsApproval;
  const title = rec[mod.titleField] || `New ${mod.singular.toLowerCase()}`;

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow"><Link to={`/content/${module}`}>{mod.label}</Link></div>
          <h1 style={{ textTransform: 'none', fontSize: 30 }}>{String(title).slice(0, 90)}</h1>
          {!isNew && <p className="small">Last updated {timeAgo(rec.updated_at)}{rec.updated_by_name ? ` by ${rec.updated_by_name}` : ''}{dirty && <b style={{ color: 'var(--warn)' }}> · Unsaved changes</b>}</p>}
        </div>
        <div className="actions">
          {!isNew && mod.preview && <button className="btn" onClick={preview}><L.Eye /> Preview</button>}
          {!isNew && mod.duplicable && mod.can.create && <button className="btn" onClick={duplicate}><L.Copy /> Duplicate</button>}
        </div>
      </div>

      {!canEdit && <div className="alert warn mb"><L.Lock /><span>You have read-only access to this module.</span></div>}

      <div className="editor">
        <div className="grid" style={{ gap: 18 }}>
          {Object.entries(groups).map(([g, fields]) => (
            <div className="card" key={g}>
              <div className="card-b">
                <div className="section-title">{g}</div>
                {fields.map((f) => (
                  <Field key={f.name} f={{ ...f, from: mod.titleField }} value={rec[f.name]} onChange={set(f.name)} error={errors[f.name]} record={rec} disabled={!canEdit} />
                ))}
              </div>
            </div>
          ))}
        </div>

        <aside className="editor-side">
          <div className="card"><div className="card-b">
            <div className="status-big"><span className="label">Status</span><Badge s={st} /></div>
            {needsApproval && <div className="alert warn small mb"><L.ShieldAlert /><span>Publishing this content requires an approver. Save and submit it for review.</span></div>}
            <div className="stack">
              {canEdit && <button className="btn block" disabled={busy || (!dirty && !isNew)} onClick={() => save()}><L.Save /> {isNew ? 'Save draft' : 'Save changes'}</button>}
              {canEdit && !canPublish && st !== 'pending' && <button className="btn block dark" disabled={busy} onClick={() => (isNew ? save('pending') : setStatus('pending'))}><L.Send /> Submit for review</button>}
              {canPublish && st !== 'published' && <button className="btn primary block" disabled={busy} onClick={() => (isNew ? save('published') : setStatus('published'))}><L.Rocket /> {st === 'pending' ? 'Approve & publish' : 'Publish'}</button>}
              {canPublish && st === 'published' && dirty && <button className="btn primary block" disabled={busy} onClick={() => save('published')}><L.RefreshCw /> Update live version</button>}
              {canPublish && st === 'published' && <button className="btn block" disabled={busy} onClick={() => setStatus('unpublished')}><L.EyeOff /> Unpublish</button>}
              {canPublish && st === 'pending' && <button className="btn block" disabled={busy} onClick={() => setStatus('draft')}><L.Undo2 /> Return to draft</button>}
              {!isNew && mod.can.publish && st !== 'archived' && <button className="btn block" disabled={busy} onClick={() => setStatus('archived')}><L.Archive /> Archive</button>}
              {!isNew && mod.can.publish && st === 'archived' && <button className="btn block" disabled={busy} onClick={() => setStatus('draft')}><L.ArchiveRestore /> Restore as draft</button>}
              {!isNew && mod.can.delete && <button className="btn block danger" disabled={busy} onClick={remove}><L.Trash2 /> Delete</button>}
            </div>
          </div></div>

          <div className="card"><div className="card-b">
            <div className="section-title">Governance</div>
            <div className="field"><label htmlFor="g-owner">Content owner</label><input id="g-owner" className="input" value={rec.owner || ''} onChange={(e) => set('owner')(e.target.value)} disabled={!canEdit} placeholder="e.g. Corporate communications" /></div>
            <div className="field" style={{ marginBottom: 6 }}><label htmlFor="g-review">Review date</label><input id="g-review" className="input" type="date" value={rec.review_date ? String(rec.review_date).slice(0, 10) : ''} onChange={(e) => set('review_date')(e.target.value || null)} disabled={!canEdit} /></div>
            {!isNew && (
              <dl className="meta-list mt">
                <dt>Created</dt><dd>{fmtDate(rec.created_at)}{rec.created_by_name ? ` · ${rec.created_by_name}` : ''}</dd>
                <dt>Updated</dt><dd>{fmtDate(rec.updated_at, true)}</dd>
                <dt>Published</dt><dd>{rec.published_at ? `${fmtDate(rec.published_at)}${rec.published_by_name ? ` · ${rec.published_by_name}` : ''}` : '—'}</dd>
                <dt>Record ID</dt><dd>#{rec.id}</dd>
              </dl>
            )}
          </div></div>

          {!isNew && extra.references.length > 0 && (
            <div className="card"><div className="card-b">
              <div className="section-title">Used by</div>
              <ul className="ref-list">{extra.references.map((r) => <li key={`${r.module}${r.id}`}><Link to={`/content/${r.module}/${r.id}`}>{r.title}</Link><span className="muted small">{r.label}</span></li>)}</ul>
            </div></div>
          )}

          {mod.revisions && !isNew && (
            <div className="card"><div className="card-b">
              <div className="section-title">Revision history</div>
              {extra.revisions.length ? <ul className="ref-list">{extra.revisions.map((r) => <li key={r.id}><button className="btn sm ghost" onClick={() => openRev(r)}><L.History /> {fmtDate(r.created_at, true)}</button><span className="muted small">{r.by || '—'}</span></li>)}</ul> : <p className="small muted" style={{ margin: 0 }}>Earlier versions appear here after each save.</p>}
            </div></div>
          )}
        </aside>
      </div>

      {rev && (
        <Modal wide title={`Revision from ${fmtDate(rev.created_at, true)}`} onClose={() => setRev(null)}
          footer={<><button className="btn" onClick={() => setRev(null)}>Close</button>{mod.can.edit && <button className="btn primary" onClick={restoreRev}><L.RotateCcw /> Restore this version</button>}</>}>
          <table className="t"><tbody>
            {mod.fields.filter((f) => JSON.stringify(rev.data[f.name] ?? null) !== JSON.stringify(rec[f.name] ?? null)).map((f) => (
              <tr key={f.name}><td style={{ width: 160 }}><b>{f.label}</b></td>
                <td><div className="small muted">Then</div><div style={{ maxHeight: 140, overflow: 'auto' }}>{String(typeof rev.data[f.name] === 'object' ? JSON.stringify(rev.data[f.name]) : rev.data[f.name] ?? '—').replace(/<[^>]+>/g, ' ').slice(0, 800)}</div></td>
                <td><div className="small muted">Now</div><div style={{ maxHeight: 140, overflow: 'auto' }}>{String(typeof rec[f.name] === 'object' ? JSON.stringify(rec[f.name]) : rec[f.name] ?? '—').replace(/<[^>]+>/g, ' ').slice(0, 800)}</div></td></tr>
            ))}
          </tbody></table>
        </Modal>
      )}

      {refsErr && (
        <Modal title="Cannot delete — still in use" onClose={() => setRefsErr(null)}
          footer={<><button className="btn" onClick={() => setRefsErr(null)}>Close</button>{mod.can.publish && <button className="btn primary" onClick={() => { setRefsErr(null); setStatus('archived'); }}><L.Archive /> Archive instead</button>}</>}>
          <p>{refsErr.msg}</p>
          <ul className="ref-list">{refsErr.refs.map((r) => <li key={`${r.module}${r.id}`}><Link to={`/content/${r.module}/${r.id}`} onClick={() => setRefsErr(null)}>{r.title}</Link><span className="muted small">{r.label}</span></li>)}</ul>
        </Modal>
      )}
    </>
  );
}
