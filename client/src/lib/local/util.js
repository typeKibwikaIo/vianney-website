export class ApiError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

/** 'YYYY-MM-DD HH:MM:SS' in UTC, sortable as a string (same format the old backend used). */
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
  name: 'Ney Media',
  tagline: 'Photography & film',
  logoUrl: '/media/logo.png',
  logoText: 'ney media',
  accent: '#87e64b',
  description: 'Event coverage, videography, photography, brands, campaigns, films and branding across Namibia.',
  email: '', // empty = hidden on the site
  phone: '0816865082',
  address: 'Windhoek, Namibia\nWorking all over Namibia',
  socials: [
    { label: 'Instagram', url: 'https://www.instagram.com/ney___media/' },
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
  heroHeadline: '',
  heroRotatingWords: ['Event coverage', 'Videography', 'Photography', 'Brands', 'Campaigns', 'Films', 'Branding'],
  heroDescription: 'Beyond the lens, beyond the design, we bring visions to life, create identities, and tell stories that leave a mark.',
  heroPrimaryCta: { label: 'Explore our work', url: '/work' },
  heroSecondaryCta: { label: 'Contact us', url: '/contact' },
  heroRows: [[], [], []],
  featuredTitle: 'Featured projects',
  featuredDescription: 'A selection of the work we are most proud of.',
  featuredProjectIds: [],
  categoriesTitle: 'Explore our work',
  categoriesDescription: 'Weddings, portraits, live music, city nights and film.',
  latestTitle: 'Latest projects',
  latestCount: 8,
  collectionsTitle: 'Selected collections',
  collectionsDescription: 'Curated sets of work, grouped by theme.',
  about: {
    eyebrow: 'About us',
    title: 'Real people, real moments.',
    text: 'Ney Media photographs and films weddings, portraits, live music and events, with an eye for natural light and honest moments.',
    mediaUrl: '',
    mediaType: 'image',
    posterUrl: '',
    points: [
      { title: 'Mission', text: 'Make honest, beautiful images that people want to keep.' },
      { title: 'Expertise', text: 'Weddings, portraits, live music and event films.' },
    ],
    stats: [],
    linkLabel: 'More about us',
    linkUrl: '/about',
  },
  servicesTitle: 'What we do',
  servicesDescription: 'Photography and film, on location.',
  clientsTitle: 'Trusted by brands and partners',
  testimonialsTitle: 'What our clients say',
  showTestimonials: true,
  cta: {
    title: 'Have a project in mind?',
    text: 'Tell us about your idea and we will get back to you within 48 hours.',
    buttonLabel: 'Start a project',
    buttonUrl: '/contact',
    imageUrl: '',
  },
  aboutPage: {
    title: 'We photograph people as they are.',
    intro: 'Ney Media is a photography and film studio for weddings, portraits, live music and events.',
    body: 'We like natural light, real reactions and being close to the action, whether that is a railway line in the hills, a packed bar or a red carpet.\n\nTell us what you are planning and we will talk through the photos and film you need.',
    imageUrl: '',
  },
};
