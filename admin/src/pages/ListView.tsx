import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { get, post, del, qs, download, timeAgo } from '../api.js';
import { useApp } from '../App.jsx';
import { CellValue, useMedia, useOptions } from '../fields.jsx';
import { Badge, Empty, Icon, L, Pager, Spinner, useAsync, useConfirm, useDebounced, useToast, mediaUrl } from '../ui.jsx';
import type { ContentRecord, FieldDef, ListResult, SelectOption } from '../types';

const STATUS_TABS = [['', 'Active'], ['published', 'Published'], ['pending', 'Pending'], ['draft', 'Drafts'], ['unpublished', 'Unpublished'], ['archived', 'Archived'], ['all', 'All']];

function FilterSelect({ f, value, onChange }: { f: FieldDef; value?: string; onChange: (v: string) => void }) {
  const opts = useOptions(f.type === 'ref' || f.type === 'refs' ? f.ref : null);
  const options: SelectOption[] = f.type === 'select' ? f.options! : f.type === 'bool' ? [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] : (opts || []).map((o) => ({ value: String(o.id), label: o.label }));
  return (
    <select className="input sm" style={{ width: 'auto', minWidth: 150 }} value={value || ''} onChange={(e) => onChange(e.target.value)} aria-label={f.label}>
      <option value="">{f.label}: all</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function Thumb({ id }: { id: number | null | undefined }) {
  const [m] = useMedia(id ? [id] : []);
  return m ? <img className="thumb" src={mediaUrl(m)} alt="" /> : <span className="thumb" />;
}

export default function ListView() {
  const { module } = useParams();
  const { meta } = useApp();
  const mod = meta.modules.find((m) => m.key === module);
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [sp, setSp] = useSearchParams();
  const [search, setSearch] = useState(sp.get('q') || '');
  const q = useDebounced(search);
  const status = sp.get('status') ?? '';
  const page = Number(sp.get('page') || 1);
  const sort = sp.get('sort') || '';
  const expiring = sp.get('expiring') || '';
  const filters = Object.fromEntries([...sp.entries()].filter(([k]) => k.startsWith('f_')));
  const setParam = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); setSp(n, { replace: true }); };
  useEffect(() => { if ((sp.get('q') || '') !== q) setParam('q', q); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, loading, reload, setData } = useAsync(
    () => get<ListResult<ContentRecord>>(`/api/admin/content/${module}${qs({ q: sp.get('q'), status, page, sort, expiring, pageSize: mod?.sortable ? 100 : 25, ...filters })}`),
    [module, sp.toString()],
  );
  const dragFrom = useRef<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);

  const cols = useMemo(() => (mod ? mod.fields.filter((f) => f.list).slice(0, 5) : []), [mod]);
  const thumbField = mod?.fields.find((f) => f.type === 'media' && !['og_image_id'].includes(f.name));
  if (!mod) return <Empty title="Module not available">You may not have access to this section.</Empty>;
  const canDrag = mod.sortable && mod.can.edit && !sp.get('q') && !Object.keys(filters).length && !sort && (data?.total ?? Infinity) <= 100;

  const onDrop = async (to: number) => {
    const from = dragFrom.current; setDropAt(null);
    if (from === null || from === to) return;
    const items = [...data!.items]; const [x] = items.splice(from, 1); items.splice(to, 0, x);
    setData({ ...data!, items });
    try { await post(`/api/admin/content/${module}/reorder`, { ids: items.map((i) => i.id) }); toast('Order saved', 'ok'); } catch (e) { toast((e as Error).message, 'err'); reload(); }
  };

  const quick = async (row: ContentRecord, action: string) => {
    try {
      if (action === 'delete') {
        if (!(await confirm({ title: `Delete “${row[mod.titleField]}”?`, message: 'This permanently removes the record. If other content uses it, you will be asked to archive it instead.', confirm: 'Delete permanently', danger: true }))) return;
        await del(`/api/admin/content/${module}/${row.id}`);
        toast('Deleted', 'ok');
      } else if (action === 'duplicate') {
        const r = await post<{ item: ContentRecord }>(`/api/admin/content/${module}/${row.id}/duplicate`);
        toast('Duplicated as draft', 'ok'); nav(`/content/${module}/${r.item.id}`); return;
      } else {
        await post(`/api/admin/content/${module}/${row.id}/status`, { status: action });
        toast(`Marked ${action}`, 'ok');
      }
      reload();
    } catch (e) { toast((e as Error).message, 'err'); }
  };

  const sortBy = (c: string) => setParam('sort', sort === `${c}:asc` ? `${c}:desc` : `${c}:asc`);
  const sortIcon = (c: string) => (sort === `${c}:asc` ? <L.ArrowUp size={12} /> : sort === `${c}:desc` ? <L.ArrowDown size={12} /> : null);
  const filterFields = mod.fields.filter((f) => f.filter);

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">{mod.group}</div><h1>{mod.label}</h1>
          {mod.featureFlag && <p>This module can be switched on or off in <Link to="/settings">Settings → Modules</Link>.</p>}
          {mod.restricted && <p><L.Lock size={13} /> Restricted module: only authorised investor-relations roles can author and approve content.</p>}
          {mod.approvalRequired && <p>Changes require approval by an authorised approver before they appear on the website.</p>}
        </div>
        <div className="actions">
          {mod.can.export && <button className="btn" onClick={() => download(`/api/admin/content/${module}/export.csv`)}><L.FileDown /> Export CSV</button>}
          {mod.can.create && <Link className="btn primary" to={`/content/${module}/new`}><L.Plus /> New {mod.singular.toLowerCase()}</Link>}
        </div>
      </div>

      <div className="card">
        <div className="tabs" role="tablist">
          {STATUS_TABS.map(([v, l]) => {
            const n = v === '' ? Object.entries(data?.counts || {}).filter(([k]) => k !== 'archived').reduce((a, [, c]) => a + c, 0) : v === 'all' ? Object.values(data?.counts || {}).reduce((a, c) => a + c, 0) : data?.counts?.[v] || 0;
            return <button key={v} role="tab" aria-selected={status === v} className={status === v ? 'on' : ''} onClick={() => setParam('status', v)}>{l} <span className="n">{n}</span></button>;
          })}
        </div>
        <div className="toolbar">
          <div className="search"><L.Search /><input className="input sm" placeholder={`Search ${mod.label.toLowerCase()}…`} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" /></div>
          {filterFields.map((f) => <FilterSelect key={f.name} f={f} value={filters[`f_${f.name}`]} onChange={(v) => setParam(`f_${f.name}`, v)} />)}
          {mod.expiryField && (
            <select className="input sm" style={{ width: 'auto' }} value={expiring} onChange={(e) => setParam('expiring', e.target.value)} aria-label="Expiry">
              <option value="">Expiry: any</option><option value="30">Expiring in 30 days</option><option value="90">Expiring in 90 days</option><option value="expired">Expired</option>
            </select>
          )}
          {canDrag && <span className="small muted row" style={{ marginLeft: 'auto' }}><L.GripVertical size={14} /> Drag rows to reorder</span>}
        </div>
        {loading && !data ? <Spinner /> : data!.items.length === 0 ? (
          <Empty icon={mod.icon} title={`No ${mod.label.toLowerCase()} found`}>{mod.can.create && <Link to={`/content/${module}/new`}>Create the first one</Link>}</Empty>
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead><tr>
                {canDrag && <th style={{ width: 30 }} />}
                {thumbField && <th style={{ width: 60 }} />}
                {cols.map((c) => <th key={c.name}><button onClick={() => sortBy(c.name)}>{c.label} {sortIcon(c.name)}</button></th>)}
                <th><button onClick={() => sortBy('status')}>Status {sortIcon('status')}</button></th>
                <th><button onClick={() => sortBy('updated_at')}>Updated {sortIcon('updated_at')}</button></th>
                <th style={{ width: 1 }} />
              </tr></thead>
              <tbody>
                {data!.items.map((row, i) => (
                  <tr key={row.id} className={`clickable ${dropAt === i ? 'drop-target' : ''}`} onClick={() => nav(`/content/${module}/${row.id}`)}
                    draggable={canDrag} onDragStart={() => { dragFrom.current = i; }} onDragOver={(e) => { if (canDrag) { e.preventDefault(); setDropAt(i); } }} onDragLeave={() => setDropAt(null)} onDrop={() => onDrop(i)}>
                    {canDrag && <td className="grip" onClick={(e) => e.stopPropagation()}><L.GripVertical size={16} /></td>}
                    {thumbField && <td><Thumb id={row[thumbField.name]} /></td>}
                    {cols.map((c, ci) => <td key={c.name}>{ci === 0 ? <span className="title">{String(row[c.name] ?? '—').slice(0, 90)}</span> : <CellValue f={c} v={row[c.name]} />}</td>)}
                    <td><Badge s={row.status} />{row.approval_status && row.approval_status !== 'approved' && <> <Badge s={row.approval_status}>logo {row.approval_status}</Badge></>}{mod.expiryField && row[mod.expiryField] && new Date(row[mod.expiryField]) < new Date() && <> <Badge s="expired">expired</Badge></>}</td>
                    <td className="small muted" title={row.updated_by_name || ''}>{timeAgo(row.updated_at)}{row.updated_by_name ? ` · ${row.updated_by_name}` : ''}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="row" style={{ gap: 2 }}>
                        {mod.can.publish && row.status !== 'published' && row.status !== 'archived' && <button className="btn sm ghost icon" title="Publish" aria-label="Publish" onClick={() => quick(row, 'published')}><L.Send /></button>}
                        {mod.can.publish && row.status === 'published' && <button className="btn sm ghost icon" title="Unpublish" aria-label="Unpublish" onClick={() => quick(row, 'unpublished')}><L.EyeOff /></button>}
                        {mod.duplicable && mod.can.create && <button className="btn sm ghost icon" title="Duplicate" aria-label="Duplicate" onClick={() => quick(row, 'duplicate')}><L.Copy /></button>}
                        {mod.can.publish && row.status !== 'archived' && <button className="btn sm ghost icon" title="Archive" aria-label="Archive" onClick={() => quick(row, 'archived')}><L.Archive /></button>}
                        {mod.can.delete && <button className="btn sm ghost icon danger" title="Delete" aria-label="Delete" onClick={() => quick(row, 'delete')}><L.Trash2 /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.total > data.pageSize && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => setParam('page', String(p))} />}
      </div>
      <Icon name="layers" style={{ display: 'none' }} />
    </>
  );
}
