/**
 * Built-in content: Ney Media's own photos and films. Everything can be changed from the admin dashboard.
 * Files are in client/public/media. Photos are 4K (3840px long edge) with smaller -640, -1280 and -2000 versions.
 * photos.json lists each photo as [width, height, bytes, tiny preview].
 */
import { DEFAULT_HOME_SEED, slugify, toSql } from './util.js';
import PHOTOS from './photos.json';

/** Increase when the built-in content changes, so browsers holding an older unedited copy pick it up. */
export const SEED_VERSION = 3;

const BRAND = 'Ney Media';
const src = (key) => `/media/photos/${key}.webp`;
const film = (key) => `/media/videos/${key}.mp4`;
const ratioOf = (key) => { const [w, h] = PHOTOS[key]; return `${w}/${h}`; };
const n = (...ids) => ids.map((id) => `n${id}`);
const m = (...ids) => ids.map((id) => `m${String(id).padStart(2, '0')}`);

const CATEGORIES = [
  ['Weddings', 'photo', 'Couples, families and the quiet moments in between.', 'm05'],
  ['Portraits', 'photo', 'Natural-light portraits on location.', 'm43'],
  ['Live Music', 'mixed', 'Acoustic sessions, bands and the crowds that come to hear them.', 'n1343'],
  ['Couples', 'photo', 'Relaxed outdoor sessions for two.', 'm57'],
  ['City & Night', 'photo', 'Street scenes and portraits after dark.', 'n1432'],
  ['Films', 'video', 'Event films and highlight videos.', 'v-matric-farewell'],
];

