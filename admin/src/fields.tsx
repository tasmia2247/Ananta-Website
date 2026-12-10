import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import { get } from './api.js';
import { L, mediaUrl } from './ui.jsx';
import { MediaPickerModal } from './pages/MediaLibrary.jsx';
import type { LucideIcon } from 'lucide-react';
import type { Block, BlockType, ContentRecord, FieldDef, KeyValueRow, MediaAsset, RefOption } from './types';

/** A record field's value: its shape depends on the field type, so it stays loose. */
export type FieldValue = any;

// ── Options cache for ref pickers ─────────────────────────────────────────
// Keys: "<module>" → loaded options, "p:<module>" → the in-flight request.
const optCache = new Map<string | null | undefined, RefOption[] | Promise<RefOption[]>>();
export function useOptions(module: string | null | undefined): RefOption[] | null {
  const [opts, setOpts] = useState<RefOption[] | null>((optCache.get(module) as RefOption[] | undefined) || null);
  useEffect(() => {
    if (!module) return;
    let live = true;
    const p = (optCache.get(`p:${module}`) as Promise<RefOption[]> | undefined) || get<RefOption[]>(`/api/admin/content/${module}/options`);
    optCache.set(`p:${module}`, p);
    p.then((r) => { optCache.set(module, r); if (live) setOpts(r); }).catch(() => live && setOpts([]));
    return () => { live = false; };
  }, [module]);
  return opts;
}
export const invalidateOptions = (module: string) => { optCache.delete(module); optCache.delete(`p:${module}`); };

// ── Media fetch cache ────────────────────────────────────────────────────
const mediaCache = new Map<number, Promise<MediaAsset | null>>();
export function useMedia(ids: number[] | null | undefined): MediaAsset[] {
  const key = (ids || []).join(',');
  const [items, setItems] = useState<MediaAsset[]>([]);
  useEffect(() => {
    let live = true;
    Promise.all((ids || []).map((id) => {
      if (!mediaCache.has(id)) mediaCache.set(id, get<{ item: MediaAsset }>(`/api/admin/media/${id}`).then((r) => r.item).catch(() => null));
      return mediaCache.get(id);
    })).then((r) => live && setItems(r.filter(Boolean) as MediaAsset[]));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return items;
}

// ── Inputs ───────────────────────────────────────────────────────────────
function Counter({ value, max }: { value?: FieldValue; max?: number }) {
  if (!max) return null;
  const n = String(value || '').length;
  return <div className={`counter ${n > max ? 'over' : ''}`}>{n} / {max}</div>;
}

export interface RichTextProps {
  /** HTML */
  value?: string | null;
  onChange: (html: string) => void;
  id?: string;
}
export function RichText({ value, onChange, id }: RichTextProps) {
  const [picker, setPicker] = useState(false);
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3, 4] } }), Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer' } }), Image],
    content: value || '',
    onUpdate: ({ editor: ed }) => onChange(ed.isEmpty ? '' : ed.getHTML()),
  });
  useEffect(() => { if (editor && value !== editor.getHTML() && !editor.isFocused) editor.commands.setContent(value || '', false); }, [value, editor]);
  if (!editor) return null;
  const B = ({ on, cmd, icon: I, label }: { on?: boolean; cmd: () => void; icon: LucideIcon; label: string }) => <button type="button" className={on ? 'on' : ''} onClick={cmd} title={label} aria-label={label}><I /></button>;
  const link = () => {
    const prev = editor.getAttributes('link').href;
    const url = window.prompt('Link URL (https://… or /page)', prev || '');
    if (url === null) return;
    if (!url) { editor.chain().focus().unsetLink().run(); return; }
    if (!/^(https?:\/\/|\/|mailto:|tel:)/.test(url)) { alert('Use https://, /path, mailto: or tel: links only.'); return; }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url, target: /^https?:/.test(url) ? '_blank' : null }).run();
  };
  return (
    <div className="rt" id={id}>
      <div className="rt-bar">
        <B on={editor.isActive('bold')} cmd={() => editor.chain().focus().toggleBold().run()} icon={L.Bold} label="Bold" />
        <B on={editor.isActive('italic')} cmd={() => editor.chain().focus().toggleItalic().run()} icon={L.Italic} label="Italic" />
        <B on={editor.isActive('strike')} cmd={() => editor.chain().focus().toggleStrike().run()} icon={L.Strikethrough} label="Strike" />
        <span className="div" />
        <B on={editor.isActive('heading', { level: 2 })} cmd={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} icon={L.Heading2} label="Heading 2" />
        <B on={editor.isActive('heading', { level: 3 })} cmd={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} icon={L.Heading3} label="Heading 3" />
        <B on={editor.isActive('bulletList')} cmd={() => editor.chain().focus().toggleBulletList().run()} icon={L.List} label="Bullet list" />
        <B on={editor.isActive('orderedList')} cmd={() => editor.chain().focus().toggleOrderedList().run()} icon={L.ListOrdered} label="Numbered list" />
        <B on={editor.isActive('blockquote')} cmd={() => editor.chain().focus().toggleBlockquote().run()} icon={L.Quote} label="Quote" />
        <span className="div" />
        <B on={editor.isActive('link')} cmd={link} icon={L.Link2} label="Link" />
        <B cmd={() => setPicker(true)} icon={L.ImagePlus} label="Insert image" />
        <B cmd={() => editor.chain().focus().setHorizontalRule().run()} icon={L.Minus} label="Divider" />
        <span className="div" />
        <B cmd={() => editor.chain().focus().undo().run()} icon={L.Undo2} label="Undo" />
        <B cmd={() => editor.chain().focus().redo().run()} icon={L.Redo2} label="Redo" />
      </div>
      <EditorContent editor={editor} />
      {picker && <MediaPickerModal kind="image" onClose={() => setPicker(false)} onPick={(m: MediaAsset) => { setPicker(false); editor.chain().focus().setImage({ src: mediaUrl(m, 1600), alt: m.alt_text || m.title || '' }).run(); }} />}
    </div>
  );
}

