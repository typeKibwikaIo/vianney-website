import { db, parseJSON, getSetting } from './db.js';

const PROJECT_SELECT = `
  SELECT p.*, c.name AS category_name, c.slug AS category_slug
  FROM projects p LEFT JOIN categories c ON c.id = p.category_id`;

export function serializeProject(row, { full = false } = {}) {
  if (!row) return null;
  const base = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    mediaType: row.media_type,
    category: row.category_id ? { id: row.category_id, name: row.category_name, slug: row.category_slug } : null,
    client: row.client,
    year: row.year,
    summary: row.summary,
    coverUrl: row.cover_url,
    coverVideoUrl: row.cover_video_url,
    coverRatio: row.cover_ratio || '4/3',
    featured: !!row.featured,
    status: row.status,
    publishedAt: row.published_at,
  };
  if (!full) return base;
  return {
    ...base,
    description: row.description,
    keywords: row.keywords,
    credits: parseJSON(row.credits, []),
    blocks: parseJSON(row.blocks, []),
    sortOrder: row.sort_order,
    authorId: row.author_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Published = status 'published' and publication date not in the future. */
const PUBLISHED = `p.status = 'published' AND (p.published_at IS NULL OR p.published_at <= datetime('now'))`;

export function getProjectsByIds(ids, { publishedOnly = true } = {}) {
  if (!ids?.length) return [];
  const placeholders = ids.map(() => '?').join(',');
  const rows = db.prepare(`${PROJECT_SELECT} WHERE p.id IN (${placeholders}) ${publishedOnly ? `AND ${PUBLISHED}` : ''}`).all(...ids);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(Number(id))).filter(Boolean).map((r) => serializeProject(r));
}

export function queryProjects({ q, category, type, year, sort = 'latest', page = 1, limit = 24, featured, publishedOnly = true } = {}) {
  const where = [];
  const params = [];
  if (publishedOnly) where.push(PUBLISHED);
  if (q) {
    const terms = String(q).trim().split(/\s+/).filter(Boolean).slice(0, 8);
    for (const t of terms) {
      where.push(`(p.title LIKE ? OR p.summary LIKE ? OR p.description LIKE ? OR p.client LIKE ? OR p.keywords LIKE ? OR c.name LIKE ?)`);
      const like = `%${t}%`;
      params.push(like, like, like, like, like, like);
    }
  }
  if (category) { where.push('c.slug = ?'); params.push(category); }
  if (type && ['photo', 'video', 'project'].includes(type)) { where.push('p.media_type = ?'); params.push(type); }
  if (year) { where.push('p.year = ?'); params.push(Number(year)); }
  if (featured) where.push('p.featured = 1');

  const order = {
    latest: 'COALESCE(p.published_at, p.created_at) DESC, p.id DESC',
    oldest: 'COALESCE(p.published_at, p.created_at) ASC, p.id ASC',
    featured: 'p.featured DESC, p.sort_order ASC, COALESCE(p.published_at, p.created_at) DESC',
    alphabetical: 'p.title COLLATE NOCASE ASC',
    manual: 'p.sort_order ASC, p.id DESC',
  }[sort] || 'COALESCE(p.published_at, p.created_at) DESC';

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS n FROM projects p LEFT JOIN categories c ON c.id = p.category_id ${whereSql}`).get(...params).n;
  const lim = Math.min(Math.max(Number(limit) || 24, 1), 100);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * lim;
  const rows = db.prepare(`${PROJECT_SELECT} ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...params, lim, offset);
  return { items: rows.map((r) => serializeProject(r)), total, page: Number(page) || 1, limit: lim };
}

export function getProject(slugOrId, { publishedOnly = true } = {}) {
  const byId = /^\d+$/.test(String(slugOrId));
  const row = db.prepare(`${PROJECT_SELECT} WHERE ${byId ? 'p.id' : 'p.slug'} = ? ${publishedOnly ? `AND ${PUBLISHED}` : ''}`).get(slugOrId);
  return serializeProject(row, { full: true });
}

export function relatedProjects(project, limit = 6) {
  const rows = db.prepare(`${PROJECT_SELECT} WHERE ${PUBLISHED} AND p.id != ?
    ORDER BY (p.category_id = ?) DESC, (p.media_type = ?) DESC, COALESCE(p.published_at, p.created_at) DESC LIMIT ?`)
    .all(project.id, project.category?.id ?? -1, project.mediaType, limit);
  return rows.map((r) => serializeProject(r));
}

export function publishedYears() {
  return db.prepare(`SELECT DISTINCT p.year FROM projects p WHERE ${PUBLISHED} AND p.year IS NOT NULL ORDER BY p.year DESC`).all().map((r) => r.year);
}

