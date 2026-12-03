import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { thumbUrl } from '../lib/media.js';
import { clearApiCache } from '../lib/hooks.js';
import { exportBackup, importBackup, resetContent } from '../lib/local/store.js';
import { ConfirmButton, Modal, PageTop, Select, Text, useAuth, useToast } from './ui.jsx';

export function Dashboard() {
  const [s, setS] = useState(null);
  const { user } = useAuth();
  useEffect(() => { api('/admin/stats').then(setS); }, []);
  return (
    <>
      <PageTop title={`Welcome back, ${user.name.split(' ')[0]}`}>
        <Link to="/admin/projects/new" className="btn btn-dark">+ New project</Link>
        <Link to="/admin/media" className="btn btn-outline">Upload media</Link>
      </PageTop>
      {s && (
        <>
          <div className="stat-grid">
            <div className="card"><strong>{s.published}</strong><span>Published projects</span></div>
            <div className="card"><strong>{s.drafts}</strong><span>Drafts</span></div>
            <div className="card"><strong>{s.media}</strong><span>Media files</span></div>
            <div className="card"><strong>{s.collections}</strong><span>Collections</span></div>
            <Link to="/admin/messages" className="card"><strong>{s.unreadMessages}</strong><span>Unread messages</span></Link>
          </div>
          <div className="card">
            <h2>Recently updated</h2>
            <table className="table" style={{ border: 0 }}>
              <tbody>
                {s.recent.map((p) => (
                  <tr key={p.id}>
                    <td style={{ width: 80 }}>{p.coverUrl && <img className="thumb" src={thumbUrl(p.coverUrl, 200)} alt="" />}</td>
                    <td className="title"><Link to={`/admin/projects/${p.id}`}>{p.title}</Link><div className="muted">{p.category?.name}</div></td>
                    <td><span className={`status ${p.status}`}>{p.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="card">
        <h2>Quick guide</h2>
        <ul style={{ listStyle: 'disc', paddingLeft: 20, color: 'var(--text-2)', display: 'grid', gap: 6 }}>
          <li><strong>Projects</strong> — create a project, add a cover and content blocks (images, videos, galleries, carousels), then publish.</li>
          <li><strong>Homepage</strong> — edit the hero text, pick images for the moving hero wall, and choose featured projects.</li>
          <li><strong>Collections</strong> — group projects into themed sets shown in the homepage carousel.</li>
          <li><strong>Media</strong> — drag and drop images and videos. Images are optimised to WebP automatically; video posters are generated for you.</li>
        </ul>
      </div>
    </>
  );
}

const ROLE_OPTS = [
  { value: 'super_admin', label: 'Super Admin — everything, incl. other super admins' },
  { value: 'admin', label: 'Administrator — all content, settings and users' },
  { value: 'editor', label: 'Editor — all content, publishing, homepage' },
  { value: 'contributor', label: 'Contributor — create and edit own drafts' },
];

export function Users() {
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const toast = useToast();
  const { user } = useAuth();
  const load = () => api('/admin/users').then(setRows).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, []); // eslint-disable-line
  const save = async () => {
    try {
      if (editing.id) await api(`/admin/users/${editing.id}`, { method: 'PUT', body: editing });
      else await api('/admin/users', { method: 'POST', body: editing });
      toast('User saved'); setEditing(null); load();
    } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async (u) => { try { await api(`/admin/users/${u.id}`, { method: 'DELETE' }); toast('User deleted'); load(); } catch (e) { toast(e.message, 'err'); } };
  const roles = user.role === 'super_admin' ? ROLE_OPTS : ROLE_OPTS.slice(1);
  return (
    <>
      <PageTop title="Users & roles"><button className="btn btn-dark" onClick={() => setEditing({ name: '', email: '', password: '', role: 'editor' })}>+ Invite user</button></PageTop>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th /></tr></thead>
          <tbody>
            {rows?.map((u) => (
              <tr key={u.id}>
                <td className="title"><strong>{u.name}</strong>{u.id === user.id && <span className="muted"> (you)</span>}</td>
                <td>{u.email}</td>
                <td><span className="tag">{u.role.replace('_', ' ')}</span></td>
                <td><div className="row-actions">
                  <button className="btn btn-outline" onClick={() => setEditing({ ...u, password: '' })}>Edit</button>
                  {u.id !== user.id && <ConfirmButton onConfirm={() => remove(u)} message={`Delete ${u.name}?`}>Delete</ConfirmButton>}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <Modal title={editing.id ? 'Edit user' : 'New user'} size="sm" onClose={() => setEditing(null)} footer={<><button className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-dark" onClick={save}>Save</button></>}>
          <Text label="Name" value={editing.name} onChange={(v) => setEditing({ ...editing, name: v })} />
          <Text label="Email" type="email" value={editing.email} onChange={(v) => setEditing({ ...editing, email: v })} />
          <Text label={editing.id ? 'New password (leave empty to keep)' : 'Password (min 8 characters)'} type="password" autoComplete="new-password" value={editing.password} onChange={(v) => setEditing({ ...editing, password: v })} />
          <Select label="Role" value={editing.role} onChange={(v) => setEditing({ ...editing, role: v })} options={roles} disabled={editing.id === user.id} />
        </Modal>
      )}
    </>
  );
}

export function Messages() {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const toast = useToast();
  const load = () => api('/admin/messages').then(setRows).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, []); // eslint-disable-line
  const view = async (m) => {
    setOpen(m);
    if (!m.isRead) { await api(`/admin/messages/${m.id}`, { method: 'PUT', body: { isRead: true } }); load(); }
  };
  const remove = async (m) => { await api(`/admin/messages/${m.id}`, { method: 'DELETE' }); setOpen(null); toast('Message deleted'); load(); };
  return (
    <>
      <PageTop title="Messages" />
      <p style={{ color: 'var(--text-2)', marginBottom: 12 }}>Enquiries sent through the website contact form.</p>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>From</th><th>Subject</th><th>Received</th></tr></thead>
          <tbody>
            {rows?.length === 0 && <tr><td colSpan={3}>No messages yet.</td></tr>}
            {rows?.map((m) => (
              <tr key={m.id} className={`msg-item ${m.isRead ? '' : 'unread'}`} onClick={() => view(m)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && view(m)}>
                <td>{m.name}<div className="muted">{m.email}</div></td>
                <td>{m.subject || m.body.slice(0, 60)}</td>
                <td className="muted">{new Date(m.createdAt.replace(' ', 'T') + 'Z').toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <Modal title={open.subject || 'Message'} size="sm" onClose={() => setOpen(null)} footer={<><ConfirmButton onConfirm={() => remove(open)}>Delete</ConfirmButton><a className="btn btn-dark" href={`mailto:${open.email}?subject=${encodeURIComponent('Re: ' + (open.subject || 'Your enquiry'))}`}>Reply by email</a></>}>
          <p><strong>{open.name}</strong> &lt;{open.email}&gt;{open.company && ` · ${open.company}`}</p>
          <p className="muted" style={{ color: 'var(--text-3)', fontSize: 12, margin: '4px 0 12px' }}>{new Date(open.createdAt.replace(' ', 'T') + 'Z').toLocaleString()}</p>
          <div className="msg-body">{open.body}</div>
        </Modal>
      )}
    </>
  );
}

/** Content lives in this browser: download it, restore it, or publish it as /content.json. */
export function Backup() {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const download = async () => {
    setBusy('download');
    try {
      const data = await exportBackup();
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'content.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast('Backup downloaded');
    } catch (e) { toast(e.message, 'err'); }
    setBusy('');
  };
  const restore = async (file) => {
    if (!file) return;
    setBusy('restore');
    try { await importBackup(JSON.parse(await file.text())); clearApiCache(); toast('Content restored'); }
    catch (e) { toast(e.message === 'Unexpected end of JSON input' ? 'This file is not a site backup.' : e.message, 'err'); }
    setBusy('');
  };
  const reset = async () => {
    setBusy('reset');
    try { await resetContent(); clearApiCache(); toast('Local changes discarded'); } catch (e) { toast(e.message, 'err'); }
    setBusy('');
  };
  return (
    <>
      <PageTop title="Backup &amp; publish" />
      <div className="card" style={{ maxWidth: 720 }}>
        <h2>Where your content is stored</h2>
        <p style={{ marginBottom: 12 }}>This site runs without a server for now. Everything you change in the admin is saved <strong>in this browser only</strong>. Visitors, and your other devices, keep seeing the published content until you publish.</p>
        <ol style={{ paddingLeft: 20, display: 'grid', gap: 6, marginBottom: 16 }}>
          <li>Click <strong>Download backup</strong>. You get a file called <code>content.json</code>.</li>
          <li>Put it in the <code>client/public</code> folder of the website, then rebuild and upload the site.</li>
          <li>Every visitor now sees that content. Users and messages are never included.</li>
        </ol>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-dark" onClick={download} disabled={!!busy}>{busy === 'download' ? 'Preparing…' : 'Download backup'}</button>
          <label className="btn btn-outline" style={{ cursor: busy ? 'default' : 'pointer' }}>
            {busy === 'restore' ? 'Restoring…' : 'Restore from file…'}
            <input type="file" accept="application/json,.json" hidden disabled={!!busy} onChange={(e) => { restore(e.target.files[0]); e.target.value = ''; }} />
          </label>
        </div>
      </div>
      <div className="card" style={{ maxWidth: 720 }}>
        <h2>Start over</h2>
        <p style={{ marginBottom: 12 }}>Discard every change made in this browser and go back to the published content (or the demo content if nothing is published). Download a backup first if you want to keep your work.</p>
        <ConfirmButton onConfirm={reset} disabled={!!busy} message="Discard all content changes made in this browser?">{busy === 'reset' ? 'Resetting…' : 'Discard local changes'}</ConfirmButton>
      </div>
    </>
  );
}

export function Account() {
  const { user } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ current: '', next: '' });
  const save = async (e) => {
    e.preventDefault();
    try { await api('/admin/me/password', { method: 'PUT', body: f }); toast('Password changed'); setF({ current: '', next: '' }); }
    catch (err) { toast(err.message, 'err'); }
  };
  return (
    <>
      <PageTop title="My account" />
      <div className="card" style={{ maxWidth: 520 }}>
        <p style={{ marginBottom: 16 }}>{user.name} · {user.email} · <span className="tag">{user.role.replace('_', ' ')}</span></p>
        <form onSubmit={save}>
          <Text label="Current password" type="password" autoComplete="current-password" value={f.current} onChange={(v) => setF({ ...f, current: v })} />
          <Text label="New password (min 8 characters)" type="password" autoComplete="new-password" value={f.next} onChange={(v) => setF({ ...f, next: v })} />
          <button className="btn btn-dark">Change password</button>
        </form>
      </div>
    </>
  );
}