export interface MediaFieldProps {
  /** media_assets id */
  value?: number | null;
  onChange: (id: number | null) => void;
  /** Accepted kinds, e.g. "image,video" or "document" */
  accept?: string;
}
export function MediaField({ value, onChange, accept }: MediaFieldProps) {
  const [open, setOpen] = useState(false);
  const [m] = useMedia(value ? [value] : []);
  const kind = accept?.includes('document') ? 'document' : accept === 'video' ? 'video' : accept?.includes('video') ? '' : 'image';
  return (
    <>
      <div className="picker-box">
        <div className="prev">{m ? (m.kind === 'image' ? <img src={mediaUrl(m)} alt="" /> : m.kind === 'video' ? <L.Film /> : <L.FileText />) : <L.ImageOff color="#9aa8b5" />}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          {m ? <><b style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.title}</b><span className="small muted">{m.width ? `${m.width}×${m.height} · ` : ''}{m.mime}</span>{m.kind === 'image' && !m.alt_text && <div className="small" style={{ color: 'var(--warn)' }}>No alt text set</div>}</> : <span className="muted">No file selected</span>}
        </div>
        <div className="row">
          <button type="button" className="btn sm" onClick={() => setOpen(true)}>{m ? 'Change' : 'Choose'}</button>
          {m && <button type="button" className="btn sm ghost" onClick={() => onChange(null)} aria-label="Remove"><L.X /></button>}
        </div>
      </div>
      {open && <MediaPickerModal kind={kind} onClose={() => setOpen(false)} onPick={(x: MediaAsset) => { setOpen(false); onChange(x.id); }} />}
    </>
  );
}

