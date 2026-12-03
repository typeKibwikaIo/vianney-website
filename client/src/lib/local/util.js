export class ApiError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

/** 'YYYY-MM-DD HH:MM:SS' in UTC — sortable as a string (same format the old backend used). */
export const toSql = (d = new Date()) => new Date(d).toISOString().replace('T', ' ').slice(0, 19);

export function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';
}

export const camelize = (row) => {
  const out = {};
  for (const [k, v] of Object.entries(row)) out[k.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase())] = v;
  return out;
};

export const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/* ---------- Passwords (PBKDF2 via Web Crypto; plain hash fallback on insecure origins) ---------- */
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
export const randomHex = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));

export async function hashPassword(password, salt = randomHex(16)) {
  const enc = new TextEncoder();
  if (crypto.subtle) {
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
    return `pbkdf2$${salt}$${hex(bits)}`;
  }
  let h = 2166136261;
  for (const ch of salt + password) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return `fnv$${salt}$${h.toString(16)}`;
}

export async function checkPassword(password, stored) {
  const [, salt] = String(stored || '').split('$');
  return !!salt && (await hashPassword(String(password || ''), salt)) === stored;
}

/* ---------- Defaults ---------- */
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
  formEndpoint: '',
};

export const DEFAULT_HOME_SEED = { featuredProjectIds: [], heroRows: [[], [], []] };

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
