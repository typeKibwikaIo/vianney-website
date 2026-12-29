/**
 * In-browser replacement for the old Express API. Same paths, same JSON shapes,
 * so pages and admin screens call `api('/projects')` exactly as before.
 */
import { db, commit, ready } from './store.js';
import { putFile, deleteRef, newKey, processImage, REF } from './files.js';
import { ADMIN_ENABLED } from '../config.js';
import { ApiError, DEFAULT_HOME, DEFAULT_SITE, camelize, checkPassword, clone, hashPassword, randomHex, slugify, toSql } from './util.js';

const S = () => db.state;

/* ================= Auth & roles ================= */
export const ROLES = ['super_admin', 'admin', 'editor', 'contributor'];
const PERMS = {
  'users.manage': ['super_admin', 'admin'],
  'settings.manage': ['super_admin', 'admin'],
  'content.manage': ['super_admin', 'admin', 'editor'],
  'projects.publish': ['super_admin', 'admin', 'editor'],
  'projects.delete': ['super_admin', 'admin', 'editor'],
  'projects.editAny': ['super_admin', 'admin', 'editor'],
  'media.delete': ['super_admin', 'admin', 'editor'],
  'messages.read': ['super_admin', 'admin', 'editor'],
};
const can = (user, perm) => !!user && (PERMS[perm] || []).includes(user.role);
const permissionsFor = (role) => Object.keys(PERMS).filter((p) => PERMS[p].includes(role));
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, permissions: permissionsFor(u.role) });
const need = (user, perm) => { if (!can(user, perm)) throw new ApiError('You do not have permission to do this', 403); };

const SESS_KEY = 'vianney-cms-sessions';
const sessions = () => { try { return JSON.parse(localStorage.getItem(SESS_KEY)) || {}; } catch { return {}; } };
function newSession(userId) {
  const all = sessions(); const token = randomHex(24); const now = Date.now();
  for (const [t, v] of Object.entries(all)) if (v.exp < now) delete all[t];
  all[token] = { userId, exp: now + 7 * 864e5 };
  localStorage.setItem(SESS_KEY, JSON.stringify(all));
  return token;
}
function userFromToken(token) {
  const s = token && sessions()[token];
  if (!s || s.exp < Date.now()) throw new ApiError('Session expired, please sign in again', 401);
  const u = S().users.find((x) => x.id === s.userId);
  if (!u) throw new ApiError('User no longer exists', 401);
  return u;
}

/* ================= Helpers ================= */
const nextId = (t) => (S().seq[t] = Math.max(S().seq[t] || 0, ...S()[t].map((r) => r.id)) + 1);
const byId = (t, id) => S()[t].find((r) => r.id === Number(id));
const bySort = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id;
const str = (v) => (v == null ? '' : String(v));

function uniqueSlug(table, base, excludeId = null) {
  const root = slugify(base); let slug = root; let n = 1;
  while (S()[table].some((r) => r.slug === slug && r.id !== excludeId)) slug = `${root}-${++n}`;
  return slug;
}

const getSite = () => ({ ...DEFAULT_SITE, ...(S().settings.site || {}) });
function getHome() {
  const h = S().settings.home || {};
  return { ...DEFAULT_HOME, ...h, about: { ...DEFAULT_HOME.about, ...(h.about || {}) }, cta: { ...DEFAULT_HOME.cta, ...(h.cta || {}) }, aboutPage: { ...DEFAULT_HOME.aboutPage, ...(h.aboutPage || {}) } };
}

/* ================= Projects ================= */
const catOf = (p) => (p.category_id ? byId('categories', p.category_id) : null);
const isPublished = (p) => p.status === 'published' && (!p.published_at || p.published_at <= toSql());
const pDate = (p) => p.published_at || p.created_at || '';
const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function serializeProject(p, { full = false } = {}) {
  if (!p) return null;
  const c = catOf(p);
  const base = {
    id: p.id, slug: p.slug, title: p.title, mediaType: p.media_type,
    category: c ? { id: c.id, name: c.name, slug: c.slug } : null,
    client: p.client, year: p.year, summary: p.summary, coverUrl: p.cover_url, coverVideoUrl: p.cover_video_url,
    coverRatio: p.cover_ratio || '4/3', featured: !!p.featured, status: p.status, publishedAt: p.published_at,
  };
  if (!full) return base;
  return {
    ...base, description: p.description, keywords: p.keywords, credits: p.credits || [], blocks: p.blocks || [],
    sortOrder: p.sort_order, authorId: p.author_id, createdAt: p.created_at, updatedAt: p.updated_at,
  };
}