export interface MediaMultiFieldProps {
  /** media_assets ids, in display order */
  value?: number[];
  onChange: (ids: number[]) => void;
}
export function MediaMultiField({ value = [], onChange }: MediaMultiFieldProps) {
  const [open, setOpen] = useState(false);
  const items = useMedia(value);
  const byId = new Map(items.map((m) => [m.id, m]));
  const drag = useRef<number | null>(null);
  return (
    <>
      <div className="picker-multi">
        {value.map((id, i) => (
          <div key={id} className="it" draggable onDragStart={() => { drag.current = i; }} onDragOver={(e) => e.preventDefault()}
            onDrop={() => { const a = [...value]; const [x] = a.splice(drag.current!, 1); a.splice(i, 0, x); onChange(a); }}>
            {byId.get(id) && <img src={mediaUrl(byId.get(id)!)} alt="" />}
            <button type="button" onClick={() => onChange(value.filter((v) => v !== id))} aria-label="Remove"><L.X size={12} /></button>
          </div>
        ))}
        <button type="button" className="btn" style={{ width: 86, height: 66 }} onClick={() => setOpen(true)}><L.Plus /></button>
      </div>
      {open && <MediaPickerModal kind="image" multi onClose={() => setOpen(false)} onPick={(xs: MediaAsset[]) => { setOpen(false); onChange([...new Set([...value, ...xs.map((x) => x.id)])]); }} />}
    </>
  );
}

export interface RefFieldProps {
  /** Target module key */
  module?: string | null;
  value?: number | null;
  onChange: (id: number | null) => void;
  id?: string;
}
export function RefField({ module, value, onChange, id }: RefFieldProps) {
  const opts = useOptions(module);
  return (
    <select id={id} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">— None —</option>
      {(opts || []).map((o) => <option key={o.id} value={o.id}>{o.label}{o.status !== 'published' ? ` (${o.status})` : ''}</option>)}
    </select>
  );
}

export interface RefsFieldProps {
  /** Target module key */
  module?: string | null;
  value?: number[];
  onChange: (ids: number[]) => void;
  /** id of the search input (also focused when the chip box is clicked) */
  id: string;
}
export function RefsField({ module, value = [], onChange, id }: RefsFieldProps) {
  const opts = useOptions(module) || [];
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hl, setHl] = useState(0);
  const byId = useMemo(() => new Map(opts.map((o) => [o.id, o])), [opts]);
  const filtered = opts.filter((o) => !value.includes(o.id) && String(o.label).toLowerCase().includes(q.toLowerCase())).slice(0, 50);
  const add = (o: RefOption) => { onChange([...value, o.id]); setQ(''); setHl(0); };
  return (
    <div className="chips" onClick={() => document.getElementById(id)?.focus()}>
      {value.map((v) => <span key={v} className="chip">{byId.get(v)?.label || `#${v}`}<button type="button" onClick={() => onChange(value.filter((x) => x !== v))} aria-label="Remove"><L.X size={12} /></button></span>)}
      <input id={id} value={q} placeholder={value.length ? '' : 'Search and add…'} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setHl(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHl(Math.min(hl + 1, filtered.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setHl(Math.max(hl - 1, 0)); }
          if (e.key === 'Enter' && filtered[hl]) { e.preventDefault(); add(filtered[hl]); }
          if (e.key === 'Backspace' && !q && value.length) onChange(value.slice(0, -1));
        }} role="combobox" aria-expanded={open} />
      {open && filtered.length > 0 && (
        <div className="dropdown" role="listbox">
          {filtered.map((o, i) => <button type="button" key={o.id} className={i === hl ? 'hl' : ''} onMouseDown={(e) => { e.preventDefault(); add(o); }}><span>{o.label}</span><span className="small muted">{o.status}</span></button>)}
        </div>
      )}
    </div>
  );
}

