/**
 * Uploaded files live in the browser's IndexedDB. Content stores them as `media:<key>` references,
 * which are swapped for blob: URLs when data is handed to the UI (and swapped back when saved).
 */
const DB_NAME = 'vianney-media';
const STORE = 'files';
export const REF = 'media:';

const blobs = new Map();   // key -> Blob
const urls = new Map();    // key -> blob: URL
const keyByUrl = new Map(); // blob: URL -> key
let dbp = null;

function openDb() {
  if (!('indexedDB' in window)) return Promise.resolve(null);
  dbp ||= new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null); // e.g. private mode: fall back to memory only
  });
  return dbp;
}

function tx(mode, fn) {
  return openDb().then((db) => db && new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Storage is full'));
  }));
}

/** Load every stored file reference (blobs are file-backed, so this is cheap). */
export async function initFiles() {
  const db = await openDb();
  if (!db) return;
  await new Promise((resolve) => {
    const req = db.transaction(STORE).objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return resolve();
      if (!blobs.has(c.key)) blobs.set(c.key, c.value);
      c.continue();
    };
    req.onerror = () => resolve();
  });
}

export const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export async function putFile(key, blob) {
  await tx('readwrite', (s) => s.put(blob, key));
  blobs.set(key, blob);
  return REF + key;
}

export async function deleteRef(ref) {
  if (!ref?.startsWith(REF)) return;
  const key = ref.slice(REF.length);
  for (const k of [key, `${key}-640`]) {
    blobs.delete(k);
    const u = urls.get(k);
    if (u) { URL.revokeObjectURL(u); urls.delete(k); keyByUrl.delete(u); }
    await tx('readwrite', (s) => s.delete(k)).catch(() => {});
  }
}

export async function clearFiles() {
  for (const u of urls.values()) URL.revokeObjectURL(u);
  blobs.clear(); urls.clear(); keyByUrl.clear();
  await tx('readwrite', (s) => s.clear()).catch(() => {});
}

function urlForKey(key) {
  if (!blobs.has(key)) return '';
  if (!urls.has(key)) {
    const u = URL.createObjectURL(blobs.get(key));
    urls.set(key, u); keyByUrl.set(u, key);
  }
  return urls.get(key);
}

/** The small (640px) version of an uploaded image, given its displayed blob: URL. */
export function thumbForUrl(url) {
  const key = keyByUrl.get(url);
  return key && blobs.has(`${key}-640`) ? urlForKey(`${key}-640`) : null;
}

function deepMap(v, fn) {
  if (typeof v === 'string') return fn(v);
  if (Array.isArray(v)) return v.map((x) => deepMap(x, fn));
  if (v && typeof v === 'object' && !(v instanceof Blob)) {
    const o = {};
    for (const k of Object.keys(v)) o[k] = deepMap(v[k], fn);
    return o;
  }
  return v;
}

/** media:<key> → blob: URL (for the UI). */
export const resolveRefs = (data) => deepMap(data, (s) => (s.startsWith(REF) ? urlForKey(s.slice(REF.length)) : s));
/** blob: URL → media:<key> (before saving). */
export const unresolveRefs = (data) => deepMap(data, (s) => (s.startsWith('blob:') && keyByUrl.has(s) ? REF + keyByUrl.get(s) : s));

/* ---------- Backup helpers ---------- */
const toDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(r.error); r.readAsDataURL(blob);
});

export async function exportFiles() {
  const out = {};
  for (const [k, b] of blobs) out[k] = await toDataUrl(b);
  return out;
}

export async function importFiles(map = {}) {
  for (const [k, dataUrl] of Object.entries(map)) {
    const blob = await (await fetch(dataUrl)).blob();
    await putFile(k, blob);
  }
}

/* ---------- Image processing (replaces the server's sharp pipeline) ---------- */
async function encode(source, maxW, maxH, quality) {
  const scale = Math.min(1, maxW / source.width, maxH / source.height);
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(source, 0, 0, w, h);
  const toBlob = (type) => new Promise((r) => c.toBlob(r, type, quality));
  let blob = await toBlob('image/webp');
  if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg'); // browsers without WebP encoding
  return { blob, width: w, height: h };
}

/** Optimise an image file: up to 4K (3840px) WebP plus a 640px thumbnail. SVG/GIF are kept as-is. */
export async function processImage(file) {
  if (['image/svg+xml', 'image/gif'].includes(file.type)) return { large: { blob: file, width: null, height: null }, thumb: null };
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const large = await encode(bmp, 3840, 3840, 0.82);
    const thumb = await encode(bmp, 640, 100000, 0.75);
    bmp.close?.();
    return { large, thumb };
  } catch {
    return { large: { blob: file, width: null, height: null }, thumb: null };
  }
}
