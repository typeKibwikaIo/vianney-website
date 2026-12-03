import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UPLOAD_DIR, db } from './db.js';
import { seedIfEmpty } from './seed.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4000;
const CLIENT_DIST = path.resolve(__dirname, '..', '..', 'client', 'dist');

seedIfEmpty();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Uploaded media: filenames are unique, so they can be cached aggressively (Range requests supported for video).
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '365d', immutable: true, index: false }));

app.use('/api', publicRoutes);
app.use('/api', adminRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Production: serve the built React app.
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST, { maxAge: '1h', index: false, setHeaders: (res, p) => { if (p.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }));
  app.get(/^(?!\/api|\/uploads).*/, (req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
}

// Errors (including multer validation) as JSON.
app.use((err, req, res, next) => {
  const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : err.status || 400;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message || 'Something went wrong' });
});

app.listen(PORT, () => {
  const users = db.prepare('SELECT COUNT(*) n FROM users').get().n;
  console.log(`API ready on http://localhost:${PORT}  (users: ${users})`);
});
