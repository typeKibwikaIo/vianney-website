import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CloseIcon, DragIcon, ImageIcon, TrashIcon, UpIcon, ChevronDown, ChevronLeft, ChevronRight } from '../components/Icons.jsx';
import { thumbUrl, embedPoster } from '../lib/media.js';

/* ---------- Auth ---------- */
export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export function useCan() {
  const { user } = useAuth();
  return (perm) => !!user?.permissions?.includes(perm);
}

/* ---------- Toasts ---------- */
const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((msg, type = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === 'err' ? 6000 : 3000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>)}</div>
    </ToastContext.Provider>
  );
}

/* ---------- Modal ---------- */
export function Modal({ title, onClose, children, footer, size = '' }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = o; };
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><CloseIcon size={18} /></button></header>
        <div className="body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
}

/* ---------- Form fields ---------- */
let uid = 0;
const useId = () => { const r = useRef(null); if (!r.current) r.current = `f${++uid}`; return r.current; };

export function Field({ label, help, children, id }) {
  return <div className="f">{label && <label htmlFor={id}>{label}</label>}{children}{help && <span className="help">{help}</span>}</div>;
}
export function Text({ label, help, value, onChange, type = 'text', ...rest }) {
  const id = useId();
  return <Field label={label} help={help} id={id}><input id={id} type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} /></Field>;
}
export function Area({ label, help, value, onChange, rows = 4, ...rest }) {
  const id = useId();
  return <Field label={label} help={help} id={id}><textarea id={id} rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} /></Field>;
}
export function Select({ label, help, value, onChange, options, ...rest }) {
  const id = useId();
  return (
    <Field label={label} help={help} id={id}>
      <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}
export function Check({ label, checked, onChange, disabled }) {
  return <label className="check"><input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} /> {label}</label>;
}

/* ---------- Sorting ---------- */
export function move(list, from, to) {
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}

/** Drag-and-drop + button reordering for any list. */
export function useDragSort(items, onChange) {
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const props = (i) => ({
    draggable: true,
    onDragStart: (e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); },
    onDragOver: (e) => { if (drag === null) return; e.preventDefault(); setOver(i); },
    onDragLeave: () => setOver((o) => (o === i ? null : o)),
    onDrop: (e) => { e.preventDefault(); if (drag !== null && drag !== i) onChange(move(items, drag, i)); setDrag(null); setOver(null); },
    onDragEnd: () => { setDrag(null); setOver(null); },
    className: `${drag === i ? 'dragging' : ''} ${over === i && drag !== i ? 'drop-target' : ''}`,
  });
  return props;
}

