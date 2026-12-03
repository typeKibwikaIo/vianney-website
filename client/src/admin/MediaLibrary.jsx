import { useCallback, useEffect, useRef, useState } from 'react';
import { api, uploadFiles } from '../lib/api.js';
import { UploadIcon } from '../components/Icons.jsx';
import { Modal, PageTop, useToast, useCan, MediaPreview, Text, ConfirmButton } from './ui.jsx';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const IMAGE_MAX = 25 * 1024 * 1024;
const VIDEO_MAX = 1024 * 1024 * 1024;
const fmtSize = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);

/** Grab a frame from a local video file to use as its poster. */
function makePoster(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    const done = (blob) => { URL.revokeObjectURL(url); resolve(blob ? new File([blob], `${file.name.replace(/\.\w+$/, '')}-poster.jpg`, { type: 'image/jpeg' }) : null); };
    const fail = setTimeout(() => done(null), 15000);
    v.onloadedmetadata = () => { v.currentTime = Math.min(1.5, (v.duration || 2) / 3); };
    v.onseeked = () => {
      clearTimeout(fail);
      const scale = Math.min(1, 1600 / (v.videoWidth || 1600));
      const c = document.createElement('canvas');
      c.width = Math.round((v.videoWidth || 1280) * scale); c.height = Math.round((v.videoHeight || 720) * scale);
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      c.toBlob(done, 'image/jpeg', 0.86);
    };
    v.onerror = () => { clearTimeout(fail); done(null); };
  });
}

function validate(file, accept) {
  const isImg = IMAGE_TYPES.includes(file.type); const isVid = VIDEO_TYPES.includes(file.type);
  if (!isImg && !isVid) return 'Unsupported file type';
  if (accept === 'image' && !isImg) return 'Only images are allowed here';
  if (accept === 'video' && !isVid) return 'Only videos are allowed here';
  if (isImg && file.size > IMAGE_MAX) return `Image too large (${fmtSize(file.size)}, max 25 MB)`;
  if (isVid && file.size > VIDEO_MAX) return `Video too large (${fmtSize(file.size)}, max 1 GB)`;
  return null;
}