function queryProjects({ q, category, type, year, sort = 'latest', page = 1, limit = 24, featured, publishedOnly = true } = {}) {
  let rows = S().projects.filter((p) => !publishedOnly || isPublished(p));
  if (q) {
    const terms = String(q).trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
    rows = rows.filter((p) => {
      const hay = [p.title, p.summary, p.description, p.client, p.keywords, catOf(p)?.name].join(' ').toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  if (category) rows = rows.filter((p) => catOf(p)?.slug === category);
  if (['photo', 'video', 'project'].includes(type)) rows = rows.filter((p) => p.media_type === type);
  if (year) rows = rows.filter((p) => Number(p.year) === Number(year));
  if (featured) rows = rows.filter((p) => p.featured);
  const latest = (a, b) => cmpStr(pDate(b), pDate(a)) || b.id - a.id;
  const order = {
    latest,
    oldest: (a, b) => cmpStr(pDate(a), pDate(b)) || a.id - b.id,
    featured: (a, b) => Number(!!b.featured) - Number(!!a.featured) || (a.sort_order ?? 0) - (b.sort_order ?? 0) || cmpStr(pDate(b), pDate(a)),
    alphabetical: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
    manual: (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || b.id - a.id,
  }[sort] || latest;
  rows = [...rows].sort(order);
  const lim = Math.min(Math.max(Number(limit) || 24, 1), 100);
  const pg = Math.max(Number(page) || 1, 1);
  return { items: rows.slice((pg - 1) * lim, pg * lim).map((p) => serializeProject(p)), total: rows.length, page: pg, limit: lim };
}

function getProject(slugOrId, { publishedOnly = true } = {}) {
  const isId = /^\d+$/.test(String(slugOrId));
  const p = S().projects.find((x) => (isId ? x.id === Number(slugOrId) : x.slug === slugOrId));
  if (!p || (publishedOnly && !isPublished(p))) return null;
  return serializeProject(p, { full: true });
}

function relatedProjects(project, limit = 6) {
  const catId = project.category?.id ?? -1;
  return S().projects.filter((p) => isPublished(p) && p.id !== project.id)
    .sort((a, b) => Number(b.category_id === catId) - Number(a.category_id === catId)
      || Number(b.media_type === project.mediaType) - Number(a.media_type === project.mediaType)
      || cmpStr(pDate(b), pDate(a)))
    .slice(0, limit).map((p) => serializeProject(p));
}

const getProjectsByIds = (ids = []) => ids.map((id) => S().projects.find((p) => p.id === Number(id) && isPublished(p))).filter(Boolean).map((p) => serializeProject(p));
const publishedYears = () => [...new Set(S().projects.filter((p) => isPublished(p) && p.year).map((p) => Number(p.year)))].sort((a, b) => b - a);

/* ================= Other content ================= */
function listCategories() {
  return [...S().categories].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name)).map((c) => ({
    id: c.id, slug: c.slug, name: c.name, description: c.description, coverUrl: c.cover_url, mediaType: c.media_type,
    sortOrder: c.sort_order, projectCount: S().projects.filter((p) => p.category_id === c.id && isPublished(p)).length,
  }));
}

function serializeCollection(c, { withProjects = true } = {}) {
  const out = { id: c.id, slug: c.slug, title: c.title, description: c.description, coverUrl: c.cover_url, featured: !!c.featured, projectIds: c.project_ids || [], sortOrder: c.sort_order };
  if (withProjects) out.projects = getProjectsByIds(out.projectIds);
  return out;
}
const listCollections = ({ featuredOnly = false } = {}) => [...S().collections].filter((c) => !featuredOnly || c.featured).sort(bySort).map((c) => serializeCollection(c));
const listSimple = (t) => [...S()[t]].sort(bySort).map(camelize);

const RATIOS = ['4/3', '3/4', '16/9', '1/1', '3/2', '2/3', '4/5'];
function autoHeroRows() {
  const media = queryProjects({ limit: 36, sort: 'featured' }).items.map((p, i) => ({
    type: p.coverVideoUrl ? 'video' : 'image', url: p.coverVideoUrl || p.coverUrl, poster: p.coverUrl, alt: p.title,
    ratio: p.coverRatio || RATIOS[i % RATIOS.length], href: `/work/${p.slug}`,
  })).filter((m) => m.url);
  const rows = [[], [], []];
  media.forEach((m, i) => rows[i % 3].push(m));
  return rows;
}

/* ================= Media ================= */
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

/** Store an uploaded file and return the media-table fields. */
async function storeUpload(file) {
  const isImage = IMAGE_TYPES.includes(file.type);
  if (!isImage && !VIDEO_TYPES.includes(file.type)) throw new ApiError(`Unsupported file type: ${file.type || 'unknown'}`);
  if (isImage && file.size > 25 * 1024 * 1024) throw new ApiError(`${file.name}: images must be under 25 MB`);
  if (!isImage && file.size > 1024 * 1024 * 1024) throw new ApiError(`${file.name}: videos must be under 1 GB`);
  const key = newKey();
  if (!isImage) {
    const url = await putFile(key, file);
    return { type: 'video', url, thumb_url: '', mime: file.type, size: file.size, width: null, height: null };
  }
  const { large, thumb } = await processImage(file);
  const url = await putFile(key, large.blob);
  const thumbUrl = thumb ? await putFile(`${key}-640`, thumb.blob) : url;
  return { type: 'image', url, thumb_url: thumbUrl, mime: large.blob.type || file.type, size: large.blob.size, width: large.width, height: large.height };
}

/** After a file is replaced, point every reference to the new one. */
function replaceRefEverywhere(oldRef, newRef) {
  if (!oldRef || !newRef) return;
  const swap = (v) => {
    if (typeof v === 'string') return v === oldRef ? newRef : v;
    if (Array.isArray(v)) return v.map(swap);
    if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = swap(v[k]); return v; }
    return v;
  };
  for (const t of ['projects', 'categories', 'collections', 'services', 'testimonials', 'clients']) swap(S()[t]);
  swap(S().settings);
}

/* ================= Field mapping ================= */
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
    if (k === 'credits' || k === 'blocks') v = Array.isArray(v) ? clone(v) : [];
    else if (k === 'featured') v = !!v;
    else if (k === 'year' || k === 'categoryId') v = v === '' || v == null ? null : Number(v);
    else if (k === 'publishedAt') v = v ? toSql(v) : null;
    else if (k === 'status') v = v === 'published' ? 'published' : 'draft';
    else if (k === 'mediaType') v = ['photo', 'video', 'project'].includes(v) ? v : 'project';
    else v = str(v);
    out[col] = v;
  }
  return out;
}

