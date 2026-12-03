import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db, uniqueSlug, getSetting, setSetting } from '../db.js';
import { requireAuth, requirePerm, can, signToken, permissionsFor, ROLES } from '../auth.js';
import { upload, processUpload, removeStoredFile } from '../media.js';
import {
  getProject, queryProjects, listCategories, listCollections, listSimple, camelize, getSite, getHome, serializeCollection,
} from '../serialize.js';

const r = Router();

/* ---------------- Auth ---------------- */
r.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').toLowerCase().trim());
  if (!user || !bcrypt.compareSync(String(password || ''), user.password_hash)) {
    return res.status(401).json({ error: 'Incorrect email or password' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, permissions: permissionsFor(u.role) };
}

r.use('/admin', requireAuth);
r.get('/admin/me', (req, res) => res.json(publicUser(req.user)));

r.put('/admin/me/password', (req, res) => {
  const { current, next } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(String(current || ''), user.password_hash)) return res.status(400).json({ error: 'Current password is incorrect' });
  if (!next || next.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(next, 10), req.user.id);
  res.json({ ok: true });
});

r.get('/admin/stats', (req, res) => {
  const n = (sql) => db.prepare(sql).get().n;
  res.json({
    projects: n('SELECT COUNT(*) n FROM projects'),
    published: n(`SELECT COUNT(*) n FROM projects WHERE status = 'published'`),
    drafts: n(`SELECT COUNT(*) n FROM projects WHERE status = 'draft'`),
    media: n('SELECT COUNT(*) n FROM media'),
    collections: n('SELECT COUNT(*) n FROM collections'),
    unreadMessages: n('SELECT COUNT(*) n FROM messages WHERE is_read = 0'),
    recent: queryProjects({ publishedOnly: false, sort: 'latest', limit: 6 }).items,
  });
});

/* ---------------- Projects ---------------- */
const PROJECT_FIELDS = {
  title: 'title', mediaType: 'media_type', categoryId: 'category_id', client: 'client', year: 'year', summary: 'summary',
  description: 'description', keywords: 'keywords', coverUrl: 'cover_url', coverVideoUrl: 'cover_video_url', coverRatio: 'cover_ratio',
  featured: 'featured', publishedAt: 'published_at', credits: 'credits', blocks: 'blocks', status: 'status',
};

function projectValues(body) {
  const out = {};
  for (const [k, col] of Object.entries(PROJECT_FIELDS)) {
    if (!(k in body)) continue;
    let v = body[k];
    if (k === 'credits' || k === 'blocks') v = JSON.stringify(Array.isArray(v) ? v : []);
    else if (k === 'featured') v = v ? 1 : 0;
    else if (k === 'year' || k === 'categoryId') v = v === '' || v == null ? null : Number(v);
    else if (k === 'publishedAt') v = v ? new Date(v).toISOString().replace('T', ' ').slice(0, 19) : null;
    else if (k === 'status') v = v === 'published' ? 'published' : 'draft';
    else if (k === 'mediaType') v = ['photo', 'video', 'project'].includes(v) ? v : 'project';
    else v = v == null ? '' : String(v);
    out[col] = v;
  }
  return out;
}

r.get('/admin/projects', (req, res) => {
  const { q, category, type, sort = 'manual', page, limit = 100, status } = req.query;
  const result = queryProjects({ q, category, type, sort, page, limit, publishedOnly: false });
  if (status) result.items = result.items.filter((p) => p.status === status);
  res.json(result);
});

r.get('/admin/projects/:id', (req, res) => {
  const p = getProject(req.params.id, { publishedOnly: false });
  if (!p) return res.status(404).json({ error: 'Not found' });
  res.json(p);
});

r.post('/admin/projects', (req, res) => {
  const body = req.body || {};
  if (!body.title?.trim()) return res.status(400).json({ error: 'Title is required' });
  const vals = projectValues(body);
  if (vals.status === 'published' && !can(req.user, 'projects.publish')) vals.status = 'draft';
  if (vals.status === 'published' && !vals.published_at) vals.published_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
  if (!can(req.user, 'projects.publish')) vals.featured = 0;
  vals.slug = uniqueSlug('projects', body.slug || body.title);
  vals.author_id = req.user.id;
  vals.sort_order = (db.prepare('SELECT MIN(sort_order) m FROM projects').get().m ?? 0) - 1;
  const cols = Object.keys(vals);
  const info = db.prepare(`INSERT INTO projects (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...Object.values(vals));
  res.status(201).json(getProject(info.lastInsertRowid, { publishedOnly: false }));
});

r.put('/admin/projects/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  if (!can(req.user, 'projects.editAny') && existing.author_id !== req.user.id) return res.status(403).json({ error: 'Contributors can only edit their own projects' });
  if (!can(req.user, 'projects.editAny') && existing.status === 'published') return res.status(403).json({ error: 'Published projects can only be changed by an editor' });
  const body = req.body || {};
  const vals = projectValues(body);
  if (!can(req.user, 'projects.publish')) { delete vals.status; delete vals.featured; }
  if (vals.status === 'published' && !existing.published_at && !vals.published_at) vals.published_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
  if (body.slug !== undefined || body.title !== undefined) vals.slug = uniqueSlug('projects', body.slug || body.title || existing.title, id);
  vals.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const cols = Object.keys(vals);
  db.prepare(`UPDATE projects SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(vals), id);
  res.json(getProject(id, { publishedOnly: false }));
});

