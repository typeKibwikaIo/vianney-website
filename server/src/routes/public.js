import { Router } from 'express';
import { db } from '../db.js';
import {
  getSite, getHome, queryProjects, getProject, relatedProjects, publishedYears, listCategories,
  listCollections, serializeCollection, listSimple, getProjectsByIds,
} from '../serialize.js';

const r = Router();

const RATIOS = ['4/3', '3/4', '16/9', '1/1', '3/2', '2/3', '4/5'];

function autoHeroRows() {
  const { items } = queryProjects({ limit: 36, sort: 'featured' });
  const media = items.map((p, i) => ({
    type: p.coverVideoUrl ? 'video' : 'image',
    url: p.coverVideoUrl || p.coverUrl,
    poster: p.coverUrl,
    alt: p.title,
    ratio: p.coverRatio || RATIOS[i % RATIOS.length],
    href: `/work/${p.slug}`,
  })).filter((m) => m.url);
  const rows = [[], [], []];
  media.forEach((m, i) => rows[i % 3].push(m));
  return rows;
}

r.get('/site', (req, res) => {
  res.json({ site: getSite(), categories: listCategories() });
});

r.get('/home', (req, res) => {
  const home = getHome();
  const hasRows = (home.heroRows || []).some((row) => row?.length);
  const featuredIds = home.featuredProjectIds || [];
  const featured = featuredIds.length
    ? getProjectsByIds(featuredIds)
    : queryProjects({ featured: true, sort: 'featured', limit: 12 }).items;
  res.json({
    home: { ...home, heroRows: hasRows ? home.heroRows : autoHeroRows() },
    featured,
    latest: queryProjects({ sort: 'latest', limit: home.latestCount || 8 }).items,
    categories: listCategories(),
    collections: listCollections({ featuredOnly: true }),
    services: listSimple('services'),
    clients: listSimple('clients'),
    testimonials: home.showTestimonials ? listSimple('testimonials') : [],
  });
});

r.get('/projects', (req, res) => {
  const { q, category, type, year, sort, page, limit } = req.query;
  res.json({ ...queryProjects({ q, category, type, year, sort, page, limit }), years: publishedYears() });
});

r.get('/projects/:slug', (req, res) => {
  const project = getProject(req.params.slug);
  if (!project || /^\d+$/.test(req.params.slug)) return res.status(404).json({ error: 'Project not found' });
  res.json({ project, related: relatedProjects(project) });
});

r.get('/categories', (req, res) => res.json(listCategories()));

r.get('/collections', (req, res) => res.json(listCollections()));

r.get('/collections/:slug', (req, res) => {
  const row = db.prepare('SELECT * FROM collections WHERE slug = ?').get(req.params.slug);
  if (!row) return res.status(404).json({ error: 'Collection not found' });
  res.json(serializeCollection(row));
});

r.get('/services', (req, res) => res.json(listSimple('services')));
r.get('/about', (req, res) => {
  const home = getHome();
  res.json({
    page: home.aboutPage, about: home.about, services: listSimple('services'),
    clients: listSimple('clients'), testimonials: home.showTestimonials ? listSimple('testimonials') : [],
  });
});

// Basic in-memory rate limit for the contact form.
const hits = new Map();
r.post('/contact', (req, res) => {
  const ip = req.ip || 'x';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 5) return res.status(429).json({ error: 'Too many messages. Please try again later.' });
  const { name, email, company = '', subject = '', message, website } = req.body || {};
  if (website) return res.json({ ok: true }); // honeypot
  if (!name?.trim() || !email?.trim() || !message?.trim()) return res.status(400).json({ error: 'Name, email and message are required.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  db.prepare('INSERT INTO messages (name, email, company, subject, body) VALUES (?, ?, ?, ?, ?)')
    .run(name.slice(0, 200), email.slice(0, 200), String(company).slice(0, 200), String(subject).slice(0, 300), message.slice(0, 10000));
  recent.push(now); hits.set(ip, recent);
  res.json({ ok: true });
});

export default r;