/** `photos` fills the page in order: wide opener, pair, image + text, gallery. `alt` describes the set. */
const PROJECTS = [
  {
    title: 'Wedding on the Tracks', category: 'Weddings', type: 'photo', cover: 'm05', featured: true,
    summary: 'A bride and groom, an old railway line and a wide open sky.',
    text: 'A wedding portrait session along a railway line in the hills, moving between posed portraits, close details of the rings and unguarded moments under the veil.',
    keywords: 'wedding, bride, groom, railway, rings, veil', alt: 'Bride and groom on a railway line',
    photos: m(5, 27, 29, 12, 2, 7, 8, 9, 13, 22, 23, 24, 25, 26, 28, 0, 1),
  },
  {
    title: 'Matric Farewell', category: 'Films', type: 'video', cover: 'v-matric-farewell', video: 'matric-farewell', featured: true,
    summary: 'From getting ready to the red carpet: a matric farewell on film.',
    text: 'A short film that follows one matric farewell from hair and make-up through the city to the red carpet, and ends with family and friends.',
    keywords: 'matric farewell, film, red carpet, event', alt: 'Still from the matric farewell film',
    photos: ['v-matric-group', 'v-matric-car', 'v-matric-garden'],
  },
  {
    title: 'Acoustic Session', category: 'Live Music', type: 'photo', cover: 'n1344', featured: true,
    summary: 'Guitars, voices and purple light in a music shop.',
    text: 'An intimate acoustic session, photographed from within the audience. Warm window light early on gives way to deep purple stage light.',
    keywords: 'live music, acoustic, guitar, singer, concert', alt: 'Musician performing at an acoustic session',
    photos: n(1365, 1242, 1243, 1316, 1342, 1343, 1240, 1264, 1315, 1317, 1326, 1351, 1363, 1364, 1368),
  },
  {
    title: 'Through Her Lens', category: 'Couples', type: 'photo', cover: 'm56', featured: true,
    summary: 'An afternoon in the grass with a pocket camera.',
    text: 'A couple’s session with the camera handed over: she photographs him, we photograph them both.',
    keywords: 'couple, outdoor, camera, meadow', alt: 'Couple in a green meadow with a small camera',
    photos: m(55, 57, 58, 59, 54, 52, 53),
  },
  {
    title: 'Vinyl Night', category: 'Live Music', type: 'photo', cover: 'n1479', featured: true,
    summary: 'A live band, yellow walls and a room full of records.',
    text: 'An evening of live music in a record-lined bar: the band, the regulars and the details on the shelves.',
    keywords: 'live music, bar, band, vinyl, nightlife', alt: 'An evening of live music in a record-lined bar',
    photos: n(1472, 1402, 1404, 1443, 1477, 1391, 1392, 1393, 1539, 1544, 1549, 1551, 1556, 1605),
  },
  {
    title: 'The Bride', category: 'Weddings', type: 'photo', cover: 'm03', featured: true,
    summary: 'Lace, veil and late sun.',
    text: 'Bridal portraits in open country, with the wedding car waiting at the station.',
    keywords: 'wedding, bride, dress, veil, bridal portrait', alt: 'Bride in a white lace dress',
    photos: m(3, 6, 11, 10, 4, 36, 38),
  },
  {
    title: 'Golden Hour', category: 'Portraits', type: 'photo', cover: 'n1238', featured: true,
    summary: 'Warm light over the rooftops.',
    text: 'Portraits made in the last warm light of the day.',
    keywords: 'portrait, golden hour, sunset', alt: 'Portrait of a woman in warm evening light',
    photos: n(1237, 1238),
  },
  {
    title: 'City Lights', category: 'City & Night', type: 'photo', cover: 'n1412', featured: true,
    summary: 'Festive lights, traffic and a portrait after dark.',
    text: 'A walk through the city at night, using only street lamps, traffic and festive lights.',
    keywords: 'night, city, street, lights, portrait', alt: 'City at night with festive lights',
    photos: n(1422, 1432, 1433, 1412, 1415),
  },
  {
    title: 'Acoustic Session: The Film', category: 'Films', type: 'video', cover: 'v-milton', video: 'milton',
    summary: 'The acoustic session in motion.',
    text: 'A vertical highlight film from the acoustic session: the players, the shop and the audience.',
    keywords: 'film, live music, acoustic, vertical video', alt: 'Acoustic session',
    photos: n(1365, 1342, 1316),
  },
  {
    title: 'Family & Friends', category: 'Weddings', type: 'photo', cover: 'm18', featured: true,
    summary: 'The people who make the day.',
    text: 'Family portraits from the wedding day, kept loose enough for the laughter to come through.',
    keywords: 'wedding, family, group portrait', alt: 'Wedding family portrait',
    photos: m(16, 30, 35, 21, 14, 15, 17, 19, 20, 31, 32, 33, 34, 37),
  },
  {
    title: 'White Dress, Green Field', category: 'Portraits', type: 'photo', cover: 'm42',
    summary: 'Sun, wind and tall grass.',
    text: 'A natural-light portrait session at the foot of the hills.',
    keywords: 'portrait, outdoor, natural light', alt: 'Woman in a white dress in a green field',
    photos: m(41, 44, 43, 45, 42),
  },
  {
    title: 'Vinyl Night: The Film', category: 'Films', type: 'video', cover: 'v-deea', video: 'deea',
    summary: 'The band, the room, the crowd.',
    text: 'A vertical highlight film from an evening of live music in a record-lined bar.',
    keywords: 'film, live music, band, bar, vertical video', alt: 'Vinyl night',
    photos: n(1472, 1479, 1443),
  },
  {
    title: 'Under a Blue Sky', category: 'Portraits', type: 'photo', cover: 'm50',
    summary: 'Clean, simple and a little playful.',
    text: 'Outdoor portraits built on simple gestures, a white T-shirt and a big sky.',
    keywords: 'portrait, outdoor, menswear, sky', alt: 'Man in a white T-shirt under a blue sky',
    photos: m(51, 46, 47, 48, 49, 50),
  },
  {
    title: 'The Wedding Car', category: 'Weddings', type: 'photo', cover: 'm40',
    summary: 'One last stop before the celebration.',
    text: 'The couple beside their decorated wedding car.',
    keywords: 'wedding, couple, car, flowers', alt: 'Bride and groom beside the wedding car',
    photos: m(39, 40, 38, 36),
  },
  {
    title: 'Faces in the Crowd', category: 'Live Music', type: 'photo', cover: 'n1324',
    summary: 'The other half of every show.',
    text: 'Audience portraits from the acoustic session: listening, laughing and taking notes.',
    keywords: 'audience, live music, portrait, candid', alt: 'Audience member at an acoustic session',
    photos: n(1266, 1318, 1320, 1353, 1324, 1325, 1336),
  },
];

const COLLECTIONS = [
  ['The Wedding Day', 'The couple, the bride, the family and the car.', ['Wedding on the Tracks', 'The Bride', 'Family & Friends', 'The Wedding Car']],
  ['Live & Loud', 'Stages, singers and the people listening.', ['Acoustic Session', 'Vinyl Night', 'Faces in the Crowd', 'Acoustic Session: The Film', 'Vinyl Night: The Film']],
  ['In Natural Light', 'Portraits and couples, outdoors.', ['Through Her Lens', 'White Dress, Green Field', 'Under a Blue Sky', 'Golden Hour']],
  ['Films', 'Event films and highlights.', ['Matric Farewell', 'Acoustic Session: The Film', 'Vinyl Night: The Film']],
];

const SERVICES = [
  ['Weddings', 'Portraits of the couple, the family and the details of the day.', '/work?category=weddings', 'm22'],
  ['Portraits & Couples', 'Relaxed sessions on location, in natural light.', '/work?category=portraits', 'm55'],
  ['Live Events', 'Concerts, sessions and nights out, photographed from inside the room.', '/work?category=live-music', 'n1472'],
  ['Event Films', 'Highlight films in widescreen or vertical format.', '/work?category=films', 'v-matric-group'],
];

