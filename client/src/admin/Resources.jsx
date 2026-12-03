import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { thumbUrl } from '../lib/media.js';
import { DragIcon, EditIcon, StarIcon, TrashIcon } from '../components/Icons.jsx';
import { Area, Check, ConfirmButton, Modal, PageTop, Select, SortableList, Text, UrlMediaField, useCan, useDragSort, useToast } from './ui.jsx';

/** Ordered project picker (used for collections and homepage featured projects). */
export function ProjectPicker({ label, value = [], onChange, help }) {
  const [all, setAll] = useState([]);
  const [q, setQ] = useState('');
  useEffect(() => { api('/admin/projects?limit=100&sort=latest').then((d) => setAll(d.items)); }, []);
  const byId = new Map(all.map((p) => [p.id, p]));
  const chosen = value.map((id) => byId.get(Number(id))).filter(Boolean);
  const options = all.filter((p) => !value.map(Number).includes(p.id) && (!q || p.title.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="f">
      {label && <span className="label">{label}</span>}
      {help && <span className="help" style={{ marginTop: -4 }}>{help}</span>}
      <SortableList
        items={chosen}
        onChange={(list) => onChange(list.map((p) => p.id))}
        render={(p) => (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {p.coverUrl && <img src={thumbUrl(p.coverUrl, 160)} alt="" style={{ width: 56, height: 40, objectFit: 'cover', borderRadius: 6 }} />}
            <div><strong>{p.title}</strong><div style={{ fontSize: 12, color: 'var(--text-3)' }}>{p.category?.name} · {p.status}</div></div>
          </div>
        )}
      />
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input type="search" placeholder="Find a project to add…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, border: '1px solid var(--border-strong)', borderRadius: 8, padding: '8px 10px' }} aria-label="Find a project" />
      </div>
      {q && (
        <div style={{ border: '1px solid var(--border)', borderRadius: 8, maxHeight: 220, overflowY: 'auto', background: 'var(--bg)' }}>
          {options.slice(0, 20).map((p) => (
            <button type="button" key={p.id} onClick={() => { onChange([...value, p.id]); setQ(''); }} style={{ display: 'flex', width: '100%', padding: '8px 10px', gap: 10, alignItems: 'center', borderBottom: '1px solid var(--border)', textAlign: 'left' }}>
              {p.coverUrl && <img src={thumbUrl(p.coverUrl, 120)} alt="" style={{ width: 40, height: 30, objectFit: 'cover', borderRadius: 4 }} />}
              {p.title} <span style={{ color: 'var(--text-3)', fontSize: 12 }}>{p.category?.name}</span>
            </button>
          ))}
          {!options.length && <p style={{ padding: 10, color: 'var(--text-2)' }}>No matches</p>}
        </div>
      )}
    </div>
  );
}

const CONFIG = {
  categories: {
    title: 'Categories', singular: 'category',
    empty: { name: '', slug: '', description: '', coverUrl: '', mediaType: 'mixed' },
    primary: (r) => r.name, secondary: (r) => `${r.projectCount ?? 0} published projects · /work?category=${r.slug}`, image: (r) => r.coverUrl,
    form: (v, set) => <>
      <Text label="Name *" value={v.name} onChange={(x) => set({ name: x })} />
      <Text label="URL slug" help="Leave empty to generate from the name." value={v.slug} onChange={(x) => set({ slug: x })} />
      <Area label="Description" value={v.description} onChange={(x) => set({ description: x })} />
      <Select label="Main media type" value={v.mediaType} onChange={(x) => set({ mediaType: x })} options={[{ value: 'mixed', label: 'Mixed' }, { value: 'photo', label: 'Photography' }, { value: 'video', label: 'Video' }]} />
      <UrlMediaField label="Cover image" value={v.coverUrl} onChange={(x) => set({ coverUrl: x })} />
    </>,
  },
  collections: {
    title: 'Collections', singular: 'collection',
    empty: { title: '', slug: '', description: '', coverUrl: '', featured: true, projectIds: [] },
    primary: (r) => r.title, secondary: (r) => `${r.projectIds?.length || 0} projects${r.featured ? ' · shown on homepage' : ''}`, image: (r) => r.coverUrl,
    featuredToggle: true,
    form: (v, set) => <>
      <Text label="Title *" value={v.title} onChange={(x) => set({ title: x })} />
      <Text label="URL slug" value={v.slug} onChange={(x) => set({ slug: x })} />
      <Area label="Short description" rows={2} value={v.description} onChange={(x) => set({ description: x })} />
      <UrlMediaField label="Cover image (optional)" help="If empty, the first project covers are used." value={v.coverUrl} onChange={(x) => set({ coverUrl: x })} />
      <div style={{ marginBottom: 16 }}><Check label="Feature on homepage" checked={v.featured} onChange={(x) => set({ featured: x })} /></div>
      <ProjectPicker label="Projects in this collection" help="Drag to reorder." value={v.projectIds} onChange={(x) => set({ projectIds: x })} />
    </>,
  },
  services: {
    title: 'Services', singular: 'service',
    empty: { title: '', description: '', imageUrl: '', videoUrl: '', link: '' },
    primary: (r) => r.title, secondary: (r) => r.description, image: (r) => r.imageUrl,
    form: (v, set) => <>
      <Text label="Title *" value={v.title} onChange={(x) => set({ title: x })} />
      <Area label="Short description" value={v.description} onChange={(x) => set({ description: x })} />
      <UrlMediaField label="Image" value={v.imageUrl} onChange={(x) => set({ imageUrl: x })} />
      <UrlMediaField label="Video (optional — previews on hover)" accept="video" value={v.videoUrl} onChange={(x) => set({ videoUrl: x })} />
      <Text label="Link" help="e.g. /work?type=video or a full URL" value={v.link} onChange={(x) => set({ link: x })} />
    </>,
  },
  testimonials: {
    title: 'Testimonials', singular: 'testimonial',
    empty: { quote: '', author: '', role: '', company: '', imageUrl: '' },
    primary: (r) => r.author, secondary: (r) => `“${r.quote.slice(0, 100)}${r.quote.length > 100 ? '…' : ''}”`, image: (r) => r.imageUrl,
    note: 'Only add real testimonials from real clients. The section is hidden when this list is empty.',
    form: (v, set) => <>
      <Area label="Quote *" rows={4} value={v.quote} onChange={(x) => set({ quote: x })} />
      <div className="grid-3">
        <Text label="Author *" value={v.author} onChange={(x) => set({ author: x })} />
        <Text label="Role" value={v.role} onChange={(x) => set({ role: x })} />
        <Text label="Company" value={v.company} onChange={(x) => set({ company: x })} />
      </div>
      <UrlMediaField label="Photo (optional)" value={v.imageUrl} onChange={(x) => set({ imageUrl: x })} />
    </>,
  },
  clients: {
    title: 'Clients & partners', singular: 'client',
    empty: { name: '', logoUrl: '', url: '' },
    primary: (r) => r.name, secondary: (r) => r.url, image: (r) => r.logoUrl,
    note: 'Without a logo, the client name is shown as a wordmark.',
    form: (v, set) => <>
      <Text label="Name *" value={v.name} onChange={(x) => set({ name: x })} />
      <UrlMediaField label="Logo (SVG or transparent PNG recommended)" value={v.logoUrl} onChange={(x) => set({ logoUrl: x })} />
      <Text label="Website (optional)" value={v.url} onChange={(x) => set({ url: x })} />
    </>,
  },
};

export default function ResourceManager({ resource }) {
  const cfg = CONFIG[resource];
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const toast = useToast();
  const can = useCan();
  const editable = can('content.manage');

  useEffect(() => { setRows(null); api(`/admin/r/${resource}`).then(setRows).catch((e) => toast(e.message, 'err')); }, [resource]); // eslint-disable-line

  const save = async () => {
    const body = { ...editing }; delete body.projects;
    try {
      const list = editing.id
        ? await api(`/admin/r/${resource}/${editing.id}`, { method: 'PUT', body })
        : await api(`/admin/r/${resource}`, { method: 'POST', body });
      setRows(list); setEditing(null); toast('Saved');
    } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async (r) => {
    try { setRows(await api(`/admin/r/${resource}/${r.id}`, { method: 'DELETE' })); toast('Deleted'); } catch (e) { toast(e.message, 'err'); }
  };
  const reorder = async (list) => {
    setRows(list);
    try { setRows(await api(`/admin/order/${resource}`, { method: 'PUT', body: { ids: list.map((r) => r.id) } })); } catch (e) { toast(e.message, 'err'); }
  };
  const toggleFeatured = async (r) => {
    try { setRows(await api(`/admin/r/${resource}/${r.id}`, { method: 'PUT', body: { featured: !r.featured } })); } catch (e) { toast(e.message, 'err'); }
  };
  const dragProps = useDragSort(rows || [], reorder);

  return (
    <>
      <PageTop title={cfg.title}>
        {editable && <button className="btn btn-dark" onClick={() => setEditing({ ...cfg.empty })}>+ New {cfg.singular}</button>}
      </PageTop>
      {cfg.note && <p style={{ color: 'var(--text-2)', marginBottom: 12 }}>{cfg.note}</p>}
      {editable && rows?.length > 1 && <p style={{ color: 'var(--text-2)', marginBottom: 12 }}>Drag rows to change the order shown on the website.</p>}
      <div className="table-wrap">
        <table className="table">
          <tbody>
            {!rows && <tr><td>Loading…</td></tr>}
            {rows?.length === 0 && <tr><td>Nothing here yet.</td></tr>}
            {rows?.map((r, i) => {
              const dp = editable ? dragProps(i) : {};
              const img = cfg.image(r);
              return (
                <tr key={r.id} {...dp}>
                  {editable && <td style={{ width: 30 }}><span className="drag-handle"><DragIcon /></span></td>}
                  <td style={{ width: 80 }}>{img ? <img className="thumb" src={thumbUrl(img, 200)} alt="" style={resource === 'clients' ? { objectFit: 'contain' } : undefined} /> : <div className="thumb" />}</td>
                  <td className="title"><strong>{cfg.primary(r)}</strong><div className="muted">{cfg.secondary(r)}</div></td>
                  <td>
                    <div className="row-actions">
                      {cfg.featuredToggle && editable && <button className={`star-btn ${r.featured ? 'on' : ''}`} onClick={() => toggleFeatured(r)} aria-label="Toggle homepage feature" aria-pressed={r.featured}><StarIcon filled={r.featured} /></button>}
                      {resource === 'collections' && <a className="btn btn-outline" href={`/collections/${r.slug}`} target="_blank" rel="noreferrer">View</a>}
                      {editable && <button className="icon-btn" onClick={() => setEditing({ ...r })} aria-label="Edit"><EditIcon size={16} /></button>}
                      {editable && <ConfirmButton className="icon-btn danger" onConfirm={() => remove(r)} aria-label="Delete"><TrashIcon size={16} /></ConfirmButton>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editing && (
        <Modal title={`${editing.id ? 'Edit' : 'New'} ${cfg.singular}`} onClose={() => setEditing(null)} size={resource === 'collections' ? '' : 'sm'}
          footer={<><button className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-dark" onClick={save}>Save</button></>}>
          {cfg.form(editing, (patch) => setEditing((e) => ({ ...e, ...patch })))}
        </Modal>
      )}
    </>
  );
}
