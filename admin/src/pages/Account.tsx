import { useState } from 'react';
import { post, fmtDate } from '../api.js';
import { useApp } from '../App.jsx';
import { L, Modal, useToast } from '../ui.jsx';
import { MfaSetup, PasswordForm } from './Auth.jsx';

export default function Account() {
  const { me, reload } = useApp();
  const toast = useToast();
  const [pw, setPw] = useState(false);
  const [mfa, setMfa] = useState(false);
  const [code, setCode] = useState('');
  const disable = async () => { try { await post('/api/auth/mfa/disable', { code }); toast('Two-factor authentication turned off', 'ok'); setCode(''); reload(); } catch (e) { toast((e as Error).message, 'err'); } };
  return (
    <>
      <div className="page-head"><div><div className="eyebrow">Your account</div><h1>{me.user.name}</h1><p>{me.user.email} · {me.user.roleLabel} · last sign-in {fmtDate(me.user.lastLoginAt, true)}</p></div></div>
      <div className="grid g2">
        <div className="card"><div className="card-b">
          <div className="section-title">Password</div>
          <p className="muted">Use at least 12 characters with upper and lower case letters, a number and a symbol. Changing it signs out your other sessions.</p>
          <button className="btn" onClick={() => setPw(true)}><L.KeyRound /> Change password</button>
        </div></div>
        <div className="card"><div className="card-b">
          <div className="section-title">Two-factor authentication</div>
          {me.user.mfaEnabled ? (
            <>
              <div className="alert ok mb"><L.ShieldCheck /><span>Two-factor authentication is on.</span></div>
              {!me.mfaSetupRequired && <div className="row"><input className="input" style={{ width: 160 }} placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} maxLength={6} aria-label="Code" /><button className="btn danger" disabled={code.length < 6} onClick={disable}>Turn off</button></div>}
            </>
          ) : (
            <><p className="muted">Protect your account with an authenticator app code at each sign-in.</p><button className="btn primary" onClick={() => setMfa(true)}><L.ShieldPlus /> Set up</button></>
          )}
        </div></div>
      </div>
      {pw && <Modal title="Change password" onClose={() => setPw(false)}><PasswordForm onDone={() => { setPw(false); toast('Password changed', 'ok'); }} /></Modal>}
      {mfa && <Modal title="Set up two-factor authentication" onClose={() => setMfa(false)}><MfaSetup onDone={() => { setMfa(false); toast('Two-factor authentication is on', 'ok'); reload(); }} /></Modal>}
    </>
  );
}