const RESOURCES = {
  categories: { fields: { name: 'name', slug: 'slug', description: 'description', coverUrl: 'cover_url', mediaType: 'media_type' }, slugFrom: 'name', list: listCategories },
  collections: { fields: { title: 'title', slug: 'slug', description: 'description', coverUrl: 'cover_url', featured: 'featured', projectIds: 'project_ids' }, slugFrom: 'title', list: () => [...S().collections].sort(bySort).map((c) => serializeCollection(c, { withProjects: false })) },
  services: { fields: { title: 'title', description: 'description', imageUrl: 'image_url', videoUrl: 'video_url', link: 'link' }, list: () => listSimple('services') },
  testimonials: { fields: { quote: 'quote', author: 'author', role: 'role', company: 'company', imageUrl: 'image_url' }, list: () => listSimple('testimonials') },
  clients: { fields: { name: 'name', logoUrl: 'logo_url', url: 'url' }, list: () => listSimple('clients') },
};
function resourceValues(def, body) {
  const out = {};
  for (const [k, col] of Object.entries(def.fields)) {
    if (!(k in body)) continue;
    let v = body[k];
    if (k === 'featured') v = !!v;
    else if (k === 'projectIds') v = (Array.isArray(v) ? v : []).map(Number);
    else v = str(v);
    out[col] = v;
  }
  return out;
}
const resource = (name) => { const def = RESOURCES[name]; if (!def) throw new ApiError('Unknown resource', 404); return def; };

