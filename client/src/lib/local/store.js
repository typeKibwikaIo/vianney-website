/**
 * The site's data, kept in this browser (localStorage + IndexedDB for files).
 *
 * Load order on first visit:
 *   1. /content.json (an export from Admin › Backup placed in client/public) if it exists, else
 *   2. the built-in demo content.
 * Once an admin edits content in a browser, that browser keeps its own copy until it is reset.
 */
import { SEED_VERSION, buildSeed } from './seed.js';
import { clearFiles, exportFiles, importFiles, initFiles } from './files.js';
import { ADMIN_ENABLED } from '../config.js';
import { ApiError, hashPassword } from './util.js';

const KEY = 'vianney-cms-v1';
const FORMAT = 'vianney-site';
const DEFAULT_ADMIN = { email: 'admin@example.com', password: 'ChangeMe123!' };

export const db = { state: null };
let readyP = null;

export const ready = () => (readyP ||= boot());

function read() {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

/** Save to localStorage. `edit` marks the browser as having local admin changes. */
export function commit({ edit = true } = {}) {
  if (edit) db.state.localEdits = true;
  try { localStorage.setItem(KEY, JSON.stringify(db.state)); }
  catch { throw new ApiError('Browser storage is full. Remove some media or download a backup and reset.', 507); }
}

async function fetchPublished() {
  try {
    const res = await fetch('/content.json', { cache: 'no-cache' });
    if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return null;
    const data = await res.json();
    return data?.format === FORMAT ? data : null;
  } catch { return null; }
}

/** Replace content with a backup, keeping this browser's users and messages. */
async function applyBackup(backup, prev) {
  await clearFiles();
  await importFiles(backup.files);
  const s = { ...buildEmpty(), ...backup.state };
  s.users = prev?.users || [];
  s.messages = prev?.messages || [];
  s.seq = { ...s.seq, users: prev?.seq?.users || 0, messages: prev?.seq?.messages || 0 };
  s.source = backup.exportedAt;
  return s;
}

const buildEmpty = () => ({ version: 1, seq: {}, users: [], categories: [], projects: [], media: [], collections: [], services: [], testimonials: [], clients: [], messages: [], settings: {} });

async function ensureAdmin() {
  if (!ADMIN_ENABLED || db.state.users.length) return;
  db.state.seq.users = (db.state.seq.users || 0) + 1;
  db.state.users.push({
    id: db.state.seq.users, name: 'Site Owner', email: DEFAULT_ADMIN.email,
    password_hash: await hashPassword(DEFAULT_ADMIN.password), role: 'super_admin', created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
  });
}

/** Built-in content, keeping this browser's users and messages. */
function freshSeed(prev) {
  const s = buildSeed();
  if (!prev) return s;
  return { ...s, users: prev.users, messages: prev.messages, seq: { ...s.seq, users: prev.seq.users, messages: prev.seq.messages } };
}

async function boot() {
  await initFiles();
  let s = read();
  const pub = await fetchPublished();
  if (pub && (!s || (!s.localEdits && s.source !== pub.exportedAt))) s = await applyBackup(pub, s);
  // Unedited built-in content from an older version of the site: refresh it, keep users and messages.
  const outdated = s && !s.localEdits && !s.source && s.seedVersion !== SEED_VERSION;
  if (!s || outdated) s = freshSeed(s);
  db.state = s;
  await ensureAdmin();
  commit({ edit: false });

  // Keep several open tabs in sync (e.g. admin in one tab, website in another).
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try { db.state = JSON.parse(e.newValue); } catch { return; }
    initFiles().then(() => window.dispatchEvent(new Event('cms:changed')));
  });
}

/* ---------- Backup / restore ---------- */
export async function exportBackup() {
  const { users, messages, localEdits, source, ...rest } = db.state; // eslint-disable-line no-unused-vars
  return {
    format: FORMAT, version: 1, exportedAt: new Date().toISOString(),
    state: { ...rest, seq: { ...rest.seq, users: 0, messages: 0 } },
    files: await exportFiles(),
  };
}

export async function importBackup(backup) {
  if (backup?.format !== FORMAT || !backup.state) throw new ApiError('This file is not a site backup.');
  db.state = await applyBackup(backup, db.state);
  commit();
}

/** Throw away this browser's changes and reload the published (or demo) content. */
export async function resetContent() {
  const prev = db.state;
  await clearFiles();
  const pub = await fetchPublished();
  db.state = pub ? await applyBackup(pub, prev) : freshSeed(prev);
  db.state.localEdits = false;
  commit({ edit: false });
}