export interface KeyValueFieldProps {
  value?: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
}
export function KeyValueField({ value = [], onChange }: KeyValueFieldProps) {
  const rows = Array.isArray(value) ? value : [];
  const set = (i: number, k: keyof KeyValueRow, v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div>
      {rows.map((r, i) => (
        <div className="kv-row" key={i}>
          <input className="input" placeholder="Label" value={r.label || ''} onChange={(e) => set(i, 'label', e.target.value)} />
          <input className="input" placeholder="Value" value={r.value || ''} onChange={(e) => set(i, 'value', e.target.value)} />
          <button type="button" className="btn icon" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label="Remove row"><L.Trash2 /></button>
        </div>
      ))}
      <button type="button" className="btn sm" onClick={() => onChange([...rows, { label: '', value: '' }])}><L.Plus /> Add row</button>
    </div>
  );
}

const BLOCKS: Record<BlockType, string> = { text: 'Text', image: 'Image', quote: 'Quote', stats: 'Figures', cta: 'Call to action', columns: 'Feature list' };
export interface BlocksFieldProps {
  value?: Block[];
  onChange: (blocks: Block[]) => void;
}
export function BlocksField({ value = [], onChange }: BlocksFieldProps) {
  const blocks = Array.isArray(value) ? value : [];
  const set = (i: number, patch: Partial<Block>) => onChange(blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const move = (i: number, d: number) => { const a = [...blocks]; const [x] = a.splice(i, 1); a.splice(i + d, 0, x); onChange(a); };
  return (
    <div className="blocks">
      {blocks.map((b, i) => (
        <div className="block" key={i}>
          <div className="block-h"><span className="tag">{BLOCKS[b.type]}</span><span style={{ flex: 1 }} />
            <button type="button" className="btn sm ghost icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><L.ArrowUp /></button>
            <button type="button" className="btn sm ghost icon" disabled={i === blocks.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><L.ArrowDown /></button>
            <button type="button" className="btn sm ghost icon danger" onClick={() => onChange(blocks.filter((_, j) => j !== i))} aria-label="Remove block"><L.Trash2 /></button>
          </div>
          {b.type !== 'image' && <div className="field"><label>Title</label><input className="input" value={b.title || ''} onChange={(e) => set(i, { title: e.target.value })} /></div>}
          {['text', 'quote', 'cta'].includes(b.type) && <div className="field"><label>{b.type === 'quote' ? 'Quote' : 'Body'}</label><RichText value={b.body} onChange={(v) => set(i, { body: v })} /></div>}
          {b.type === 'quote' && <div className="field"><label>Attribution</label><input className="input" value={b.cite || ''} onChange={(e) => set(i, { cite: e.target.value })} /></div>}
          {['image', 'cta'].includes(b.type) && <div className="field"><label>Image</label><MediaField value={b.media_id} onChange={(v) => set(i, { media_id: v })} /></div>}
          {b.type === 'cta' && <div className="grid g2"><div className="field"><label>Button label</label><input className="input" value={b.cta_label || ''} onChange={(e) => set(i, { cta_label: e.target.value })} /></div><div className="field"><label>Button link</label><input className="input" value={b.cta_url || ''} onChange={(e) => set(i, { cta_url: e.target.value })} /></div></div>}
          {['stats', 'columns'].includes(b.type) && <div className="field"><label>Items</label><KeyValueField value={b.items} onChange={(v) => set(i, { items: v })} /></div>}
        </div>
      ))}
      <div className="row wrap">{Object.entries(BLOCKS).map(([k, l]) => <button type="button" key={k} className="btn sm" onClick={() => onChange([...blocks, { type: k as BlockType }])}><L.Plus /> {l}</button>)}</div>
    </div>
  );
}

const toLocalInput = (v: string | number | Date | null | undefined) => {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
};

export interface FieldInputProps {
  f: FieldDef;
  value: FieldValue;
  onChange: (value: FieldValue) => void;
  /** The whole record being edited (used for slug placeholders) */
  record?: Partial<ContentRecord> | null;
  disabled?: boolean;
}
export function FieldInput({ f, value, onChange, record, disabled }: FieldInputProps) {
  const id = `f-${f.name}`;
  const common = { id, disabled: disabled || f.readonly || f.editable === false };
  switch (f.type) {
    case 'text': return <><textarea {...common} className="input" rows={(f.max as number) > 400 ? 5 : 3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} /><Counter value={value} max={f.max} /></>;
    case 'richtext': return <RichText id={id} value={value} onChange={onChange} />;
    case 'int': case 'decimal': return <input {...common} className="input" type="number" step={f.type === 'int' ? 1 : 'any'} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)} />;
    case 'date': return <input {...common} className="input" type="date" value={value ? String(value).slice(0, 10) : ''} onChange={(e) => onChange(e.target.value || null)} />;
    case 'datetime': return <input {...common} className="input" type="datetime-local" value={toLocalInput(value)} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)} />;
    case 'bool': return <label className="switch"><input {...common} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} /> {value ? 'Yes' : 'No'}</label>;
    case 'select': return (
      <select {...common} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        {!f.required && <option value="">— Select —</option>}
        {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
    case 'slug': return <div className="slug-wrap"><span>/</span><input {...common} value={value ?? ''} placeholder={record?.[f.from as string] ? '' : 'auto-generated from title'} onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))} /></div>;
    case 'media': return <MediaField value={value} onChange={onChange} accept={f.accept} />;
    case 'media_multi': return <MediaMultiField value={value || []} onChange={onChange} />;
    case 'document': return <RefField id={id} module="download_documents" value={value} onChange={onChange} />;
    case 'ref': return <RefField id={id} module={f.ref} value={value} onChange={onChange} />;
    case 'refs': return <RefsField id={id} module={f.ref} value={value || []} onChange={onChange} />;
    case 'keyvalue': return <KeyValueField value={value || []} onChange={onChange} />;
    case 'blocks': return <BlocksField value={value || []} onChange={onChange} />;
    case 'url': return <input {...common} className="input" type="text" inputMode="url" placeholder="/page or https://…" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'email': return <input {...common} className="input" type="email" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'phone': return <input {...common} className="input" type="tel" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    default: return <><input {...common} className="input" type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} maxLength={f.max ? f.max + 20 : undefined} /><Counter value={value} max={f.max} /></>;
  }
}

