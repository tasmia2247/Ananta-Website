import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, get, put, del, qs, bytes, fmtDate } from '../api.js';
import { useApp } from '../App.jsx';
import { Empty, L, Modal, Pager, Spinner, useAsync, useConfirm, useDebounced, useToast, mediaUrl } from '../ui.jsx';
import type { ListResult, MediaAsset } from '../types';

/** GET /api/admin/media */
interface MediaListResult extends ListResult<MediaAsset> { categories: string[] }

/** One place a media asset is used (GET /api/admin/media/:id → usage). */
interface MediaUsage { module: string; label: string; id: number | string; title: string; field: string }

/** GET /api/admin/media/:id */
interface MediaDetail { item: MediaAsset & { created_by_name: string | null }; usage: MediaUsage[] }

/** POST /api/admin/media */
interface UploadResult { items: MediaAsset[]; errors: string[]; error?: string }

/** The editable metadata of an asset in the detail drawer. */
interface MediaForm { title: string; alt_text: string; caption: string; category: string }

function Uploader({ onDone, compact }: { onDone?: (items: MediaAsset[]) => void; compact?: boolean }) {
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const form = new FormData();
    [...files].forEach((f) => form.append('files', f));
    try {
      const r = await api<UploadResult>('/api/admin/media', { method: 'POST', form });
      r.errors?.forEach((e) => toast(e, 'err'));
      if (r.items?.length) toast(`${r.items.length} file(s) uploaded`, 'ok');
      onDone?.(r.items || []);
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  return (
    <div className={`drop ${over ? 'over' : ''}`} style={compact ? { padding: 14 } : undefined}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}>
      {busy ? <div className="row" style={{ justifyContent: 'center' }}><div className="spin" /> Uploading and optimising…</div> : (
        <>
          <L.UploadCloud size={28} />
          <div><b>Drop files here</b> or <button type="button" className="btn sm" onClick={() => input.current?.click()}>browse</button></div>
          <div className="small">Images are optimised automatically and stripped of metadata. JPG, PNG, WebP, GIF up to 15 MB · PDF/DOCX/XLSX/PPTX up to 25 MB · MP4/WebM up to 200 MB</div>
        </>
      )}
      <input ref={input} type="file" multiple hidden onChange={(e) => upload(e.target.files)} accept="image/*,video/mp4,video/webm,.pdf,.docx,.xlsx,.pptx" />
    </div>
  );
}

function Tile({ m, selected, onClick }: { m: MediaAsset; selected?: boolean; onClick: () => void }) {
  return (
    <div className={`media-tile ${selected ? 'sel' : ''}`} onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onClick()}>
      <div className="ph">{m.kind === 'image' ? <img src={mediaUrl(m)} alt={m.alt_text || ''} loading="lazy" /> : m.kind === 'video' ? <L.Film /> : <L.FileText />}</div>
      <div className="cap">{m.title || m.original_name}<span>{m.kind === 'image' && m.width ? `${m.width}×${m.height}` : m.mime.split('/')[1]} · {bytes(m.size)}</span></div>
      {selected && <span className="check"><L.Check size={14} /></span>}
      {m.is_private && <span className="check" style={{ background: 'var(--navy)', left: 8, right: 'auto' }} title="Private"><L.Lock size={12} /></span>}
    </div>
  );
}

function useLibrary(kind?: string) {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const [k, setK] = useState(kind || '');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const q = useDebounced(search);
  const lib = useAsync(() => get<MediaListResult>(`/api/admin/media${qs({ q, kind: k, category: cat, page, status })}`), [q, k, cat, page, status]);
  return { search, setSearch, cat, setCat, k, setK, page, setPage, status, setStatus, ...lib };
}

type Library = ReturnType<typeof useLibrary>;

function Filters({ L: lib, lockKind, showStatus }: { L: Library; lockKind?: boolean; showStatus?: boolean }) {
  return (
    <div className="toolbar">
      <div className="search"><L.Search /><input className="input sm" placeholder="Search title, alt text, file name…" value={lib.search} onChange={(e) => { lib.setSearch(e.target.value); lib.setPage(1); }} aria-label="Search media" /></div>
      {!lockKind && <select className="input sm" style={{ width: 'auto' }} value={lib.k} onChange={(e) => { lib.setK(e.target.value); lib.setPage(1); }} aria-label="Type"><option value="">All types</option><option value="image">Images</option><option value="document">Documents</option><option value="video">Videos</option></select>}
      <select className="input sm" style={{ width: 'auto' }} value={lib.cat} onChange={(e) => { lib.setCat(e.target.value); lib.setPage(1); }} aria-label="Category"><option value="">All categories</option>{lib.data?.categories?.map((c) => <option key={c}>{c}</option>)}</select>
      {showStatus && <select className="input sm" style={{ width: 'auto' }} value={lib.status} onChange={(e) => { lib.setStatus(e.target.value); lib.setPage(1); }} aria-label="Status"><option value="">Active</option><option value="archived">Archived</option></select>}
    </div>
  );
}