export function listCategories() {
  return db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM projects p WHERE p.category_id = c.id AND ${PUBLISHED}) AS project_count
    FROM categories c ORDER BY c.sort_order, c.name`).all().map((c) => ({
    id: c.id, slug: c.slug, name: c.name, description: c.description, coverUrl: c.cover_url,
    mediaType: c.media_type, sortOrder: c.sort_order, projectCount: c.project_count,
  }));
}

export function serializeCollection(row, { withProjects = true } = {}) {
  const ids = parseJSON(row.project_ids, []);
  const out = {
    id: row.id, slug: row.slug, title: row.title, description: row.description, coverUrl: row.cover_url,
    featured: !!row.featured, projectIds: ids, sortOrder: row.sort_order,
  };
  if (withProjects) out.projects = getProjectsByIds(ids);
  return out;
}

export function listCollections({ featuredOnly = false } = {}) {
  const rows = db.prepare(`SELECT * FROM collections ${featuredOnly ? 'WHERE featured = 1' : ''} ORDER BY sort_order, id`).all();
  return rows.map((r) => serializeCollection(r));
}

export function listSimple(table) {
  return db.prepare(`SELECT * FROM ${table} ORDER BY sort_order, id`).all().map(camelize);
}

export function camelize(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) out[k.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase())] = v;
  return out;
}

export const DEFAULT_SITE = {
  name: 'Vianney',
  tagline: 'Photography, film & creative production',
  logoUrl: '',
  logoText: 'vianney',
  accent: '#87e64b',
  description: 'We are a creative production company crafting photography, films and campaigns for brands that want to be seen.',
  email: 'hello@example.com',
  phone: '+000 000 000 000',
  address: 'Your street, City, Country',
  socials: [
    { label: 'Instagram', url: 'https://instagram.com' },
    { label: 'Vimeo', url: 'https://vimeo.com' },
    { label: 'YouTube', url: 'https://youtube.com' },
    { label: 'LinkedIn', url: 'https://linkedin.com' },
  ],
  legal: [
    { label: 'Privacy policy', url: '/about#privacy' },
    { label: 'Terms of use', url: '/about#terms' },
  ],
  copyright: '',
  creditLabel: 'Developed & hosted by Softitt',
  creditUrl: 'https://www.softitt.com/',
};

export const DEFAULT_HOME = {
  heroEyebrow: '',
  heroHeadline: 'Stories told through',
  heroRotatingWords: ['photography', 'film', 'campaigns', 'brands'],
  heroDescription: 'A creative production studio. Browse our photography, films and commercial projects — crafted for brands, people and moments that deserve to be seen.',
  heroPrimaryCta: { label: 'Explore our work', url: '/work' },
  heroSecondaryCta: { label: 'Contact us', url: '/contact' },
  heroRows: [[], [], []],
  featuredTitle: 'Featured projects',
  featuredDescription: 'A selection of the work we are most proud of.',
  featuredProjectIds: [],
  categoriesTitle: 'Explore our work',
  categoriesDescription: 'Photography, film and production across every kind of brief.',
  latestTitle: 'Latest projects',
  latestCount: 8,
  collectionsTitle: 'Selected collections',
  collectionsDescription: 'Curated sets of work, grouped by theme.',
  about: {
    eyebrow: 'About us',
    title: 'By creatives, for brands.',
    text: 'We are a small, senior team of photographers, directors and editors. From concept to final grade, we handle every frame in-house.',
    mediaUrl: '',
    mediaType: 'image',
    posterUrl: '',
    points: [
      { title: 'Mission', text: 'Make honest, beautiful images that move people to act.' },
      { title: 'Expertise', text: 'Commercial photography, brand films, events and campaigns.' },
    ],
    stats: [
      { value: '250+', label: 'Projects delivered' },
      { value: '12', label: 'Years in production' },
      { value: '80+', label: 'Brands served' },
    ],
    linkLabel: 'More about us',
    linkUrl: '/about',
  },
  servicesTitle: 'What we do',
  servicesDescription: 'End-to-end creative production, from first idea to final delivery.',
  clientsTitle: 'Trusted by brands and partners',
  testimonialsTitle: 'What our clients say',
  showTestimonials: true,
  cta: {
    title: 'Have a project in mind?',
    text: 'Tell us about your idea and we will get back to you within one working day.',
    buttonLabel: 'Start a project',
    buttonUrl: '/contact',
    imageUrl: '',
  },
  aboutPage: {
    title: 'We make images that work.',
    intro: 'Founded by photographers and filmmakers, we partner with brands, agencies and organisations to create visual content with purpose.',
    body: 'Our team covers the full production chain: concept, pre-production, shooting, editing, colour grading, motion and delivery. We keep teams small and senior, so the people you brief are the people behind the camera.\n\nWe work on location and in studio, locally and internationally.',
    imageUrl: '',
  },
};

export function getSite() { return { ...DEFAULT_SITE, ...getSetting('site', {}) }; }
export function getHome() {
  const h = getSetting('home', {});
  return { ...DEFAULT_HOME, ...h, about: { ...DEFAULT_HOME.about, ...(h.about || {}) }, cta: { ...DEFAULT_HOME.cta, ...(h.cta || {}) }, aboutPage: { ...DEFAULT_HOME.aboutPage, ...(h.aboutPage || {}) } };
}
