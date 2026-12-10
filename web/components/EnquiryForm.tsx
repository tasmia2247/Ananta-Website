'use client';
import { useEffect, useMemo, useRef, useState, type ElementType, type FormEvent, type InputHTMLAttributes } from 'react';
import { Check } from './Icons';

const TYPES: Record<string, { label: string; intro: string }> = {
  buyer: { label: 'Buyer', intro: 'Sourcing denim or woven apparel? Tell us what you need.' },
  supplier: { label: 'Supplier', intro: 'Offer materials, trims or services to our factories.' },
  career: { label: 'Career', intro: 'Send a general application with your CV.' },
  investor: { label: 'Investor', intro: 'Questions for our investor relations team.' },
  general: { label: 'General', intro: 'Anything else — we will route it to the right team.' },
};

type FieldErrors = Record<string, string>;

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'name' | 'type' | 'required'> {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  errors: FieldErrors;
  /** Render a textarea instead of an input. */
  area?: boolean;
}

function F({ name, label, type = 'text', required, errors, area, ...rest }: FieldProps) {
  const Tag = (area ? 'textarea' : 'input') as ElementType;
  return (
    <label className={`fld ${errors[name] ? 'bad' : ''}`}>
      <Tag name={name} type={area ? undefined : type} placeholder=" " required={required} aria-invalid={!!errors[name]} {...rest} />
      <span>{label}{required ? ' *' : ''}</span>
      {errors[name] && <em className="err">{errors[name]}</em>}
    </label>
  );
}

export interface EnquiryFormProps {
  /** buyer, supplier, career, investor or general. */
  initialType?: string;
  /** Enquiry types offered as tabs (unknown ones are ignored). */
  types?: string[];
  /** The vacancy a career application is for. */
  vacancy?: { id: number | string; title: string } | null;
  /** Hide the type tabs. */
  lockType?: boolean;
}

type SendState = { status: 'idle' | 'sending' | 'error' | 'done'; msg: string };

export default function EnquiryForm({ initialType = 'general', types = ['buyer', 'supplier', 'career', 'general'], vacancy, lockType = false }: EnquiryFormProps) {
  const allowed = types.filter((t) => TYPES[t]);
  const [type, setType] = useState(allowed.includes(initialType) ? initialType : allowed[0]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [state, setState] = useState<SendState>({ status: 'idle', msg: '' });
  const started = useRef(0);
  useEffect(() => { started.current = Date.now(); }, []);
  const t = useMemo(() => TYPES[type], [type]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.set('type', type);
    fd.set('_t', String(started.current));
    if (vacancy) fd.set('vacancy_id', String(vacancy.id));
    setErrors({}); setState({ status: 'sending', msg: '' });
    try {
      const res = await fetch('/api/public/enquiries', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.errors || {});
        setState({ status: 'error', msg: data.error || 'Please check the highlighted fields.' });
        return;
      }
      form.reset();
      setState({ status: 'done', msg: data.reference ? `Thank you — your reference is #${data.reference}. We will be in touch soon.` : 'Thank you — your message has been received. We will be in touch soon.' });
    } catch {
      setState({ status: 'error', msg: 'We could not send your message. Please check your connection and try again, or email us directly.' });
    }
  };

  if (state.status === 'done') {
    return (
      <div className="form-card" role="status">
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--steel)', color: '#fff', display: 'grid', placeItems: 'center' }}><Check size={30} /></div>
        <h3 className="h3" style={{ marginTop: 24 }}>Message sent</h3>
        <p className="muted">{state.msg}</p>
        <button className="btn ghost sm mt" onClick={() => setState({ status: 'idle', msg: '' })}>Send another</button>
      </div>
    );
  }

  return (
    <form className="form form-card" onSubmit={submit} noValidate>
      {!lockType && allowed.length > 1 && (
        <div className="tabs" role="tablist" aria-label="Enquiry type" style={{ marginBottom: 8 }}>
          {allowed.map((k) => <button type="button" role="tab" aria-selected={type === k} key={k} className={type === k ? 'on' : ''} onClick={() => { setType(k); setErrors({}); }}>{TYPES[k].label}</button>)}
        </div>
      )}
      <p className="muted" style={{ margin: 0 }}>{vacancy ? `Applying for: ${vacancy.title}` : t.intro}</p>
      {state.status === 'error' && <div className="alert err" role="alert">{state.msg}</div>}
      <div className="two">
        <F name="name" label="Full name" required errors={errors} autoComplete="name" maxLength={120} />
        <F name="email" label="Email" type="email" required errors={errors} autoComplete="email" maxLength={160} />
      </div>
      <div className="two">
        <F name="phone" label="Phone" type="tel" errors={errors} autoComplete="tel" maxLength={40} />
        {type === 'buyer' || type === 'supplier' ? <F name="company" label="Company" required errors={errors} autoComplete="organization" maxLength={160} /> : null}
        {type === 'investor' ? <F name="organization" label="Organisation" required errors={errors} autoComplete="organization" maxLength={160} /> : null}
        {type === 'career' ? <F name="position" label="Position of interest" required errors={errors} defaultValue={vacancy?.title || ''} maxLength={160} /> : null}
        {type === 'general' ? <F name="subject" label="Subject" required errors={errors} maxLength={200} /> : null}
      </div>
      {(type === 'buyer' || type === 'supplier') && (
        <div className="two">
          <F name="country" label="Country" required errors={errors} autoComplete="country-name" maxLength={80} />
          {type === 'buyer'
            ? <F name="product_interest" label="Product interest" errors={errors} maxLength={200} />
            : <F name="material_category" label="Material / service category" required errors={errors} maxLength={160} />}
        </div>
      )}
      {type === 'buyer' && <F name="estimated_requirement" label="Estimated requirement (e.g. quantity, season)" errors={errors} maxLength={200} />}
      {type === 'investor' && <F name="subject" label="Subject" required errors={errors} maxLength={200} />}
      <F name="message" label={type === 'career' ? 'Cover note' : 'Message'} area required={type !== 'career'} errors={errors} maxLength={5000} />
      {type === 'career' && (
        <label className="fld-file">
          <span style={{ fontWeight: 700 }}>CV</span>
          <input type="file" name="cv" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" />
          <span className="muted" style={{ fontSize: 13 }}>PDF or DOCX, max 5 MB</span>
          {errors.cv && <em className="err">{errors.cv}</em>}
        </label>
      )}
      {/* honeypot — real visitors never see or fill this */}
      <label className="hp" aria-hidden="true">Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className="check">
        <input type="checkbox" name="consent" value="true" required />
        <span>I agree that Ananta Companies may store and use these details to respond to my enquiry, as described in the privacy notice.{errors.consent && <em className="err" style={{ display: 'block', color: '#b3261e' }}>{errors.consent}</em>}</span>
      </label>
      <div><button className="btn" disabled={state.status === 'sending'}>{state.status === 'sending' ? 'Sending…' : 'Send message'}<span className="arr"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span></button></div>
    </form>
  );
}
