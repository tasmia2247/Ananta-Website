import { Fragment, useState } from 'react';
import { get, post, put, del } from '../api.js';
import { useApp } from '../App.jsx';
import { L, Modal, Spinner, useAsync, useConfirm, useToast } from '../ui.jsx';
import type { Action, Permissions } from '../types';

/** A row of roles with its user count (GET /api/admin/roles). */
interface RoleRow {
  id: number; name: string; label: string; description: string | null; permissions: Permissions;
  is_system: boolean; created_at: string; updated_at: string; users: number;
}

/** GET /api/admin/roles */
interface RolesData {
  items: RoleRow[];
  modules: { key: string; label: string; group: string; restricted: boolean }[];
  actions: Action[];
}

/** Editable permission lists (module key or "*" → actions); the __all flag is handled via isSuper. */
type PermLists = Record<string, string[]>;

export default function Roles() {
  const { meta } = useApp();
  const can = meta.can.roles;
  const toast = useToast();
  const confirm = useConfirm();
  const { data, loading, reload } = useAsync(() => get<RolesData>('/api/admin/roles'), []);
  const [sel, setSel] = useState<number | null>(null);
  const [draft, setDraft] = useState<PermLists | null>(null);
  const [newRole, setNewRole] = useState<{ label: string; description: string } | null>(null);
  if (loading && !data) return <Spinner />;
  const role = data!.items.find((r) => r.id === sel) || data!.items[1] || data!.items[0];
  const perms = draft || (role.permissions as PermLists);
  const isSuper = !!role.permissions.__all;
  const has = (m: string, a: string) => isSuper || (perms[m] || []).includes(a) || (!data!.modules.find((x) => x.key === m)?.restricted && (perms['*'] || []).includes(a));
  const toggle = (m: string, a: string) => {
    const list = new Set(perms[m] || []);
    if (list.has(a)) list.delete(a); else list.add(a);
    setDraft({ ...perms, [m]: [...list] });
  };
  const save = async () => { try { await put(`/api/admin/roles/${role.id}`, { label: role.label, description: role.description, permissions: draft }); setDraft(null); toast('Permissions saved', 'ok'); reload(); } catch (e) { toast((e as Error).message, 'err'); } };
  const groups = [...new Set(data!.modules.map((m) => m.group))];
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Administration</div><h1>Roles & permissions</h1><p>Permissions are enforced by the server on every request. The “*” row grants an action on all non-restricted modules.</p></div>
        <div className="actions">{can.create && <button className="btn primary" onClick={() => setNewRole({ label: '', description: '' })}><L.Plus /> New role</button>}</div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '280px 1fr' }}>
        <div className="card" style={{ alignSelf: 'start' }}><ul className="list-plain" style={{ padding: '4px 14px' }}>
          {data!.items.map((r) => (
            <li key={r.id} style={{ cursor: 'pointer' }} onClick={() => { if (draft && !window.confirm('Discard unsaved permission changes?')) return; setSel(r.id); setDraft(null); }}>
              <span className="dot" style={{ background: r.id === role.id ? 'var(--steel)' : '#cbd5df' }} />
              <div style={{ flex: 1 }}><b>{r.label}</b><div className="small muted">{r.users} user(s){r.is_system ? ' · built-in' : ''}</div></div>
            </li>
          ))}
        </ul></div>
        <div className="card">
          <div className="card-h"><h3>{role.label}</h3><span className="muted small">{role.description}</span>
            <div className="row" style={{ marginLeft: 'auto' }}>
              {!role.is_system && can.delete && <button className="btn sm danger" onClick={async () => { if (await confirm({ title: 'Delete role?', message: `Delete “${role.label}”?`, danger: true, confirm: 'Delete' })) { try { await del(`/api/admin/roles/${role.id}`); setSel(null); reload(); } catch (e) { toast((e as Error).message, 'err'); } } }}><L.Trash2 /></button>}
              {draft && <button className="btn sm" onClick={() => setDraft(null)}>Cancel</button>}
              {draft && <button className="btn sm primary" onClick={save}>Save permissions</button>}
            </div>
          </div>
          {isSuper && <div className="alert mb" style={{ margin: 16 }}><L.Crown /><span>Super administrators always have every permission.</span></div>}
          <div className="table-wrap"><table className="t matrix">
            <thead><tr><th>Module</th>{data!.actions.map((a) => <th key={a}>{a}</th>)}</tr></thead>
            <tbody>
              <tr style={{ background: '#fafcfe' }}><td><b>* All non-restricted modules</b></td>{data!.actions.map((a) => <td key={a}><input type="checkbox" aria-label={`all ${a}`} checked={isSuper || (perms['*'] || []).includes(a)} disabled={isSuper || !can.edit} onChange={() => toggle('*', a)} /></td>)}</tr>
              {groups.map((g) => (
                <Fragment key={g}>
                  <tr><td colSpan={data!.actions.length + 1} className="small" style={{ fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--steel)', background: '#fbfcfd' }}>{g}</td></tr>
                  {data!.modules.filter((m) => m.group === g).map((m) => (
                    <tr key={m.key}><td>{m.label}{m.restricted && <L.Lock size={12} style={{ marginLeft: 6 }} color="var(--muted)" />}</td>
                      {data!.actions.map((a) => <td key={a}><input type="checkbox" aria-label={`${m.label} ${a}`} checked={has(m.key, a)} disabled={isSuper || !can.edit} onChange={() => toggle(m.key, a)} /></td>)}</tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>
      {newRole && (
        <Modal title="New role" onClose={() => setNewRole(null)} footer={<><button className="btn" onClick={() => setNewRole(null)}>Cancel</button><button className="btn primary" onClick={async () => { try { const r = await post<{ item: RoleRow }>('/api/admin/roles', { ...newRole, permissions: { '*': ['view'] } }); setNewRole(null); setSel(r.item.id); reload(); } catch (e) { toast((e as Error).message, 'err'); } }}>Create</button></>}>
          <div className="field"><label>Role name</label><input className="input" value={newRole.label} onChange={(e) => setNewRole({ ...newRole, label: e.target.value })} /></div>
          <div className="field"><label>Description</label><input className="input" value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} /></div>
        </Modal>
      )}
    </>
  );
}
