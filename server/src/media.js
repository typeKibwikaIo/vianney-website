import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { UPLOAD_DIR } from './db.js';

let sharp = null;
try { sharp = (await import('sharp')).default; } catch { console.warn('[media] sharp not available — images stored without optimisation'); }

export const IMAGE_MAX = 25 * 1024 * 1024;   // 25 MB
export const VIDEO_MAX = 1024 * 1024 * 1024; // 1 GB

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

const TMP = path.join(UPLOAD_DIR, 'tmp');
for (const d of ['tmp', 'images', 'videos']) fs.mkdirSync(path.join(UPLOAD_DIR, d), { recursive: true });

export const upload = multer({
  dest: TMP,
  limits: { fileSize: VIDEO_MAX, files: 50 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_TYPES.includes(file.mimetype) || VIDEO_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(new Error(`Unsupported file type: ${file.mimetype}`));
  },
});

function baseName(original) {
  const stem = path.parse(original).name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'file';
  return `${stem}-${crypto.randomBytes(5).toString('hex')}`;
}

/** Turns an uploaded temp file into stored media. Returns fields for the media table. */
export async function processUpload(file) {
  const isImage = IMAGE_TYPES.includes(file.mimetype);
  const isVideo = VIDEO_TYPES.includes(file.mimetype);
  if (isImage && file.size > IMAGE_MAX) { fs.rmSync(file.path, { force: true }); throw new Error(`${file.originalname}: images must be under 25 MB`); }
  const name = baseName(file.originalname);

  if (isVideo) {
    const ext = file.mimetype === 'video/webm' ? '.webm' : file.mimetype === 'video/quicktime' ? '.mov' : '.mp4';
    const rel = `videos/${name}${ext}`;
    fs.renameSync(file.path, path.join(UPLOAD_DIR, rel));
    return { type: 'video', url: `/uploads/${rel}`, thumb_url: '', mime: file.mimetype, size: file.size, width: null, height: null };
  }

  // Images: optimise to WebP (large + thumbnail) when sharp is available; keep SVG/GIF as-is.
  if (sharp && !['image/svg+xml', 'image/gif'].includes(file.mimetype)) {
    try {
      const img = sharp(file.path, { failOn: 'none' }).rotate();
      const meta = await img.metadata();
      const largeRel = `images/${name}.webp`;
      const thumbRel = `images/${name}-640.webp`;
      const large = await img.clone().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(UPLOAD_DIR, largeRel));
      await img.clone().resize({ width: 640, withoutEnlargement: true }).webp({ quality: 75 }).toFile(path.join(UPLOAD_DIR, thumbRel));
      fs.rmSync(file.path, { force: true });
      const swap = meta.orientation && meta.orientation >= 5;
      return {
        type: 'image', url: `/uploads/${largeRel}`, thumb_url: `/uploads/${thumbRel}`, mime: 'image/webp', size: large.size,
        width: large.width ?? (swap ? meta.height : meta.width), height: large.height ?? (swap ? meta.width : meta.height),
      };
    } catch (e) {
      console.warn('[media] optimisation failed, storing original:', e.message);
    }
  }
  const ext = path.extname(file.originalname).toLowerCase() || '.img';
  const rel = `images/${name}${ext}`;
  fs.renameSync(file.path, path.join(UPLOAD_DIR, rel));
  return { type: 'image', url: `/uploads/${rel}`, thumb_url: `/uploads/${rel}`, mime: file.mimetype, size: file.size, width: null, height: null };
}

export function removeStoredFile(url) {
  if (!url || !url.startsWith('/uploads/')) return;
  const p = path.join(UPLOAD_DIR, url.replace('/uploads/', ''));
  if (p.startsWith(UPLOAD_DIR)) fs.rmSync(p, { force: true });
}
