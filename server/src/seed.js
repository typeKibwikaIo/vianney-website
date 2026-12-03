/**
 * Demo content so the site looks complete on first run. Replace everything from the admin dashboard.
 * Images: picsum.photos (placeholder photography). Videos: public sample clips.
 * Run `npm run seed` to wipe content and re-seed (users are kept).
 */
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { db, setSetting, slugify } from './db.js';

const img = (seed, w, h) => `https://picsum.photos/seed/${seed}/${w}/${h}`;
const GV = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/';
const VIDEOS = ['ForBiggerBlazes.mp4', 'ForBiggerEscapes.mp4', 'ForBiggerFun.mp4', 'ForBiggerJoyrides.mp4', 'ForBiggerMeltdowns.mp4', 'SubaruOutbackOnStreetAndDirt.mp4', 'TearsOfSteel.mp4', 'VolkswagenGTIReview.mp4'].map((v) => GV + v);

const RATIO_SIZE = { '4/3': [1200, 900], '3/4': [900, 1200], '16/9': [1600, 900], '1/1': [1100, 1100], '3/2': [1350, 900], '4/5': [960, 1200] };

const CATEGORIES = [
  ['Photography', 'photo', 'Editorial, portrait and product photography.'],
  ['Videos', 'video', 'Brand films, documentaries and social video.'],
  ['Commercials', 'video', 'TV and online commercials.'],
  ['Corporate', 'mixed', 'Corporate communication and annual reports.'],
  ['Events', 'mixed', 'Conferences, launches and live events.'],
  ['Campaigns', 'mixed', 'Integrated brand campaigns.'],
  ['Branding', 'photo', 'Visual identity and brand imagery.'],
  ['Behind the Scenes', 'mixed', 'How our productions come together.'],
];

const PROJECTS = [
  ['Golden Hour Fashion Editorial', 'Photography', 'photo', 'Maison Lune', 2026, '3/4'],
  ['Coastline — Brand Film', 'Videos', 'video', 'Oceanic Travel', 2026, '16/9'],
  ['Urban Motion Sneaker Launch', 'Commercials', 'video', 'Stride Athletics', 2026, '16/9'],
  ['Annual Report Portraits', 'Corporate', 'photo', 'Northbank Group', 2025, '4/5'],
  ['Summit 2025 Conference', 'Events', 'project', 'TechSummit', 2025, '3/2'],
  ['Taste of Home Campaign', 'Campaigns', 'project', 'Harvest Foods', 2025, '4/3'],
  ['Studio Identity Shoot', 'Branding', 'photo', 'Atelier Nord', 2025, '1/1'],
  ['Making of “Coastline”', 'Behind the Scenes', 'video', 'Oceanic Travel', 2026, '16/9'],
  ['Mountain Light Landscapes', 'Photography', 'photo', 'Self-initiated', 2024, '3/2'],
  ['Electric Drive Commercial', 'Commercials', 'video', 'Volt Motors', 2025, '16/9'],
  ['Product Stills — Ceramics', 'Photography', 'photo', 'Terra Studio', 2024, '4/5'],
  ['Leadership Team Headshots', 'Corporate', 'photo', 'Meridian Bank', 2024, '3/4'],
  ['Night Market Festival', 'Events', 'project', 'City of Lights', 2024, '4/3'],
  ['Wellness Season Campaign', 'Campaigns', 'project', 'Bloom Spa', 2026, '4/5'],
  ['Restaurant Rebrand Imagery', 'Branding', 'photo', 'Olive & Fig', 2025, '3/2'],
  ['Documentary: Hands of Craft', 'Videos', 'video', 'Heritage Foundation', 2024, '16/9'],
  ['Architecture Series', 'Photography', 'photo', 'Lineform Architects', 2025, '3/4'],
  ['Product Launch Livestream', 'Events', 'video', 'Nova Devices', 2026, '16/9'],
  ['Back to School Campaign', 'Campaigns', 'project', 'Brightway Retail', 2024, '1/1'],
  ['Hotel Lifestyle Shoot', 'Photography', 'photo', 'Azure Resorts', 2026, '4/3'],
  ['Recruitment Film', 'Corporate', 'video', 'Northbank Group', 2025, '16/9'],
  ['Coffee Origins Story', 'Videos', 'video', 'Highland Roasters', 2025, '16/9'],
  ['On Set: Volt Motors', 'Behind the Scenes', 'photo', 'Volt Motors', 2025, '3/2'],
  ['Packaging & Brand Stills', 'Branding', 'photo', 'Pure Botanics', 2024, '4/5'],
];