export interface FieldProps extends FieldInputProps {
  /** Validation message for this field */
  error?: string | null;
}
export function Field({ f, value, onChange, error, record, disabled }: FieldProps) {
  return (
    <div className={`field ${error ? 'has-err' : ''}`}>
      <label htmlFor={`f-${f.name}`}>{f.label}{f.required && <span className="req">*</span>}{f.editable === false && <L.Lock size={13} color="var(--muted)" />}</label>
      <FieldInput f={f} value={value} onChange={onChange} record={record} disabled={disabled} />
      {f.help && <span className="help">{f.help}</span>}
      {error && <span className="err" role="alert">{error}</span>}
    </div>
  );
}

// Display a value compactly in list tables.
export interface CellValueProps {
  f: FieldDef;
  v: FieldValue;
}
export function CellValue({ f, v }: CellValueProps) {
  const opts = useOptions(f.type === 'ref' || f.type === 'refs' ? f.ref : null);
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return <span className="muted">—</span>;
  if (f.type === 'bool') return v ? <L.Check size={16} color="var(--ok)" /> : <span className="muted">—</span>;
  if (f.type === 'select') return <span className="tag">{f.options!.find((o) => o.value === v)?.label || v}</span>;
  if (f.type === 'ref') return <span>{opts?.find((o) => o.id === v)?.label || `#${v}`}</span>;
  if (f.type === 'refs') return <span>{v.slice(0, 3).map((x: number) => <span className="tag" key={x}>{opts?.find((o) => o.id === x)?.label || `#${x}`}</span>)}{v.length > 3 && <span className="muted small">+{v.length - 3}</span>}</span>;
  if (f.type === 'date') return new Date(v).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  if (f.type === 'datetime') return new Date(v).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  if (f.type === 'decimal') return Number(v).toLocaleString();
  return <span>{String(v).slice(0, 80)}</span>;
}
