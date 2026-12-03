import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { thumbUrl } from '../lib/media.js';
import { DragIcon, EditIcon, ExternalIcon, StarIcon, TrashIcon, UpIcon, ChevronDown } from '../components/Icons.jsx';
import {
  Area, Check, ConfirmButton, MediaField, MediaListField, PageTop, PairList, Select, Text, UrlMediaField, move, useAuth, useCan, useDragSort, useToast,
} from './ui.jsx';

const statusOf = (p) => (p.status !== 'published' ? 'draft' : p.publishedAt && new Date(p.publishedAt.replace(' ', 'T') + 'Z') > new Date() ? 'scheduled' : 'published');

export function ProjectList() {
  const [data, setData] = useState(null);
  const [cats, setCats] = useState([]);
  const [filter, setFilter] = useState({ q: '', status: '', category: '' });
  const can = useCan();
  const { user } = useAuth();
  const toast = useToast();

  const load = () => {
    const qs = new URLSearchParams({ sort: 'manual', limit: '100' });
    for (const [k, v] of Object.entries(filter)) if (v) qs.set(k, v);
    api(`/admin/projects?${qs}`).then((d) => setData(d.items)).catch((e) => toast(e.message, 'err'));
  };
  useEffect(() => { const t = setTimeout(load, 150); return () => clearTimeout(t); }, [filter]); // eslint-disable-line
  useEffect(() => { api('/admin/r/categories').then(setCats); }, []);

  const reorder = async (next) => {
    setData(next);
    try { await api('/admin/projects-order', { method: 'PUT', body: { ids: next.map((p) => p.id) } }); toast('Order saved'); }
    catch (e) { toast(e.message, 'err'); load(); }
  };
  const patch = async (p, body, msg) => {
    try { await api(`/admin/projects/${p.id}`, { method: 'PUT', body }); toast(msg); load(); } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async (p) => {
    try { await api(`/admin/projects/${p.id}`, { method: 'DELETE' }); toast('Project deleted'); load(); } catch (e) { toast(e.message, 'err'); }
  };
  const dragProps = useDragSort(data || [], reorder);
  const canSort = can('projects.editAny') && !filter.q && !filter.status && !filter.category;

  return (
    <>
      <PageTop title="Projects">
        <Link to="/admin/projects/new" className="btn btn-dark">+ New project</Link>
      </PageTop>
      <div className="filters">
        <input type="search" placeholder="Search projects" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} aria-label="Search projects" />
        <select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })} aria-label="Status"><option value="">All statuses</option><option value="published">Published</option><option value="draft">Drafts</option></select>
        <select value={filter.category} onChange={(e) => setFilter({ ...filter, category: e.target.value })} aria-label="Category"><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select>
      </div>
      {canSort && <p style={{ color: 'var(--text-2)', marginBottom: 12 }}>Drag rows (or use the arrows) to set the manual order used by “Featured” sorting.</p>}
      <div className="table-wrap">
        <table className="table">
          <thead><tr>{canSort && <th style={{ width: 30 }} />}<th style={{ width: 80 }} /><th>Title</th><th>Category</th><th>Status</th><th>Featured</th><th /></tr></thead>
          <tbody>
            {!data && <tr><td colSpan={7}>Loading…</td></tr>}
            {data?.length === 0 && <tr><td colSpan={7}>No projects yet.</td></tr>}
            {data?.map((p, i) => {
              const st = statusOf(p);
              const dp = canSort ? dragProps(i) : {};
              const mine = can('projects.editAny') || (p.status === 'draft');
              return (
                <tr key={p.id} {...dp}>
                  {canSort && (
                    <td>
                      <span className="drag-handle"><DragIcon /></span>
                    </td>
                  )}
                  <td>{p.coverUrl ? <img className="thumb" src={thumbUrl(p.coverUrl, 200)} alt="" /> : <div className="thumb" />}</td>
                  <td className="title">
                    <Link to={`/admin/projects/${p.id}`}>{p.title}</Link>
                    <div className="muted">{p.client}{p.year ? ` · ${p.year}` : ''} · {p.mediaType}</div>
                  </td>
                  <td>{p.category?.name || '—'}</td>
                  <td><span className={`status ${st}`}>{st}</span></td>
                  <td>
                    <button className={`star-btn ${p.featured ? 'on' : ''}`} disabled={!can('projects.publish')} onClick={() => patch(p, { featured: !p.featured }, p.featured ? 'Removed from featured' : 'Marked as featured')} aria-label={p.featured ? 'Unfeature' : 'Feature'} aria-pressed={p.featured}>
                      <StarIcon filled={p.featured} />
                    </button>
                  </td>
                  <td>
                    <div className="row-actions">
                      {canSort && <>
                        <button className="icon-btn" disabled={i === 0} onClick={() => reorder(move(data, i, i - 1))} aria-label="Move up"><UpIcon size={16} /></button>
                        <button className="icon-btn" disabled={i === data.length - 1} onClick={() => reorder(move(data, i, i + 1))} aria-label="Move down"><ChevronDown size={16} /></button>
                      </>}
                      {can('projects.publish') && (st === 'draft'
                        ? <button className="btn btn-outline" onClick={() => patch(p, { status: 'published' }, 'Published')}>Publish</button>
                        : <button className="btn btn-outline" onClick={() => patch(p, { status: 'draft' }, 'Moved to drafts')}>Unpublish</button>)}
                      {st !== 'draft' && <a className="icon-btn" href={`/work/${p.slug}`} target="_blank" rel="noreferrer" aria-label="View on site"><ExternalIcon size={16} /></a>}
                      {mine && <Link className="icon-btn" to={`/admin/projects/${p.id}`} aria-label="Edit"><EditIcon size={16} /></Link>}
                      {can('projects.delete') && <ConfirmButton className="icon-btn danger" onConfirm={() => remove(p)} message={`Delete “${p.title}”? This cannot be undone.`} aria-label="Delete"><TrashIcon size={16} /></ConfirmButton>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {user?.role === 'contributor' && <p style={{ marginTop: 12, color: 'var(--text-2)' }}>As a contributor you can create and edit drafts. An editor will review and publish them.</p>}
    </>
  );
}

/* ================= Editor ================= */
const EMPTY = {
  title: '', slug: '', mediaType: 'photo', categoryId: '', client: '', year: new Date().getFullYear(), summary: '', description: '', keywords: '',
  coverUrl: '', coverVideoUrl: '', coverRatio: '4/3', status: 'draft', featured: false, publishedAt: '', credits: [], blocks: [],
};

const BLOCK_TYPES = {
  heading: { label: 'Heading', make: () => ({ text: '' }) },
  text: { label: 'Text', make: () => ({ text: '' }) },
  image: { label: 'Full-width image', make: () => ({ media: null, ratio: '16/9' }) },
  video: { label: 'Full-width video', make: () => ({ media: null }) },
  two_images: { label: 'Two images', make: () => ({ items: [] }) },
  gallery: { label: 'Image gallery', make: () => ({ items: [] }) },
  video_gallery: { label: 'Video gallery', make: () => ({ items: [] }) },
  carousel: { label: 'Mixed media carousel', make: () => ({ heading: '', items: [] }) },
  image_text: { label: 'Image with text', make: () => ({ media: null, heading: '', text: '', align: 'right' }) },
};

const toLocalInput = (s) => {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T') + 'Z');
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d - off).toISOString().slice(0, 16);
};

function BlockEditor({ block, onChange }) {
  const set = (patch) => onChange({ ...block, ...patch });
  switch (block.type) {
    case 'heading': return <Text label="Heading text" value={block.text} onChange={(v) => set({ text: v })} />;
    case 'text': return <Area label="Paragraph" rows={5} value={block.text} onChange={(v) => set({ text: v })} />;
    case 'image': return <>
      <MediaField label="Image" accept="image" showMeta value={block.media} onChange={(m) => set({ media: m })} />
      <Select label="Aspect ratio" value={block.ratio || '16/9'} onChange={(v) => set({ ratio: v })} options={['16/9', '21/9', '3/2', '4/3', '1/1'].map((r) => ({ value: r, label: r }))} />
    </>;
    case 'video': return <MediaField label="Video (upload, MP4 URL, YouTube or Vimeo link)" accept="video" showMeta value={block.media} onChange={(m) => set({ media: m ? { ...m, type: 'video' } : null })} />;
    case 'two_images': return <MediaListField label="Two images (first two are used)" accept="image" value={block.items} onChange={(v) => set({ items: v })} />;
    case 'gallery': return <MediaListField label="Images" accept="image" value={block.items} onChange={(v) => set({ items: v })} />;
    case 'video_gallery': return <MediaListField label="Videos" accept="video" value={block.items} onChange={(v) => set({ items: v })} />;
    case 'carousel': return <>
      <Text label="Carousel heading (optional)" value={block.heading} onChange={(v) => set({ heading: v })} />
      <MediaListField label="Images and videos" accept="any" withRatio value={block.items} onChange={(v) => set({ items: v })} />
    </>;
    case 'image_text': return <>
      <MediaField label="Image or video" accept="any" showMeta value={block.media} onChange={(m) => set({ media: m })} />
      <Text label="Heading" value={block.heading} onChange={(v) => set({ heading: v })} />
      <Area label="Text" value={block.text} onChange={(v) => set({ text: v })} />
      <Select label="Image position" value={block.align} onChange={(v) => set({ align: v })} options={[{ value: 'right', label: 'Image left, text right' }, { value: 'left', label: 'Text left, image right' }]} />
    </>;
    default: return null;
  }
}

function BlocksField({ blocks, onChange }) {
  const dragProps = useDragSort(blocks, onChange);
  const [collapsed, setCollapsed] = useState({});
  const add = (type) => onChange([...blocks, { id: `b${Date.now().toString(36)}`, type, ...BLOCK_TYPES[type].make() }]);
  return (
    <div>
      <div className="sortable">
        {blocks.map((b, i) => {
          const dp = dragProps(i);
          return (
            <div key={b.id || i} className={`block-card ${dp.className}`} onDragOver={dp.onDragOver} onDrop={dp.onDrop} onDragLeave={dp.onDragLeave}>
              <header>
                <span className="drag-handle" draggable onDragStart={dp.onDragStart} onDragEnd={dp.onDragEnd} title="Drag to reorder"><DragIcon /></span>
                <strong>{i + 1}. {BLOCK_TYPES[b.type]?.label || b.type}</strong>
                <button type="button" className="icon-btn" onClick={() => setCollapsed((c) => ({ ...c, [b.id]: !c[b.id] }))} aria-label={collapsed[b.id] ? 'Expand' : 'Collapse'} style={{ transform: collapsed[b.id] ? 'rotate(-90deg)' : 'none' }}><ChevronDown size={16} /></button>
                <button type="button" className="icon-btn" disabled={i === 0} onClick={() => onChange(move(blocks, i, i - 1))} aria-label="Move block up"><UpIcon size={16} /></button>
                <button type="button" className="icon-btn" disabled={i === blocks.length - 1} onClick={() => onChange(move(blocks, i, i + 1))} aria-label="Move block down"><ChevronDown size={16} /></button>
                <button type="button" className="icon-btn danger" onClick={() => { if (window.confirm('Remove this block?')) onChange(blocks.filter((_, k) => k !== i)); }} aria-label="Remove block"><TrashIcon size={16} /></button>
              </header>
              {!collapsed[b.id] && <div className="body"><BlockEditor block={b} onChange={(nb) => onChange(blocks.map((x, k) => (k === i ? nb : x)))} /></div>}
            </div>
          );
        })}
      </div>
      {!blocks.length && <p style={{ color: 'var(--text-2)' }}>No content blocks yet. Add some below to build the project page.</p>}
      <div className="add-block">
        {Object.entries(BLOCK_TYPES).map(([k, v]) => <button type="button" key={k} className="btn btn-outline" onClick={() => add(k)}>+ {v.label}</button>)}
      </div>
    </div>
  );
}

export function ProjectEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const can = useCan();
  const [p, setP] = useState(isNew ? EMPTY : null);
  const [cats, setCats] = useState([]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => { api('/admin/r/categories').then(setCats); }, []);
  useEffect(() => {
    if (isNew) { setP(EMPTY); return; }
    setP(null); setMissing(false);
    api(`/admin/projects/${id}`).then((d) => setP({ ...EMPTY, ...d, categoryId: d.category?.id ?? '', publishedAt: toLocalInput(d.publishedAt) }))
      .catch((e) => { if (e.status === 404) setMissing(true); else toast(e.message, 'err'); });
  }, [id]); // eslint-disable-line
  useEffect(() => {
    if (!dirty) return;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  if (missing) return <><PageTop title="Project not found" /><p>This project no longer exists. <Link to="/admin/projects">Back to all projects</Link></p></>;
  if (!p) return <p>Loading…</p>;
  const set = (patch) => { setP((x) => ({ ...x, ...patch })); setDirty(true); };

  const save = async (statusOverride) => {
    if (!p.title.trim()) { toast('Please add a title', 'err'); return; }
    setSaving(true);
    const body = { ...p, status: statusOverride || p.status, publishedAt: p.publishedAt ? new Date(p.publishedAt).toISOString() : null };
    delete body.category;
    try {
      const saved = isNew ? await api('/admin/projects', { method: 'POST', body }) : await api(`/admin/projects/${id}`, { method: 'PUT', body });
      setDirty(false);
      toast(isNew ? 'Project created' : 'Changes saved');
      if (isNew) navigate(`/admin/projects/${saved.id}`, { replace: true });
      else setP({ ...EMPTY, ...saved, categoryId: saved.category?.id ?? '', publishedAt: toLocalInput(saved.publishedAt) });
    } catch (e) { toast(e.message, 'err'); }
    setSaving(false);
  };
  const remove = async () => {
    try { await api(`/admin/projects/${id}`, { method: 'DELETE' }); setDirty(false); toast('Project deleted'); navigate('/admin/projects'); }
    catch (e) { toast(e.message, 'err'); }
  };

  const published = p.status === 'published';
  return (
    <>
      <PageTop title={isNew ? 'New project' : p.title || 'Edit project'}>
        <Link to="/admin/projects" className="btn btn-outline">← All projects</Link>
        {!isNew && published && <a className="btn btn-outline" href={`/work/${p.slug}`} target="_blank" rel="noreferrer">View on site</a>}
      </PageTop>
      <div className="editor-layout">
        <div>
          <div className="card">
            <h2>Details</h2>
            <Text label="Title *" value={p.title} onChange={(v) => set({ title: v })} />
            <Text label="URL slug" help={`Leave empty to generate from the title. Page URL: /work/${p.slug || '…'}`} value={p.slug} onChange={(v) => set({ slug: v })} />
            <div className="grid-3">
              <Select label="Category" value={p.categoryId} onChange={(v) => set({ categoryId: v })} options={[{ value: '', label: '— None —' }, ...cats.map((c) => ({ value: c.id, label: c.name }))]} />
              <Select label="Media type" value={p.mediaType} onChange={(v) => set({ mediaType: v })} options={[{ value: 'photo', label: 'Photography' }, { value: 'video', label: 'Video' }, { value: 'project', label: 'Project (mixed)' }]} />
              <Text label="Year" type="number" value={p.year ?? ''} onChange={(v) => set({ year: v })} />
            </div>
            <Text label="Client" value={p.client} onChange={(v) => set({ client: v })} />
            <Area label="Short summary" help="Shown under the title and in search results." rows={2} value={p.summary} onChange={(v) => set({ summary: v })} />
            <Area label="Description" rows={6} value={p.description} onChange={(v) => set({ description: v })} />
            <Text label="Keywords" help="Comma separated — used by site search." value={p.keywords} onChange={(v) => set({ keywords: v })} />
          </div>
          <div className="card">
            <h2>Cover</h2>
            <p className="hint">The cover appears in grids, carousels and the hero wall. A cover video previews on hover and plays on the project page.</p>
            <div className="grid-2">
              <UrlMediaField label="Cover image *" accept="image" value={p.coverUrl} onChange={(v) => set({ coverUrl: v })} />
              <UrlMediaField label="Cover video (optional)" accept="video" value={p.coverVideoUrl} onChange={(v) => set({ coverVideoUrl: v })} />
            </div>
            <Select label="Cover shape in grids" value={p.coverRatio} onChange={(v) => set({ coverRatio: v })} options={['4/3', '3/4', '16/9', '1/1', '3/2', '4/5'].map((r) => ({ value: r, label: r }))} />
          </div>
          <div className="card">
            <h2>Page content</h2>
            <p className="hint">Build the project page from blocks. Drag or use the arrows to reorder.</p>
            <BlocksField blocks={p.blocks || []} onChange={(b) => set({ blocks: b })} />
          </div>
          <div className="card">
            <h2>Credits</h2>
            <PairList value={p.credits} onChange={(v) => set({ credits: v })} keys={['role', 'name']} placeholders={['Role (e.g. Director)', 'Name']} addLabel="Add credit" />
          </div>
        </div>
        <aside>
          <div className="card">
            <h2>Publishing</h2>
            <p style={{ marginBottom: 12 }}>Status: <span className={`status ${published ? 'published' : 'draft'}`}>{published ? 'published' : 'draft'}</span></p>
            {can('projects.publish') && <>
              <Text label="Publication date" type="datetime-local" help="Set a future date to schedule." value={p.publishedAt} onChange={(v) => set({ publishedAt: v })} />
              <div style={{ marginBottom: 16 }}><Check label="Featured project" checked={p.featured} onChange={(v) => set({ featured: v })} /></div>
            </>}
            <div style={{ display: 'grid', gap: 8 }}>
              <button className="btn btn-outline" disabled={saving} onClick={() => save()}>{saving ? 'Saving…' : published ? 'Save changes' : 'Save draft'}</button>
              {can('projects.publish') && (published
                ? <button className="btn btn-outline" disabled={saving} onClick={() => save('draft')}>Unpublish</button>
                : <button className="btn btn-primary" disabled={saving} onClick={() => save('published')}>Publish</button>)}
              {!isNew && can('projects.delete') && <ConfirmButton onConfirm={remove}>Delete project</ConfirmButton>}
            </div>
            {dirty && <p style={{ color: 'var(--text-2)', marginTop: 12, fontSize: 12 }}>You have unsaved changes.</p>}
          </div>
          {p.coverUrl && <div className="card"><img src={thumbUrl(p.coverUrl, 640)} alt="" style={{ borderRadius: 10, aspectRatio: p.coverRatio, objectFit: 'cover', width: '100%' }} /></div>}
        </aside>
      </div>
    </>
  );
}