const LOREM = [
  'We started with a simple question: what should people feel when they see this brand? From there we built a visual language rooted in natural light, honest moments and confident composition.',
  'Pre-production covered location scouting, casting and a detailed shot list. On the day, a small crew allowed us to move quickly and capture the light as it changed.',
  'The final delivery included a hero film, cut-downs for social, and a library of stills used across print, web and outdoor.',
];

export function seedContent() {
  const tx = (fn) => { db.exec('BEGIN'); try { fn(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
  tx(() => {
    for (const t of ['projects', 'categories', 'collections', 'services', 'testimonials', 'clients', 'settings']) db.exec(`DELETE FROM ${t}`);

    const catIds = {};
    CATEGORIES.forEach(([name, mediaType, desc], i) => {
      const info = db.prepare('INSERT INTO categories (slug, name, description, cover_url, media_type, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
        .run(slugify(name), name, desc, img(`cat-${slugify(name)}`, 900, 1100), mediaType, i);
      catIds[name] = Number(info.lastInsertRowid);
    });

    const ids = [];
    PROJECTS.forEach(([title, cat, type, client, year, ratio], i) => {
      const s = slugify(title);
      const [w, h] = RATIO_SIZE[ratio];
      const video = type === 'video' ? VIDEOS[i % VIDEOS.length] : '';
      const gallery = Array.from({ length: 6 }, (_, k) => {
        const r = ['3/2', '4/5', '1/1', '16/9', '3/4', '4/3'][k];
        const [gw, gh] = RATIO_SIZE[r];
        return { type: 'image', url: img(`${s}-g${k}`, gw, gh), alt: `${title} — image ${k + 1}`, caption: '' };
      });
      const blocks = [
        { id: 'b1', type: 'text', text: LOREM[0] },
        video
          ? { id: 'b2', type: 'video', media: { type: 'video', url: video, poster: img(`${s}-poster`, 1600, 900), caption: 'Hero film' } }
          : { id: 'b2', type: 'image', media: { type: 'image', url: img(`${s}-wide`, 2000, 1125), alt: title, caption: '' } },
        { id: 'b3', type: 'heading', text: 'The approach' },
        { id: 'b4', type: 'text', text: LOREM[1] },
        { id: 'b5', type: 'two_images', items: gallery.slice(0, 2) },
        { id: 'b6', type: 'image_text', heading: 'Delivery', text: LOREM[2], align: i % 2 ? 'left' : 'right', media: gallery[2] },
        { id: 'b7', type: 'gallery', items: gallery.slice(3) },
        { id: 'b8', type: 'carousel', items: [
          ...gallery.slice(0, 3),
          { type: 'video', url: VIDEOS[(i + 3) % VIDEOS.length], poster: img(`${s}-bts`, 1600, 900), caption: 'Behind the scenes' },
          ...gallery.slice(3),
        ] },
      ];
      const d = new Date(Math.min(Date.UTC(year, (i * 5) % 12, 1 + (i % 27)), Date.now() - (i + 1) * 86400000));
      const published = d.toISOString().replace('T', ' ').slice(0, 19);
      const info = db.prepare(`INSERT INTO projects (slug, title, category_id, media_type, client, year, summary, description, keywords,
        cover_url, cover_video_url, cover_ratio, status, featured, published_at, sort_order, credits, blocks)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?)`).run(
        s, title, catIds[cat], type, client, year,
        `${cat} for ${client}.`,
        `A ${cat.toLowerCase()} project for ${client}. ${LOREM[0]}`,
        `${cat.toLowerCase()}, ${client.toLowerCase()}, ${type}`,
        img(s, w, h), video, ratio, i < 9 ? 1 : 0, published, i,
        JSON.stringify([{ role: 'Director', name: 'Vianney' }, { role: 'Director of Photography', name: 'A. Mensah' }, { role: 'Producer', name: 'L. Moreau' }, { role: 'Editor', name: 'K. Osei' }]),
        JSON.stringify(blocks),
      );
      ids.push(Number(info.lastInsertRowid));
    });

    const COLLECTIONS = [
      ['Corporate Photography', 'Portraits and workplace imagery for leadership and annual reports.', [3, 11, 20, 0]],
      ['Brand Campaigns', 'Integrated campaigns across film, photo and social.', [5, 13, 18, 2]],
      ['Event Highlights', 'Conferences, festivals and live launches.', [4, 12, 17, 22]],
      ['Commercial Productions', 'Spots and online films for ambitious brands.', [2, 9, 1, 21]],
      ['Behind the Scenes', 'A look at how our productions come together.', [7, 22, 15, 6]],
    ];
    COLLECTIONS.forEach(([title, desc, idx], i) => {
      db.prepare('INSERT INTO collections (slug, title, description, cover_url, featured, project_ids, sort_order) VALUES (?, ?, ?, ?, 1, ?, ?)')
        .run(slugify(title), title, desc, '', JSON.stringify(idx.map((k) => ids[k])), i);
    });

    [
      ['Photography', 'Editorial, product, portrait and architecture photography — in studio or on location.', '/work?type=photo'],
      ['Film & Video', 'Brand films, commercials and documentaries, from script to final grade.', '/work?type=video'],
      ['Campaigns', 'Integrated campaign content built for every channel and format.', '/work?category=campaigns'],
      ['Event Coverage', 'Fast-turnaround photo and video for conferences, launches and festivals.', '/work?category=events'],
    ].forEach(([title, desc, link], i) => {
      db.prepare('INSERT INTO services (title, description, image_url, link, sort_order) VALUES (?, ?, ?, ?, ?)')
        .run(title, desc, img(`service-${i}`, 900, 1100), link, i);
    });

    ['Maison Lune', 'Oceanic Travel', 'Stride Athletics', 'Northbank Group', 'Volt Motors', 'Harvest Foods', 'Azure Resorts', 'Highland Roasters', 'Nova Devices']
      .forEach((name, i) => db.prepare('INSERT INTO clients (name, sort_order) VALUES (?, ?)').run(name, i));

    setSetting('home', {
      about: { mediaUrl: img('about-studio', 1400, 1600), mediaType: 'image' },
      cta: { imageUrl: img('cta-bg', 1800, 900) },
      aboutPage: { imageUrl: img('about-team', 2000, 1000) },
      featuredProjectIds: [],
      heroRows: [[], [], []],
    });
  });
}

export function ensureAdmin() {
  const count = db.prepare('SELECT COUNT(*) n FROM users').get().n;
  if (count) return;
  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run('Site Owner', email, bcrypt.hashSync(password, 10), 'super_admin');
  console.log(`\n  Created Super Admin → ${email} / ${password}\n  Sign in at /admin and change this password.\n`);
}

export function seedIfEmpty() {
  ensureAdmin();
  const n = db.prepare('SELECT COUNT(*) n FROM projects').get().n + db.prepare('SELECT COUNT(*) n FROM settings').get().n;
  if (!n) { seedContent(); console.log('Seeded demo content.'); }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  ensureAdmin();
  if (process.argv.includes('--force')) { seedContent(); console.log('Demo content re-seeded.'); }
}