/* ================= Routes ================= */
const contactHits = [];
const routes = [];
const on = (method, pattern, handler, { auth = false } = {}) => {
  const keys = [];
  const re = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; })}$`);
  routes.push({ method, re, keys, handler, auth });
};
const admin = (method, pattern, handler) => on(method, `/admin${pattern}`, handler, { auth: true });

/* ----- Public ----- */
on('GET', '/site', () => ({ site: getSite(), categories: listCategories() }));

on('GET', '/home', () => {
  const home = getHome();
  const hasRows = (home.heroRows || []).some((row) => row?.length);
  const ids = home.featuredProjectIds || [];
  return {
    home: { ...home, heroRows: hasRows ? home.heroRows : autoHeroRows() },
    featured: ids.length ? getProjectsByIds(ids) : queryProjects({ featured: true, sort: 'featured', limit: 12 }).items,
    latest: queryProjects({ sort: 'latest', limit: home.latestCount || 8 }).items,
    categories: listCategories(),
    collections: listCollections({ featuredOnly: true }),
    services: listSimple('services'),
    clients: listSimple('clients'),
    testimonials: home.showTestimonials ? listSimple('testimonials') : [],
  };
});

on('GET', '/projects', ({ query: { q, category, type, year, sort, page, limit } }) => ({ ...queryProjects({ q, category, type, year, sort, page, limit }), years: publishedYears() }));

on('GET', '/projects/:slug', ({ params }) => {
  const project = /^\d+$/.test(params.slug) ? null : getProject(params.slug);
  if (!project) throw new ApiError('Project not found', 404);
  return { project, related: relatedProjects(project) };
});

on('GET', '/categories', () => listCategories());
on('GET', '/collections', () => listCollections());
on('GET', '/collections/:slug', ({ params }) => {
  const c = S().collections.find((x) => x.slug === params.slug);
  if (!c) throw new ApiError('Collection not found', 404);
  return serializeCollection(c);
});
on('GET', '/services', () => listSimple('services'));
on('GET', '/about', () => {
  const home = getHome();
  return { page: home.aboutPage, about: home.about, services: listSimple('services'), clients: listSimple('clients'), testimonials: home.showTestimonials ? listSimple('testimonials') : [] };
});

on('POST', '/contact', async ({ body = {} }) => {
  const now = Date.now();
  while (contactHits.length && now - contactHits[0] > 10 * 60 * 1000) contactHits.shift();
  if (contactHits.length >= 5) throw new ApiError('Too many messages. Please try again later.', 429);
  const { name, email, company = '', subject = '', message, website } = body;
  if (website) return { ok: true }; // honeypot
  if (!name?.trim() || !email?.trim() || !message?.trim()) throw new ApiError('Name, email and message are required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError('Please enter a valid email address.');
  const msg = { name: name.slice(0, 200), email: email.slice(0, 200), company: str(company).slice(0, 200), subject: str(subject).slice(0, 300), body: message.slice(0, 10000) };

  // Optional delivery to a form service (Formspree, Getform, Basin…), set in Admin › Site settings.
  const endpoint = getSite().formEndpoint;
  if (endpoint) {
    let res;
    try {
      res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...msg, message: msg.body, _subject: msg.subject || `New enquiry from ${msg.name}`, _replyto: msg.email }) });
    } catch { throw new ApiError('We couldn’t send your message. Please check your connection or email us directly.', 502); }
    if (!res.ok) throw new ApiError('We couldn’t send your message right now. Please email us directly.', 502);
  }
  S().messages.push({ id: nextId('messages'), ...msg, is_read: false, created_at: toSql() });
  commit({ edit: false });
  contactHits.push(now);
  return { ok: true };
});

/* ----- Auth ----- */
on('POST', '/auth/login', async ({ body = {} }) => {
  const user = S().users.find((u) => u.email === String(body.email || '').toLowerCase().trim());
  if (!user || !(await checkPassword(body.password, user.password_hash))) throw new ApiError('Incorrect email or password', 401);
  return { token: newSession(user.id), user: publicUser(user) };
});

admin('GET', '/me', ({ user }) => publicUser(user));
admin('PUT', '/me/password', async ({ user, body = {} }) => {
  if (!(await checkPassword(body.current, user.password_hash))) throw new ApiError('Current password is incorrect');
  if (!body.next || body.next.length < 8) throw new ApiError('New password must be at least 8 characters');
  user.password_hash = await hashPassword(body.next);
  commit({ edit: false });
  return { ok: true };
});

admin('GET', '/stats', () => ({
  projects: S().projects.length,
  published: S().projects.filter((p) => p.status === 'published').length,
  drafts: S().projects.filter((p) => p.status === 'draft').length,
  media: S().media.length,
  collections: S().collections.length,
  unreadMessages: S().messages.filter((m) => !m.is_read).length,
  recent: queryProjects({ publishedOnly: false, sort: 'latest', limit: 6 }).items,
}));

/* ----- Projects ----- */
admin('GET', '/projects', ({ query: { q, category, type, sort = 'manual', page, limit = 100, status } }) => {
  const result = queryProjects({ q, category, type, sort, page, limit, publishedOnly: false });
  if (status) result.items = result.items.filter((p) => p.status === status);
  return result;
});

admin('GET', '/projects/:id', ({ params }) => {
  const p = getProject(params.id, { publishedOnly: false });
  if (!p) throw new ApiError('Not found', 404);
  return p;
});

admin('POST', '/projects', ({ user, body = {} }) => {
  if (!body.title?.trim()) throw new ApiError('Title is required');
  const v = projectValues(body);
  if (v.status === 'published' && !can(user, 'projects.publish')) v.status = 'draft';
  if (v.status === 'published' && !v.published_at) v.published_at = toSql();
  if (!can(user, 'projects.publish')) v.featured = false;
  const now = toSql();
  const row = {
    title: '', media_type: 'project', category_id: null, client: '', year: null, summary: '', description: '', keywords: '',
    cover_url: '', cover_video_url: '', cover_ratio: '4/3', status: 'draft', featured: false, published_at: null, credits: [], blocks: [],
    ...v, id: nextId('projects'), slug: uniqueSlug('projects', body.slug || body.title), author_id: user.id,
    sort_order: Math.min(0, ...S().projects.map((p) => p.sort_order ?? 0)) - 1, created_at: now, updated_at: now,
  };
  S().projects.push(row);
  commit();
  return getProject(row.id, { publishedOnly: false });
});

admin('PUT', '/projects/:id', ({ user, params, body = {} }) => {
  const p = byId('projects', params.id);
  if (!p) throw new ApiError('Not found', 404);
  if (!can(user, 'projects.editAny') && p.author_id !== user.id) throw new ApiError('Contributors can only edit their own projects', 403);
  if (!can(user, 'projects.editAny') && p.status === 'published') throw new ApiError('Published projects can only be changed by an editor', 403);
  const v = projectValues(body);
  if (!can(user, 'projects.publish')) { delete v.status; delete v.featured; }
  if (v.status === 'published' && !p.published_at && !v.published_at) v.published_at = toSql();
  if (body.slug !== undefined || body.title !== undefined) v.slug = uniqueSlug('projects', body.slug || body.title || p.title, p.id);
  Object.assign(p, v, { updated_at: toSql() });
  commit();
  return getProject(p.id, { publishedOnly: false });
});

admin('DELETE', '/projects/:id', ({ user, params }) => {
  need(user, 'projects.delete');
  const id = Number(params.id);
  S().projects = S().projects.filter((p) => p.id !== id);
  for (const c of S().collections) c.project_ids = (c.project_ids || []).filter((x) => Number(x) !== id);
  const home = S().settings.home;
  if (home?.featuredProjectIds) home.featuredProjectIds = home.featuredProjectIds.filter((x) => Number(x) !== id);
  commit();
  return { ok: true };
});

on('PUT', '/admin/projects-order', ({ user, body = {} }) => {
  need(user, 'projects.editAny');
  (body.ids || []).forEach((id, i) => { const p = byId('projects', id); if (p) p.sort_order = i; });
  commit();
  return { ok: true };
}, { auth: true });

/* ----- Media ----- */
admin('GET', '/media', ({ query: { type, q } }) => {
  const needle = (q || '').toLowerCase();
  return S().media
    .filter((m) => (!type || m.type === type) && (!needle || [m.original_name, m.alt, m.caption].join(' ').toLowerCase().includes(needle)))
    .sort((a, b) => b.id - a.id).slice(0, 1000).map(camelize);
});

admin('POST', '/media', async ({ files = [] }) => {
  const created = []; const errors = [];
  for (const f of files) {
    try {
      const m = await storeUpload(f);
      const row = { id: nextId('media'), ...m, poster_url: '', original_name: f.name, alt: '', caption: '', created_at: toSql() };
      S().media.push(row);
      created.push(camelize(row));
    } catch (e) { errors.push(e.message); }
  }
  commit();
  if (!created.length) throw new ApiError(errors.join(', ') || 'No files uploaded');
  return { created, errors };
});

admin('PUT', '/media/:id', ({ params, body = {} }) => {
  const m = byId('media', params.id);
  if (!m) throw new ApiError('Not found', 404);
  m.alt = str(body.alt); m.caption = str(body.caption);
  commit();
  return camelize(m);
});

admin('POST', '/media/:id/replace', async ({ params, files = [] }) => {
  const old = byId('media', params.id);
  if (!old || !files[0]) throw new ApiError('Missing media or file');
  const prev = { ...old };
  const m = await storeUpload(files[0]);
  Object.assign(old, m, { original_name: files[0].name });
  replaceRefEverywhere(prev.url, m.url);
  if (prev.thumb_url && prev.thumb_url !== prev.url) replaceRefEverywhere(prev.thumb_url, m.thumb_url || m.url);
  commit();
  await deleteRef(prev.url);
  return camelize(old);
});

admin('POST', '/media/:id/poster', async ({ params, files = [] }) => {
  const vid = byId('media', params.id);
  if (!vid || !files[0]) throw new ApiError('Missing media or file');
  const m = await storeUpload(files[0]);
  const oldPoster = vid.poster_url;
  Object.assign(vid, { poster_url: m.url, thumb_url: m.thumb_url || m.url, width: vid.width ?? m.width, height: vid.height ?? m.height });
  commit();
  await deleteRef(oldPoster);
  return camelize(vid);
});

admin('DELETE', '/media/:id', async ({ user, params }) => {
  need(user, 'media.delete');
  const m = byId('media', params.id);
  if (!m) return { ok: true };
  S().media = S().media.filter((x) => x.id !== m.id);
  commit();
  for (const ref of new Set([m.url, m.poster_url])) await deleteRef(ref);
  return { ok: true };
});

/* ----- Generic content ----- */
admin('GET', '/r/:resource', ({ params }) => resource(params.resource).list());

admin('POST', '/r/:resource', ({ user, params, body = {} }) => {
  need(user, 'content.manage');
  const t = params.resource; const def = resource(t);
  const v = resourceValues(def, body);
  if (def.slugFrom) {
    if (!str(body[def.slugFrom]).trim()) throw new ApiError(`${def.slugFrom} is required`);
    v.slug = uniqueSlug(t, body.slug || body[def.slugFrom]);
  }
  const blank = Object.fromEntries(Object.values(def.fields).map((col) => [col, col === 'project_ids' ? [] : col === 'featured' ? false : '']));
  if (t === 'categories') blank.media_type = 'mixed';
  S()[t].push({ ...blank, ...v, id: nextId(t), sort_order: Math.max(0, ...S()[t].map((r) => r.sort_order ?? 0)) + 1 });
  commit();
  return def.list();
});

admin('PUT', '/r/:resource/:id', ({ user, params, body = {} }) => {
  need(user, 'content.manage');
  const t = params.resource; const def = resource(t);
  const row = byId(t, params.id);
  if (!row) throw new ApiError('Not found', 404);
  const v = resourceValues(def, body);
  if (def.slugFrom && body.slug !== undefined) v.slug = uniqueSlug(t, body.slug || body[def.slugFrom], row.id);
  Object.assign(row, v);
  commit();
  return def.list();
});

admin('DELETE', '/r/:resource/:id', ({ user, params }) => {
  need(user, 'content.manage');
  const t = params.resource; const def = resource(t);
  const id = Number(params.id);
  S()[t] = S()[t].filter((r) => r.id !== id);
  if (t === 'categories') for (const p of S().projects) if (p.category_id === id) p.category_id = null;
  commit();
  return def.list();
});

admin('PUT', '/order/:resource', ({ user, params, body = {} }) => {
  need(user, 'content.manage');
  const t = params.resource; const def = resource(t);
  (body.ids || []).forEach((id, i) => { const r = byId(t, id); if (r) r.sort_order = i; });
  commit();
  return def.list();
});

/* ----- Settings ----- */
admin('GET', '/settings/home', () => getHome());
admin('PUT', '/settings/home', ({ user, body }) => { need(user, 'content.manage'); S().settings.home = clone(body || {}); commit(); return getHome(); });
admin('GET', '/settings/site', () => getSite());
admin('PUT', '/settings/site', ({ user, body }) => { need(user, 'settings.manage'); S().settings.site = clone(body || {}); commit(); return getSite(); });

/* ----- Users ----- */
const canAssign = (actor, role) => ROLES.includes(role) && (role !== 'super_admin' || actor.role === 'super_admin');

admin('GET', '/users', ({ user }) => {
  need(user, 'users.manage');
  return S().users.map(({ id, name, email, role, created_at }) => camelize({ id, name, email, role, created_at }));
});

admin('POST', '/users', async ({ user, body = {} }) => {
  need(user, 'users.manage');
  const { name, email, password, role = 'editor' } = body;
  if (!name || !email || !password) throw new ApiError('Name, email and password are required');
  if (password.length < 8) throw new ApiError('Password must be at least 8 characters');
  if (!canAssign(user, role)) throw new ApiError('You cannot assign this role', 403);
  const em = email.toLowerCase().trim();
  if (S().users.some((u) => u.email === em)) throw new ApiError('A user with this email already exists');
  S().users.push({ id: nextId('users'), name, email: em, password_hash: await hashPassword(password), role, created_at: toSql() });
  commit({ edit: false });
  return { ok: true };
});

admin('PUT', '/users/:id', async ({ user, params, body = {} }) => {
  need(user, 'users.manage');
  const target = byId('users', params.id);
  if (!target) throw new ApiError('Not found', 404);
  if (target.role === 'super_admin' && user.role !== 'super_admin') throw new ApiError('Only a Super Admin can edit a Super Admin', 403);
  const { name, email, password, role } = body;
  if (role && role !== target.role) {
    if (!canAssign(user, role)) throw new ApiError('You cannot assign this role', 403);
    if (target.role === 'super_admin' && S().users.filter((u) => u.role === 'super_admin').length <= 1) throw new ApiError('There must be at least one Super Admin');
  }
  if (password && password.length < 8) throw new ApiError('Password must be at least 8 characters');
  const em = (email || target.email).toLowerCase().trim();
  if (S().users.some((u) => u.email === em && u.id !== target.id)) throw new ApiError('A user with this email already exists');
  Object.assign(target, { name: name || target.name, email: em, role: role || target.role });
  if (password) target.password_hash = await hashPassword(password);
  commit({ edit: false });
  return { ok: true };
});

admin('DELETE', '/users/:id', ({ user, params }) => {
  need(user, 'users.manage');
  const id = Number(params.id);
  if (id === user.id) throw new ApiError('You cannot delete your own account');
  const target = byId('users', id);
  if (target?.role === 'super_admin' && user.role !== 'super_admin') throw new ApiError('Only a Super Admin can delete a Super Admin', 403);
  S().users = S().users.filter((u) => u.id !== id);
  commit({ edit: false });
  return { ok: true };
});

/* ----- Messages ----- */
admin('GET', '/messages', ({ user }) => { need(user, 'messages.read'); return [...S().messages].sort((a, b) => b.id - a.id).map(camelize); });
admin('PUT', '/messages/:id', ({ user, params, body = {} }) => {
  need(user, 'messages.read');
  const m = byId('messages', params.id); if (m) m.is_read = !!body.isRead;
  commit({ edit: false });
  return { ok: true };
});
admin('DELETE', '/messages/:id', ({ user, params }) => {
  need(user, 'messages.read');
  S().messages = S().messages.filter((m) => m.id !== Number(params.id));
  commit({ edit: false });
  return { ok: true };
});

/* ================= Dispatcher ================= */
export async function handle(method, fullPath, { body, files, token } = {}) {
  if (!ADMIN_ENABLED && /^\/(admin|auth)(\/|$)/.test(fullPath)) throw new ApiError('Not found', 404);
  await ready();
  const [path, qs = ''] = fullPath.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs));
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = path.match(r.re);
    if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    const user = r.auth ? userFromToken(token) : null;
    return clone(await r.handler({ params, query, body, files, user }));
  }
  throw new ApiError('Not found', 404);
}

export { REF };
