import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, DATA_DIR } from './db.js';

function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const file = path.join(DATA_DIR, '.jwt-secret');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const s = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, s);
  return s;
}
const SECRET = loadSecret();

export const ROLES = ['super_admin', 'admin', 'editor', 'contributor'];

const PERMS = {
  'users.manage': ['super_admin', 'admin'],
  'settings.manage': ['super_admin', 'admin'],
  'content.manage': ['super_admin', 'admin', 'editor'],
  'projects.publish': ['super_admin', 'admin', 'editor'],
  'projects.delete': ['super_admin', 'admin', 'editor'],
  'projects.editAny': ['super_admin', 'admin', 'editor'],
  'media.delete': ['super_admin', 'admin', 'editor'],
  'messages.read': ['super_admin', 'admin', 'editor'],
};

export function can(user, perm) {
  return !!user && (PERMS[perm] || []).includes(user.role);
}

export function permissionsFor(role) {
  return Object.keys(PERMS).filter((p) => PERMS[p].includes(role));
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, SECRET, { expiresIn: '7d' });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const payload = jwt.verify(token, SECRET);
    const user = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(payload.sub);
    if (!user) return res.status(401).json({ error: 'User no longer exists' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired, please sign in again' });
  }
}

export function requirePerm(perm) {
  return (req, res, next) => {
    if (!can(req.user, perm)) return res.status(403).json({ error: 'You do not have permission to do this' });
    next();
  };
}