export function Uploader({ accept = 'any', onUploaded, compact = false }) {
  const [over, setOver] = useState(false);
  const [rows, setRows] = useState([]);
  const input = useRef(null);
  const toast = useToast();

  const handle = useCallback(async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const start = rows.length;
    const items = files.map((f) => ({ name: f.name, size: f.size, progress: 0, error: validate(f, accept), done: false }));
    setRows((r) => [...r, ...items]);
    const created = [];
    for (let i = 0; i < files.length; i++) {
      const idx = start + i;
      if (items[i].error) continue;
      try {
        const res = await uploadFiles('/admin/media', [files[i]], { onProgress: (p) => setRows((r) => r.map((x, k) => (k === idx ? { ...x, progress: p } : x))) });
        let media = res.created[0];
        if (media?.type === 'video') {
          setRows((r) => r.map((x, k) => (k === idx ? { ...x, note: 'Generating poster…' } : x)));
          const poster = await makePoster(files[i]);
          if (poster) media = (await uploadFiles(`/admin/media/${media.id}/poster`, [poster], { field: 'file' }));
        }
        if (media) created.push(media);
        setRows((r) => r.map((x, k) => (k === idx ? { ...x, progress: 1, done: true, note: '' } : x)));
      } catch (e) {
        setRows((r) => r.map((x, k) => (k === idx ? { ...x, error: e.message } : x)));
      }
    }
    if (created.length) { toast(`${created.length} file${created.length > 1 ? 's' : ''} uploaded`); onUploaded?.(created); }
    setTimeout(() => setRows((r) => r.filter((x) => !x.done)), 2500);
  }, [accept, onUploaded, rows.length, toast]);

  const acceptAttr = accept === 'image' ? IMAGE_TYPES.join(',') : accept === 'video' ? VIDEO_TYPES.join(',') : [...IMAGE_TYPES, ...VIDEO_TYPES].join(',');
  return (
    <div>
      <div
        className={`dropzone ${over ? 'over' : ''}`}
        style={compact ? { padding: 'var(--s-5)' } : undefined}
        role="button" tabIndex={0}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
      >
        <UploadIcon size={28} />
        <strong>Drag &amp; drop files here, or click to browse</strong>
        <p>{accept === 'video' ? 'MP4, WebM or MOV up to 1 GB' : accept === 'image' ? 'JPG, PNG, WebP, AVIF up to 25 MB — optimised automatically' : 'Images (up to 25 MB, optimised to WebP) and videos (MP4/WebM/MOV, up to 1 GB)'}</p>
        <input ref={input} type="file" multiple accept={acceptAttr} hidden onChange={(e) => { handle(e.target.files); e.target.value = ''; }} />
      </div>
      {rows.length > 0 && (
        <div className="uploads">
          {rows.map((r, i) => (
            <div key={i} className={`upload-row ${r.error ? 'err' : ''}`}>
              <span>{r.name} <span style={{ color: 'var(--text-3)' }}>· {fmtSize(r.size)}</span></span>
              {r.error ? <span>{r.error}</span> : <div className="bar"><span style={{ width: `${Math.round(r.progress * 100)}%` }} /></div>}
              <span>{r.error ? '' : r.note ? '…' : r.done ? 'Done' : `${Math.round(r.progress * 100)}%`}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function useLibrary(type) {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const load = useCallback(() => {
    const qs = new URLSearchParams(); if (type) qs.set('type', type); if (q) qs.set('q', q);
    api(`/admin/media?${qs}`).then(setItems).catch(() => setItems([]));
  }, [type, q]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  return { items, setItems, q, setQ, reload: load };
}

export function MediaPicker({ accept = 'any', multiple = false, onPick, onClose }) {
  const type = accept === 'image' || accept === 'video' ? accept : '';
  const lib = useLibrary(type);
  const [sel, setSel] = useState([]);
  const toggle = (m) => {
    if (!multiple) { onPick([m]); return; }
    setSel((s) => (s.find((x) => x.id === m.id) ? s.filter((x) => x.id !== m.id) : [...s, m]));
  };
  return (
    <Modal title={multiple ? 'Select media' : 'Choose media'} onClose={onClose}
      footer={multiple && <><span style={{ marginRight: 'auto', color: 'var(--text-2)' }}>{sel.length} selected</span><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-dark" disabled={!sel.length} onClick={() => onPick(sel)}>Add {sel.length || ''} item{sel.length === 1 ? '' : 's'}</button></>}>
      <Uploader compact accept={accept} onUploaded={(created) => { lib.setItems((it) => [...created, ...(it || [])]); if (multiple) setSel((s) => [...s, ...created]); }} />
      <div className="filters" style={{ marginTop: 'var(--s-4)' }}>
        <input type="search" placeholder="Search media…" value={lib.q} onChange={(e) => lib.setQ(e.target.value)} aria-label="Search media" />
      </div>
      {!lib.items ? <p>Loading…</p> : lib.items.length === 0 ? <p style={{ color: 'var(--text-2)' }}>No media yet — upload some above.</p> : (
        <div className="lib-grid">
          {lib.items.map((m) => {
            const idx = sel.findIndex((x) => x.id === m.id);
            return (
              <button type="button" key={m.id} className={`lib-item ${idx >= 0 ? 'selected' : ''}`} onClick={() => toggle(m)}>
                <div className="pv"><MediaPreview item={{ type: m.type, url: m.type === 'image' ? (m.thumbUrl || m.url) : m.url, poster: m.posterUrl }} /></div>
                <div className="nm">{m.originalName || m.url.split('/').pop()}</div>
                {idx >= 0 && <span className="sel">{idx + 1}</span>}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

export default function MediaLibraryPage() {
  const [type, setType] = useState('');
  const lib = useLibrary(type);
  const [editing, setEditing] = useState(null);
  const can = useCan();
  const toast = useToast();
  const replaceInput = useRef(null);

  const save = async () => {
    try {
      const m = await api(`/admin/media/${editing.id}`, { method: 'PUT', body: { alt: editing.alt, caption: editing.caption } });
      lib.setItems((it) => it.map((x) => (x.id === m.id ? m : x))); setEditing(null); toast('Media updated');
    } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async (m) => {
    try { await api(`/admin/media/${m.id}`, { method: 'DELETE' }); lib.setItems((it) => it.filter((x) => x.id !== m.id)); setEditing(null); toast('Media deleted'); }
    catch (e) { toast(e.message, 'err'); }
  };
  const replace = async (file) => {
    if (!file) return;
    try {
      let m = await uploadFiles(`/admin/media/${editing.id}/replace`, [file], { field: 'file' });
      if (m.type === 'video') { const p = await makePoster(file); if (p) m = await uploadFiles(`/admin/media/${m.id}/poster`, [p], { field: 'file' }); }
      lib.setItems((it) => it.map((x) => (x.id === m.id ? m : x))); setEditing(m); toast('File replaced everywhere it was used');
    } catch (e) { toast(e.message, 'err'); }
  };

  return (
    <>
      <PageTop title="Media library" />
      <div className="card"><Uploader onUploaded={(created) => lib.setItems((it) => [...created, ...(it || [])])} /></div>
      <div className="card">
        <div className="filters">
          <input type="search" placeholder="Search by name, alt text or caption" value={lib.q} onChange={(e) => lib.setQ(e.target.value)} aria-label="Search media" />
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type"><option value="">All types</option><option value="image">Images</option><option value="video">Videos</option></select>
          <span style={{ alignSelf: 'center', color: 'var(--text-2)' }}>{lib.items?.length ?? 0} files</span>
        </div>
        {!lib.items ? <p>Loading…</p> : (
          <div className="lib-grid">
            {lib.items.map((m) => (
              <button type="button" key={m.id} className="lib-item" onClick={() => setEditing({ ...m })}>
                <div className="pv"><MediaPreview item={{ type: m.type, url: m.type === 'image' ? (m.thumbUrl || m.url) : m.url, poster: m.posterUrl }} /></div>
                <div className="nm">{m.originalName}</div>
              </button>
            ))}
          </div>
        )}
      </div>
      {editing && (
        <Modal title="Media details" size="sm" onClose={() => setEditing(null)}
          footer={<>
            {can('media.delete') && <ConfirmButton onConfirm={() => remove(editing)} message="Delete this file? Pages using it will show an empty slot.">Delete</ConfirmButton>}
            <button className="btn btn-outline" onClick={() => replaceInput.current?.click()}>Replace file</button>
            <button className="btn btn-dark" onClick={save}>Save</button>
          </>}>
          <div style={{ borderRadius: 10, overflow: 'hidden', background: 'var(--bg-muted)', marginBottom: 16 }}>
            {editing.type === 'video' ? <video src={editing.url} poster={editing.posterUrl || undefined} controls style={{ width: '100%' }} /> : <img src={editing.url} alt="" style={{ width: '100%' }} />}
          </div>
          <p style={{ color: 'var(--text-2)', marginBottom: 12, fontSize: 12 }}>{editing.originalName} · {fmtSize(editing.size)}{editing.width ? ` · ${editing.width}×${editing.height}` : ''}<br /><code>{editing.url}</code></p>
          <Text label="Alt text" help="Describe the image for screen readers and search engines." value={editing.alt} onChange={(v) => setEditing({ ...editing, alt: v })} />
          <Text label="Caption" value={editing.caption} onChange={(v) => setEditing({ ...editing, caption: v })} />
          <input ref={replaceInput} type="file" hidden accept={editing.type === 'video' ? VIDEO_TYPES.join(',') : IMAGE_TYPES.join(',')} onChange={(e) => { replace(e.target.files[0]); e.target.value = ''; }} />
        </Modal>
      )}
    </>
  );
}