const HERO_ROWS = [
  ['m05', 'n1238', 'm06', 'n1365', 'm56', 'v-matric-farewell', 'm41', 'n1412', 'm18', 'n1316', 'm27', 'n1479'],
  ['n1344', 'm50', 'n1472', 'm07', 'm03', 'n1266', 'm57', 'n1243', 'm10', 'n1404', 'm35', 'v-milton'],
  ['m55', 'n1353', 'm12', 'n1342', 'm43', 'n1422', 'm16', 'v-deea', 'n1324', 'm40', 'n1368', 'm29'],
];

export function buildSeed() {
  const now = toSql(new Date());
  const s = {
    version: 1, seedVersion: SEED_VERSION, seq: {}, users: [], categories: [], projects: [], media: [], collections: [],
    services: [], testimonials: [], clients: [], messages: [], settings: {},
  };
  const add = (table, row) => { s.seq[table] = (s.seq[table] || 0) + 1; const r = { id: s.seq[table], ...row }; s[table].push(r); return r; };

  // Which project each photo belongs to (first match), used for descriptions and links.
  const owner = {};
  for (const p of PROJECTS) for (const k of [p.cover, ...p.photos]) owner[k] ||= p;
  const image = (key) => ({ type: 'image', url: src(key), alt: owner[key]?.alt || '', caption: '', ratio: ratioOf(key) });

  const catIds = {};
  CATEGORIES.forEach(([name, mediaType, desc, cover], i) => {
    catIds[name] = add('categories', { slug: slugify(name), name, description: desc, cover_url: src(cover), media_type: mediaType, sort_order: i }).id;
  });

  const ids = {};
  PROJECTS.forEach((p, i) => {
    const pics = p.photos.map(image);
    const blocks = [];
    const push = (b) => blocks.push({ id: `b${blocks.length + 1}`, ...b });
    // Open on a wide image when there is one; portraits go in pairs instead so they are not cropped hard.
    if (PHOTOS[p.photos[0]][0] > PHOTOS[p.photos[0]][1] && p.photos[0] !== p.cover) push({ type: 'image', ratio: '3/2', media: pics[0] });
    const rest = pics.filter((x) => x !== blocks[0]?.media && x.url !== src(p.cover));
    if (rest.length === 1) push({ type: 'image', ratio: rest[0].ratio, media: rest[0] });
    else if (rest.length) push({ type: 'two_images', items: rest.slice(0, 2) });
    if (rest.length > 2) push({ type: rest.length > 5 ? 'gallery' : 'carousel', items: rest.slice(2) });

    ids[p.title] = add('projects', {
      slug: slugify(p.title), title: p.title, category_id: catIds[p.category], media_type: p.type, client: '', year: 2026,
      summary: p.summary, description: p.text, keywords: p.keywords,
      cover_url: src(p.cover), cover_video_url: p.video ? film(p.video) : '',
      cover_ratio: PHOTOS[p.cover][0] > PHOTOS[p.cover][1] ? (p.video ? '16/9' : '3/2') : (p.video ? '4/5' : '2/3'),
      status: 'published', featured: !!p.featured, published_at: toSql(new Date(Date.now() - (i + 1) * 86400000)), sort_order: i,
      credits: [{ role: p.video ? 'Film' : 'Photography', name: BRAND }],
      blocks, author_id: null, created_at: now, updated_at: now,
    }).id;
  });

  COLLECTIONS.forEach(([title, desc, titles], i) => {
    add('collections', { slug: slugify(title), title, description: desc, cover_url: '', featured: true, project_ids: titles.map((t) => ids[t]), sort_order: i });
  });
  SERVICES.forEach(([title, desc, link, pic], i) => add('services', { title, description: desc, image_url: src(pic), video_url: '', link, sort_order: i }));

  // List every file in the admin media library so it can be picked for new projects.
  for (const [key, [width, height, size]] of Object.entries(PHOTOS)) {
    add('media', { type: 'image', url: src(key), thumb_url: src(`${key}-640`), poster_url: '', mime: 'image/webp', size, width, height, original_name: `${key}.webp`, alt: owner[key]?.alt || '', caption: '', created_at: now });
  }
  for (const p of PROJECTS.filter((x) => x.video)) {
    const [width, height] = PHOTOS[p.cover];
    add('media', { type: 'video', url: film(p.video), thumb_url: src(`${p.cover}-640`), poster_url: src(p.cover), mime: 'video/mp4', size: 0, width, height, original_name: `${p.video}.mp4`, alt: p.title, caption: '', created_at: now });
  }

  const heroItem = (key) => {
    const p = owner[key];
    const base = { ...image(key), href: `/work/${slugify(p.title)}` };
    return p.video && key === p.cover ? { ...base, type: 'video', url: film(p.video), poster: src(key), alt: p.title } : base;
  };
  s.settings.home = {
    ...DEFAULT_HOME_SEED,
    heroRows: HERO_ROWS.map((row) => row.map(heroItem)),
    about: { mediaUrl: src('m58'), mediaType: 'image' },
    cta: { imageUrl: src('n1605') },
    aboutPage: { imageUrl: src('n1318') },
  };
  return s;
}