export function SortableList({ items, onChange, render, keyOf = (it, i) => it?.id ?? i }) {
  const dragProps = useDragSort(items, onChange);
  return (
    <div className="sortable">
      {items.map((it, i) => {
        const p = dragProps(i);
        return (
          <div key={keyOf(it, i)} {...p} className={`sort-item ${p.className}`}>
            <span className="drag-handle" title="Drag to reorder"><DragIcon /></span>
            <div className="content">{render(it, i)}</div>
            <div className="tools">
              <button type="button" className="icon-btn" disabled={i === 0} onClick={() => onChange(move(items, i, i - 1))} aria-label="Move up"><UpIcon size={16} /></button>
              <button type="button" className="icon-btn" disabled={i === items.length - 1} onClick={() => onChange(move(items, i, i + 1))} aria-label="Move down"><ChevronDown size={16} /></button>
              <button type="button" className="icon-btn danger" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="Remove"><TrashIcon size={16} /></button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Media preview ---------- */
export function MediaPreview({ item }) {
  if (!item?.url) return <ImageIcon />;
  if (item.type === 'video') {
    const poster = item.poster || embedPoster(item.url);
    return <>{poster ? <img src={thumbUrl(poster, 400)} alt="" /> : <video src={`${item.url}#t=0.5`} muted preload="metadata" />}<span className="vid-tag">VIDEO</span></>;
  }
  return <img src={thumbUrl(item.url, 400)} alt="" />;
}

/** Converts a media-library record into the {type,url,poster,alt,caption} shape used in content. */
export function fromLibrary(m) {
  return { type: m.type, url: m.url, poster: m.posterUrl || '', alt: m.alt || '', caption: m.caption || '' };
}

/* Single media slot: choose from library, upload, or paste a URL (YouTube/Vimeo allowed for video). */
export function MediaField({ label, value, onChange, accept = 'image', help, showMeta = false }) {
  const [picking, setPicking] = useState(false);
  const v = value || {};
  const set = (patch) => onChange({ ...v, ...patch });
  return (
    <div className="f">
      {label && <span className="label">{label}</span>}
      <div className="media-field">
        <div className="preview"><MediaPreview item={v.url ? { ...v, type: v.type || accept } : null} /></div>
        <div className="side">
          <div className="btns">
            <button type="button" className="btn btn-outline" onClick={() => setPicking(true)}>{v.url ? 'Replace' : 'Choose media'}</button>
            {v.url && <button type="button" className="btn danger" onClick={() => onChange(null)}>Remove</button>}
          </div>
          <input type="text" placeholder={accept === 'video' ? 'or paste a video URL (MP4, YouTube, Vimeo)' : 'or paste an image URL'} value={v.url || ''} onChange={(e) => set({ url: e.target.value, type: v.type || (accept === 'any' ? 'image' : accept) })} aria-label={`${label || 'Media'} URL`} />
          {showMeta && <input type="text" placeholder="Alt text (describe the image)" value={v.alt || ''} onChange={(e) => set({ alt: e.target.value })} aria-label="Alt text" />}
          {showMeta && <input type="text" placeholder="Caption (optional)" value={v.caption || ''} onChange={(e) => set({ caption: e.target.value })} aria-label="Caption" />}
          {(v.type === 'video' || accept === 'video') && v.url && <input type="text" placeholder="Poster image URL (optional)" value={v.poster || ''} onChange={(e) => set({ poster: e.target.value })} aria-label="Poster URL" />}
        </div>
      </div>
      {help && <span className="help">{help}</span>}
      {picking && <LazyPicker accept={accept} onClose={() => setPicking(false)} onPick={([m]) => { onChange({ ...fromLibrary(m), alt: v.alt || m.alt || '', caption: v.caption || m.caption || '' }); setPicking(false); }} />}
    </div>
  );
}

/* Simple string-URL wrapper around MediaField. */
export function UrlMediaField({ label, value, onChange, accept = 'image', help }) {
  return <MediaField label={label} help={help} accept={accept} value={value ? { url: value, type: accept === 'video' ? 'video' : 'image' } : null} onChange={(m) => onChange(m?.url || '')} />;
}

/* A list of media items (gallery, carousel, hero row). */
export function MediaListField({ label, value = [], onChange, accept = 'any', withRatio = false, help }) {
  const [picking, setPicking] = useState(false);
  const dragProps = useDragSort(value, onChange);
  const update = (i, patch) => onChange(value.map((m, k) => (k === i ? { ...m, ...patch } : m)));
  return (
    <div className="f">
      {label && <span className="label">{label}</span>}
      <div className="media-strip">
        {value.map((m, i) => {
          const p = dragProps(i);
          return (
            <div key={`${m.url}-${i}`} {...p} className={`media-chip ${p.className}`}>
              <div className="pv"><MediaPreview item={m} /></div>
              <div className="tools">
                <button type="button" onClick={() => i > 0 && onChange(move(value, i, i - 1))} aria-label="Move left"><ChevronLeft size={14} /></button>
                <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} aria-label="Remove"><TrashIcon size={14} /></button>
                <button type="button" onClick={() => i < value.length - 1 && onChange(move(value, i, i + 1))} aria-label="Move right"><ChevronRight size={14} /></button>
              </div>
              {withRatio && (
                <select value={m.ratio || '4/3'} onChange={(e) => update(i, { ratio: e.target.value })} aria-label="Aspect ratio">
                  {['4/3', '3/4', '16/9', '1/1', '3/2', '2/3', '4/5', '21/9'].map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              )}
              <input value={m.caption || ''} placeholder="Caption" onChange={(e) => update(i, { caption: e.target.value })} aria-label="Caption" />
            </div>
          );
        })}
        <button type="button" className="media-chip" onClick={() => setPicking(true)} style={{ display: 'grid', placeItems: 'center', border: '2px dashed var(--border-strong)', borderRadius: 8, aspectRatio: '1', color: 'var(--text-2)', fontWeight: 600, fontSize: 12 }}>+ Add media</button>
      </div>
      {help && <span className="help">{help}</span>}
      {picking && <LazyPicker multiple accept={accept} onClose={() => setPicking(false)} onPick={(list) => { onChange([...value, ...list.map((m) => ({ ...fromLibrary(m), ...(withRatio ? { ratio: m.width && m.height ? closestRatio(m.width / m.height) : '4/3' } : {}) }))]); setPicking(false); }} />}
    </div>
  );
}

function closestRatio(r) {
  const opts = { '4/3': 4 / 3, '3/4': 3 / 4, '16/9': 16 / 9, '1/1': 1, '3/2': 1.5, '2/3': 2 / 3, '4/5': 0.8 };
  return Object.entries(opts).sort((a, b) => Math.abs(a[1] - r) - Math.abs(b[1] - r))[0][0];
}

/* Picker is in MediaLibrary.jsx; import lazily to avoid a circular import. */
import { MediaPicker } from './MediaLibrary.jsx';
function LazyPicker(props) { return <MediaPicker {...props} />; }

/* ---------- Key/value list editor (credits, socials, stats…) ---------- */
export function PairList({ label, value = [], onChange, keys = ['label', 'url'], placeholders = ['Label', 'URL'], addLabel = 'Add row' }) {
  return (
    <div className="f">
      {label && <span className="label">{label}</span>}
      {value.map((row, i) => (
        <div className="list-editor-row" key={i}>
          {keys.map((k, j) => <input key={k} value={row[k] || ''} placeholder={placeholders[j]} aria-label={placeholders[j]} onChange={(e) => onChange(value.map((r, x) => (x === i ? { ...r, [k]: e.target.value } : r)))} />)}
          <button type="button" className="icon-btn danger" onClick={() => onChange(value.filter((_, x) => x !== i))} aria-label="Remove row"><TrashIcon size={16} /></button>
        </div>
      ))}
      <div><button type="button" className="btn btn-outline" onClick={() => onChange([...value, Object.fromEntries(keys.map((k) => [k, '']))])}>+ {addLabel}</button></div>
    </div>
  );
}

export function ConfirmButton({ onConfirm, children = 'Delete', message = 'Are you sure? This cannot be undone.', className = 'btn danger', ...rest }) {
  return <button type="button" className={className} onClick={() => { if (window.confirm(message)) onConfirm(); }} {...rest}>{children}</button>;
}

export function PageTop({ title, children }) {
  return <div className="adm-top"><h1>{title}</h1><div className="actions">{children}</div></div>;
}
