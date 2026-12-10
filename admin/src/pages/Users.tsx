import { useState } from 'react';
import { get, post, put, fmtDate, timeAgo } from '../api.js';
import type { ApiError } from '../api.js';
import { useApp } from '../App.jsx';
import { Badge, L, Modal, Spinner, initials, useAsync, useConfirm, useToast } from '../ui.jsx';
import type { FieldErrors } from '../types';

/** A user row from GET /api/admin/users. */
interface UserRow {
  id: number; name: string; email: string; status: string; last_login_at: string | null; mfa_enabled: boolean;
  locked_until: string | null; must_change_password: boolean; created_at: string; role_id: number; role_label: string; role: string;
}

/** GET /api/admin/users */
interface UsersData { items: UserRow[]; roles: { id: number; name: string; label: string }[] }

/** The invite / edit form; id is set when editing an existing user. */
interface UserDraft { id?: number; name: string; email: string; role_id?: number; status?: string }

type ResetKind = 'password' | 'mfa' | 'unlock';

function TempPassword({ value, onClose }: { value: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Modal title="Temporary password" onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Done</button>}>
      <div className="alert warn mb"><L.KeyRound /><span>Share this password with the user through a secure channel. It is shown only once; they must change it at first sign-in.</span></div>
      <code className="secret" style={{ fontSize: 16 }}>{value}</code>
      <button className="btn sm mt" onClick={() => { navigator.clipboard.writeText(value); setCopied(true); }}><L.Copy /> {copied ? 'Copied' : 'Copy'}</button>
    </Modal>
  );
}

export default function Users() {
  const { me, meta } = useApp();
  const can = meta.can.users;
  const toast = useToast();
  const confirm = useConfirm();
  const { data, loading, reload } = useAsync(() => get<UsersData>('/api/admin/users'), []);
  const [edit, setEdit] = useState<UserDraft | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [temp, setTemp] = useState<string | null>(null);
  if (loading && !data) return <Spinner />;

  const save = async () => {
    setErrors({});
    try {
      if (edit!.id) { await put(`/api/admin/users/${edit!.id}`, edit); toast('User updated', 'ok'); } else { const r = await post<{ item: { id: number; name: string; email: string }; tempPassword: string }>('/api/admin/users', edit); setTemp(r.tempPassword); }
      setEdit(null); reload();
    } catch (e) { setErrors((e as ApiError).errors || {}); toast((e as ApiError).message, 'err'); }
  };
  const reset = async (u: UserRow, what: ResetKind) => {
    const msg = { password: `Generate a new temporary password for ${u.name}? Their sessions are signed out.`, mfa: `Remove two-factor authentication for ${u.name}? They will need to set it up again.`, unlock: `Unlock ${u.name}'s account?` }[what];
    if (!(await confirm({ title: 'Reset access', message: msg, confirm: 'Continue' }))) return;
    try { const r = await post<{ ok: boolean; tempPassword: string | null }>(`/api/admin/users/${u.id}/reset`, { what }); if (r.tempPassword) setTemp(r.tempPassword); else toast('Done', 'ok'); reload(); } catch (e) { toast((e as Error).message, 'err'); }
  };

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Administration</div><h1>Users</h1><p>Every person gets their own account. Deactivate accounts instead of sharing them.</p></div>
        <div className="actions">{can.create && <button className="btn primary" onClick={() => setEdit({ name: '', email: '', role_id: data!.roles.find((r) => r.name === 'editor')?.id })}><L.UserPlus /> Invite user</button>}</div>
      </div>
      <div className="card"><div className="table-wrap"><table className="t">
        <thead><tr><th>User</th><th>Role</th><th>Status</th><th>2-step</th><th>Last sign-in</th><th /></tr></thead>
        <tbody>{data!.items.map((u) => {
          const locked = u.locked_until && new Date(u.locked_until) > new Date();
          return (
            <tr key={u.id}>
              <td><div className="row"><div className="avatar">{initials(u.name)}</div><div><div className="title">{u.name}{u.id === me.user.id && <span className="muted small"> (you)</span>}</div><div className="small muted">{u.email}</div></div></div></td>
              <td>{u.role_label}</td>
              <td><Badge s={locked ? 'locked' : u.status}>{locked ? 'locked' : u.status}</Badge>{u.must_change_password && <> <Badge s="pending">temp password</Badge></>}</td>
              <td>{u.mfa_enabled ? <L.ShieldCheck color="var(--ok)" size={18} /> : <span className="muted small">Off</span>}</td>
              <td className="small muted">{u.last_login_at ? timeAgo(u.last_login_at) : 'Never'}</td>
              <td><div className="row" style={{ justifyContent: 'flex-end', gap: 2 }}>
                {can.edit && <button className="btn sm ghost" onClick={() => setEdit({ id: u.id, name: u.name, email: u.email, role_id: u.role_id, status: u.status })}><L.Pencil /> Edit</button>}
                {can.edit && <button className="btn sm ghost" title="Reset password" onClick={() => reset(u, 'password')}><L.KeyRound /></button>}
                {can.edit && u.mfa_enabled && <button className="btn sm ghost" title="Reset two-factor" onClick={() => reset(u, 'mfa')}><L.ShieldOff /></button>}
                {can.edit && locked && <button className="btn sm ghost" title="Unlock" onClick={() => reset(u, 'unlock')}><L.Unlock /></button>}
              </div></td>
            </tr>
          );
        })}</tbody>
      </table></div></div>

      {edit && (
        <Modal title={edit.id ? 'Edit user' : 'Invite user'} onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn primary" onClick={save}>{edit.id ? 'Save' : 'Create user'}</button></>}>
          <div className={`field ${errors.name ? 'has-err' : ''}`}><label>Full name</label><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />{errors.name && <span className="err">{errors.name}</span>}</div>
          <div className={`field ${errors.email ? 'has-err' : ''}`}><label>Email</label><input className="input" type="email" value={edit.email} disabled={!!edit.id} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />{errors.email && <span className="err">{errors.email}</span>}</div>
          <div className={`field ${errors.role_id ? 'has-err' : ''}`}><label>Role</label><select className="input" value={edit.role_id || ''} onChange={(e) => setEdit({ ...edit, role_id: Number(e.target.value) })}>{data!.roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>{errors.role_id && <span className="err">{errors.role_id}</span>}</div>
          {edit.id && <div className="field"><label>Status</label><select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}><option value="active">Active</option><option value="inactive">Deactivated</option></select></div>}
          {!edit.id && <p className="small muted">A temporary password is generated. The user must change it and, for privileged roles, set up two-factor authentication on first sign-in.</p>}
          <span style={{ display: 'none' }}>{fmtDate(new Date())}</span>
        </Modal>
      )}
      {temp && <TempPassword value={temp} onClose={() => setTemp(null)} />}
    </>
  );
}