r.delete('/admin/projects/:id', requirePerm('projects.delete'), (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  // Remove from collections and home featured lists.
  for (const c of db.prepare('SELECT id, project_ids FROM collections').all()) {
    const ids = JSON.parse(c.project_ids || '[]').filter((x) => Number(x) !== id);
    db.prepare('UPDATE collections SET project_ids = ? WHERE id = ?').run(JSON.stringify(ids), c.id);
  }
  const home = getSetting('home', {});
  if (home.featuredProjectIds) { home.featuredProjectIds = home.featuredProjectIds.filter((x) => Number(x) !== id); setSetting('home', home); }
  res.json({ ok: true });
});

r.put('/admin/projects-order', requirePerm('projects.editAny'), (req, res) => {
  const ids = (req.body?.ids || []).map(Number);
  const stmt = db.prepare('UPDATE projects SET sort_order = ? WHERE id = ?');
  ids.forEach((id, i) => stmt.run(i, id));
  res.json({ ok: true });
});

/* ---------------- Media ---------------- */
const mediaOut = (m) => camelize(m);

r.get('/admin/media', (req, res) => {
  const { type, q } = req.query;
  const where = []; const params = [];
  if (type) { where.push('type = ?'); params.push(type); }
  if (q) { where.push('(original_name LIKE ? OR alt LIKE ? OR caption LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const rows = db.prepare(`SELECT * FROM media ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 1000`).all(...params);
  res.json(rows.map(mediaOut));
});

r.post('/admin/media', upload.array('files', 50), async (req, res) => {
  const created = []; const errors = [];
  for (const f of req.files || []) {
    try {
      const m = await processUpload(f);
      const info = db.prepare(`INSERT INTO media (type, url, thumb_url, original_name, mime, size, width, height, alt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(m.type, m.url, m.thumb_url, f.originalname, m.mime, m.size, m.width, m.height, '');
      created.push(mediaOut(db.prepare('SELECT * FROM media WHERE id = ?').get(info.lastInsertRowid)));
    } catch (e) { errors.push(e.message); }
  }
  res.status(created.length ? 201 : 400).json({ created, errors });
});

r.put('/admin/media/:id', (req, res) => {
  const { alt = '', caption = '' } = req.body || {};
  db.prepare('UPDATE media SET alt = ?, caption = ? WHERE id = ?').run(String(alt), String(caption), Number(req.params.id));
  res.json(mediaOut(db.prepare('SELECT * FROM media WHERE id = ?').get(Number(req.params.id))));
});

/** Replace a media file in place (keeps the id; references using the old URL are updated). */
r.post('/admin/media/:id/replace', upload.single('file'), async (req, res) => {
  const old = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(req.params.id));
  if (!old || !req.file) return res.status(400).json({ error: 'Missing media or file' });
  try {
    const m = await processUpload(req.file);
    db.prepare('UPDATE media SET type=?, url=?, thumb_url=?, mime=?, size=?, width=?, height=?, original_name=? WHERE id=?')
      .run(m.type, m.url, m.thumb_url, m.mime, m.size, m.width, m.height, req.file.originalname, old.id);
    replaceUrlEverywhere(old.url, m.url);
    if (old.thumb_url && old.thumb_url !== old.url) replaceUrlEverywhere(old.thumb_url, m.thumb_url || m.url);
    removeStoredFile(old.url); if (old.thumb_url !== old.url) removeStoredFile(old.thumb_url);
    res.json(mediaOut(db.prepare('SELECT * FROM media WHERE id = ?').get(old.id)));
  } catch (e) { res.status(400).json({ error: e.message }); }
});

/** Attach a poster image (generated in the browser from a video frame, or uploaded). */
r.post('/admin/media/:id/poster', upload.single('file'), async (req, res) => {
  const vid = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(req.params.id));
  if (!vid || !req.file) return res.status(400).json({ error: 'Missing media or file' });
  try {
    const m = await processUpload(req.file);
    if (vid.poster_url) removeStoredFile(vid.poster_url);
    db.prepare('UPDATE media SET poster_url = ?, thumb_url = ?, width = COALESCE(width, ?), height = COALESCE(height, ?) WHERE id = ?')
      .run(m.url, m.thumb_url || m.url, m.width, m.height, vid.id);
    res.json(mediaOut(db.prepare('SELECT * FROM media WHERE id = ?').get(vid.id)));
  } catch (e) { res.status(400).json({ error: e.message }); }
});

r.delete('/admin/media/:id', requirePerm('media.delete'), (req, res) => {
  const m = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(req.params.id));
  if (!m) return res.json({ ok: true });
  db.prepare('DELETE FROM media WHERE id = ?').run(m.id);
  for (const u of new Set([m.url, m.thumb_url, m.poster_url])) removeStoredFile(u);
  res.json({ ok: true });
});

function replaceUrlEverywhere(oldUrl, newUrl) {
  if (!oldUrl || !newUrl) return;
  const targets = [
    ['projects', ['cover_url', 'cover_video_url', 'blocks']], ['categories', ['cover_url']], ['collections', ['cover_url']],
    ['services', ['image_url', 'video_url']], ['testimonials', ['image_url']], ['clients', ['logo_url']],
  ];
  for (const [t, cols] of targets) for (const c of cols) db.prepare(`UPDATE ${t} SET ${c} = REPLACE(${c}, ?, ?)`).run(oldUrl, newUrl);
  db.prepare('UPDATE settings SET value = REPLACE(value, ?, ?)').run(JSON.stringify(oldUrl).slice(1, -1), JSON.stringify(newUrl).slice(1, -1));
}

/* ---------------- Generic content resources ---------------- */
const RESOURCES = {
  categories: { fields: { name: 'name', slug: 'slug', description: 'description', coverUrl: 'cover_url', mediaType: 'media_type' }, slugFrom: 'name', list: () => listCategories() },
  collections: { fields: { title: 'title', slug: 'slug', description: 'description', coverUrl: 'cover_url', featured: 'featured', projectIds: 'project_ids' }, slugFrom: 'title', list: () => db.prepare('SELECT * FROM collections ORDER BY sort_order, id').all().map((c) => serializeCollection(c, { withProjects: false })) },
  services: { fields: { title: 'title', description: 'description', imageUrl: 'image_url', videoUrl: 'video_url', link: 'link' }, list: () => listSimple('services') },
  testimonials: { fields: { quote: 'quote', author: 'author', role: 'role', company: 'company', imageUrl: 'image_url' }, list: () => listSimple('testimonials') },
  clients: { fields: { name: 'name', logoUrl: 'logo_url', url: 'url' }, list: () => listSimple('clients') },
};

function resourceValues(def, body) {
  const out = {};
  for (const [k, col] of Object.entries(def.fields)) {
    if (!(k in body)) continue;
    let v = body[k];
    if (k === 'featured') v = v ? 1 : 0;
    else if (k === 'projectIds') v = JSON.stringify((Array.isArray(v) ? v : []).map(Number));
    else v = v == null ? '' : String(v);
    out[col] = v;
  }
  return out;
}

r.get('/admin/r/:resource', (req, res) => {
  const def = RESOURCES[req.params.resource];
  if (!def) return res.status(404).json({ error: 'Unknown resource' });
  res.json(def.list());
});

r.post('/admin/r/:resource', requirePerm('content.manage'), (req, res) => {
  const t = req.params.resource; const def = RESOURCES[t];
  if (!def) return res.status(404).json({ error: 'Unknown resource' });
  const vals = resourceValues(def, req.body || {});
  if (def.slugFrom) {
    if (!String(req.body?.[def.slugFrom] || '').trim()) return res.status(400).json({ error: `${def.slugFrom} is required` });
    vals.slug = uniqueSlug(t, req.body.slug || req.body[def.slugFrom]);
  }
  vals.sort_order = (db.prepare(`SELECT MAX(sort_order) m FROM ${t}`).get().m ?? 0) + 1;
  const cols = Object.keys(vals);
  try {
    db.prepare(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...Object.values(vals));
  } catch (e) { return res.status(400).json({ error: e.message }); }
  res.status(201).json(def.list());
});

r.put('/admin/r/:resource/:id', requirePerm('content.manage'), (req, res) => {
  const t = req.params.resource; const def = RESOURCES[t]; const id = Number(req.params.id);
  if (!def) return res.status(404).json({ error: 'Unknown resource' });
  const vals = resourceValues(def, req.body || {});
  if (def.slugFrom && (req.body.slug !== undefined)) vals.slug = uniqueSlug(t, req.body.slug || req.body[def.slugFrom], id);
  const cols = Object.keys(vals);
  if (cols.length) {
    try { db.prepare(`UPDATE ${t} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(vals), id); }
    catch (e) { return res.status(400).json({ error: e.message }); }
  }
  res.json(def.list());
});

r.delete('/admin/r/:resource/:id', requirePerm('content.manage'), (req, res) => {
  const t = req.params.resource;
  if (!RESOURCES[t]) return res.status(404).json({ error: 'Unknown resource' });
  db.prepare(`DELETE FROM ${t} WHERE id = ?`).run(Number(req.params.id));
  res.json(RESOURCES[t].list());
});

r.put('/admin/order/:resource', requirePerm('content.manage'), (req, res) => {
  const t = req.params.resource;
  if (!RESOURCES[t]) return res.status(404).json({ error: 'Unknown resource' });
  const stmt = db.prepare(`UPDATE ${t} SET sort_order = ? WHERE id = ?`);
  (req.body?.ids || []).forEach((id, i) => stmt.run(i, Number(id)));
  res.json(RESOURCES[t].list());
});

/* ---------------- Settings ---------------- */
r.get('/admin/settings/home', (req, res) => res.json(getHome()));
r.put('/admin/settings/home', requirePerm('content.manage'), (req, res) => { setSetting('home', req.body || {}); res.json(getHome()); });
r.get('/admin/settings/site', (req, res) => res.json(getSite()));
r.put('/admin/settings/site', requirePerm('settings.manage'), (req, res) => { setSetting('site', req.body || {}); res.json(getSite()); });

/* ---------------- Users ---------------- */
r.get('/admin/users', requirePerm('users.manage'), (req, res) => {
  res.json(db.prepare('SELECT id, name, email, role, created_at FROM users ORDER BY id').all().map(camelize));
});

function canAssign(actor, role) {
  if (!ROLES.includes(role)) return false;
  if (role === 'super_admin') return actor.role === 'super_admin';
  return true;
}

r.post('/admin/users', requirePerm('users.manage'), (req, res) => {
  const { name, email, password, role = 'editor' } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (!canAssign(req.user, role)) return res.status(403).json({ error: 'You cannot assign this role' });
  try {
    db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)').run(name, email.toLowerCase().trim(), bcrypt.hashSync(password, 10), role);
  } catch { return res.status(400).json({ error: 'A user with this email already exists' }); }
  res.status(201).json({ ok: true });
});

r.put('/admin/users/:id', requirePerm('users.manage'), (req, res) => {
  const id = Number(req.params.id);
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!target) return res.status(404).json({ error: 'Not found' });
  if (target.role === 'super_admin' && req.user.role !== 'super_admin') return res.status(403).json({ error: 'Only a Super Admin can edit a Super Admin' });
  const { name, email, password, role } = req.body || {};
  if (role && role !== target.role) {
    if (!canAssign(req.user, role)) return res.status(403).json({ error: 'You cannot assign this role' });
    if (target.role === 'super_admin' && db.prepare(`SELECT COUNT(*) n FROM users WHERE role='super_admin'`).get().n <= 1) return res.status(400).json({ error: 'There must be at least one Super Admin' });
  }
  if (password && password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  db.prepare('UPDATE users SET name = ?, email = ?, role = ? WHERE id = ?').run(name || target.name, (email || target.email).toLowerCase().trim(), role || target.role, id);
  if (password) db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(password, 10), id);
  res.json({ ok: true });
});

r.delete('/admin/users/:id', requirePerm('users.manage'), (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account' });
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (target?.role === 'super_admin' && req.user.role !== 'super_admin') return res.status(403).json({ error: 'Only a Super Admin can delete a Super Admin' });
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ ok: true });
});

/* ---------------- Messages ---------------- */
r.get('/admin/messages', requirePerm('messages.read'), (req, res) => {
  res.json(db.prepare('SELECT * FROM messages ORDER BY id DESC').all().map(camelize));
});
r.put('/admin/messages/:id', requirePerm('messages.read'), (req, res) => {
  db.prepare('UPDATE messages SET is_read = ? WHERE id = ?').run(req.body?.isRead ? 1 : 0, Number(req.params.id));
  res.json({ ok: true });
});
r.delete('/admin/messages/:id', requirePerm('messages.read'), (req, res) => {
  db.prepare('DELETE FROM messages WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

export default r;