/** Single pick hands back one asset; multi pick hands back the selected list. */
export type MediaPickerModalProps = { kind?: string; onClose: () => void } & (
  | { multi?: false; onPick: (m: MediaAsset) => void }
  | { multi: true; onPick: (ms: MediaAsset[]) => void }
);

export function MediaPickerModal({ kind, multi, onPick, onClose }: MediaPickerModalProps) {
  const lib = useLibrary(kind);
  const [sel, setSel] = useState<MediaAsset[]>([]);
  const toggle = (m: MediaAsset) => (multi ? setSel((s) => (s.some((x) => x.id === m.id) ? s.filter((x) => x.id !== m.id) : [...s, m])) : onPick(m));
  return (
    <Modal wide title={multi ? 'Choose images' : 'Choose from media library'} onClose={onClose}
      footer={multi ? <><span className="muted" style={{ marginRight: 'auto' }}>{sel.length} selected</span><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!sel.length} onClick={() => onPick(sel)}>Add selected</button></> : null}>
      <Uploader compact onDone={(items) => { lib.reload(); if (!multi && items.length === 1) onPick(items[0]); }} />
      <Filters L={lib} lockKind={!!kind} />
      {lib.loading && !lib.data ? <Spinner /> : lib.data!.items.length ? (
        <div className="media-grid" style={{ padding: '16px 0' }}>{lib.data!.items.map((m) => <Tile key={m.id} m={m} selected={sel.some((x) => x.id === m.id)} onClick={() => toggle(m)} />)}</div>
      ) : <Empty icon="media" title="No files match" />}
      {lib.data && lib.data.total > lib.data.pageSize && <Pager page={lib.data.page} pageSize={lib.data.pageSize} total={lib.data.total} onPage={lib.setPage} />}
    </Modal>
  );
}

function Detail({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { meta } = useApp();
  const can = meta.can.media;
  const toast = useToast();
  const confirm = useConfirm();
  const { data, loading, reload } = useAsync(() => get<MediaDetail>(`/api/admin/media/${id}`), [id]);
  const [f, setF] = useState<MediaForm | null>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  if (loading || !data) return <div className="overlay"><div className="drawer"><Spinner /></div></div>;
  const m = data.item;
  const form: MediaForm = f || { title: m.title || '', alt_text: m.alt_text || '', caption: m.caption || '', category: m.category || '' };
  const save = async () => { try { await put(`/api/admin/media/${id}`, form); toast('Saved', 'ok'); setF(null); reload(); onChanged(); } catch (e) { toast((e as Error).message, 'err'); } };
  const archive = async (status: 'archived' | 'published') => { try { await put(`/api/admin/media/${id}`, { ...form, status }); toast(status === 'archived' ? 'Archived' : 'Restored', 'ok'); onChanged(); onClose(); } catch (e) { toast((e as Error).message, 'err'); } };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this file permanently?', message: 'The file and all its optimised sizes are removed from the server. This cannot be undone.', confirm: 'Delete', danger: true }))) return;
    try { await del(`/api/admin/media/${id}`); toast('Deleted', 'ok'); onChanged(); onClose(); } catch (e) { toast((e as Error).message, 'err'); }
  };
  const replace = async (file: File) => {
    const form2 = new FormData(); form2.append('file', file);
    try { await api(`/api/admin/media/${id}/replace`, { method: 'POST', form: form2 }); toast('File replaced everywhere it is used', 'ok'); reload(); onChanged(); } catch (e) { toast((e as Error).message, 'err'); }
  };
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} style={{ placeItems: 'stretch end', padding: 0 }}>
      <div className="drawer" role="dialog" aria-label="Media details">
        <div className="modal-h"><h3>Media details</h3><button className="btn ghost icon x" onClick={onClose} aria-label="Close"><L.X /></button></div>
        <div className="modal-b">
          <div style={{ borderRadius: 12, overflow: 'hidden', background: 'var(--line-2)', marginBottom: 16, display: 'grid', placeItems: 'center', minHeight: 140 }}>
            {m.kind === 'image' ? <img src={mediaUrl(m, 960)} alt={m.alt_text || ''} style={{ width: '100%', display: 'block' }} /> : m.kind === 'video' && !m.is_private ? <video src={m.path} controls style={{ width: '100%' }} /> : <L.FileText size={48} color="var(--steel)" />}
          </div>
          <dl className="meta-list mb">
            <dt>File</dt><dd style={{ wordBreak: 'break-all' }}>{m.original_name}</dd>
            <dt>Type</dt><dd>{m.mime}</dd>
            <dt>Size</dt><dd>{bytes(m.size)}{m.width ? ` · ${m.width}×${m.height}` : ''}</dd>
            <dt>Uploaded</dt><dd>{fmtDate(m.created_at)}{m.created_by_name ? ` · ${m.created_by_name}` : ''}</dd>
            {m.replaced_at && <><dt>Replaced</dt><dd>{fmtDate(m.replaced_at)}</dd></>}
          </dl>
          {m.is_private ? <a className="btn sm mb" href={`/api/admin/media/${m.id}/file`}><L.Download /> Download private file</a> : <a className="btn sm mb" href={m.path} target="_blank" rel="noreferrer"><L.ExternalLink /> Open original</a>}
          <div className="field"><label>Title</label><input className="input" value={form.title} onChange={(e) => setF({ ...form, title: e.target.value })} disabled={!can.edit} /></div>
          {m.kind === 'image' && <div className="field"><label>Alternative text</label><input className="input" value={form.alt_text} onChange={(e) => setF({ ...form, alt_text: e.target.value })} disabled={!can.edit} placeholder="Describe the image for screen readers" /><span className="help">Required for accessibility on public pages.</span></div>}
          <div className="field"><label>Caption</label><textarea className="input" rows={2} value={form.caption} onChange={(e) => setF({ ...form, caption: e.target.value })} disabled={!can.edit} /></div>
          <div className="field"><label>Category</label><input className="input" value={form.category} onChange={(e) => setF({ ...form, category: e.target.value })} disabled={!can.edit} /></div>
          <div className="section-title">Used in ({data.usage.length})</div>
          {data.usage.length ? <ul className="ref-list mb">{data.usage.map((u, i) => <li key={i}>{u.module === 'settings' || u.module === 'enquiries' ? <span>{u.title}</span> : <Link to={`/content/${u.module}/${u.id}`} onClick={onClose}>{u.title}</Link>}<span className="muted small">{u.label} · {u.field}</span></li>)}</ul> : <p className="small muted">Not used anywhere yet.</p>}
        </div>
        <div className="modal-f" style={{ justifyContent: 'space-between' }}>
          <div className="row">
            {can.delete && <button className="btn danger" disabled={data.usage.length > 0} title={data.usage.length ? 'In use: replace or archive instead' : ''} onClick={remove}><L.Trash2 /></button>}
            {can.edit && (m.status === 'archived' ? <button className="btn" onClick={() => archive('published')}><L.ArchiveRestore /> Restore</button> : <button className="btn" onClick={() => archive('archived')}><L.Archive /> Archive</button>)}
            {can.edit && <><button className="btn" onClick={() => replaceInput.current?.click()}><L.Replace /> Replace</button><input ref={replaceInput} type="file" hidden onChange={(e) => e.target.files![0] && replace(e.target.files![0])} /></>}
          </div>
          {can.edit && <button className="btn primary" disabled={!f} onClick={save}>Save</button>}
        </div>
      </div>
    </div>
  );
}

export default function MediaLibrary() {
  const { meta } = useApp();
  const lib = useLibrary('');
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <div className="page-head"><div><div className="eyebrow">Assets</div><h1>Media library</h1><p>Every image, document and video used on the website. Files in use cannot be deleted; replace them to update every page at once.</p></div></div>
      {meta.can.media.create && <div className="mb"><Uploader onDone={() => lib.reload()} /></div>}
      <div className="card">
        <Filters L={lib} showStatus />
        {lib.loading && !lib.data ? <Spinner /> : lib.data!.items.length ? <div className="media-grid">{lib.data!.items.map((m) => <Tile key={m.id} m={m} onClick={() => setOpen(m.id)} />)}</div> : <Empty icon="media" title="No files yet" />}
        {lib.data && lib.data.total > lib.data.pageSize && <Pager page={lib.data.page} pageSize={lib.data.pageSize} total={lib.data.total} onPage={lib.setPage} />}
      </div>
      {open && <Detail id={open} onClose={() => setOpen(null)} onChanged={lib.reload} />}
    </>
  );
}
