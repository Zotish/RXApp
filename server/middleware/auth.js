/* =============================================
   VEDA - Auth Middleware
   ============================================= */
import jwt from 'jsonwebtoken';
import config from '../config.js';
import db from '../db.js';

const JWT_OPTIONS = { algorithm: 'HS256' };

export function generateToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, tv: user.token_version || 0 },
    config.jwtSecret,
    { ...JWT_OPTIONS, expiresIn: config.jwtExpiresIn }
  );
}

const findTokenUser = db.prepare('SELECT id, email, role, token_version FROM users WHERE id = ?');

/**
 * Resolve a bearer token to the current user record.
 * The role is read from the database (not the token) so role changes and
 * password resets take effect immediately.
 */
async function resolveUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return { status: 'missing' };

  let payload;
  try {
    payload = jwt.verify(header.slice(7).trim(), config.jwtSecret, { algorithms: [JWT_OPTIONS.algorithm] });
  } catch {
    return { status: 'invalid' };
  }

  const user = await findTokenUser.get(payload.id);
  if (!user || (user.token_version || 0) !== (payload.tv || 0)) return { status: 'invalid' };
  return {
    status: 'ok',
    user: { id: user.id, email: user.email, role: user.role },
    token: { version: user.token_version || 0, issuedAt: payload.iat, expiresAt: payload.exp },
  };
}

const DAY_SECONDS = 24 * 60 * 60;
/**
 * Whether a sign-in is old enough to be given a new token: after a day, or after half its life when that is shorter.
 * Someone who opens Veda now and then is so never signed out by the clock alone.
 */
export function isDueForRenewal(token, now = Date.now() / 1000) {
  if (!token?.issuedAt || !token?.expiresAt) return false;
  return now - token.issuedAt > Math.min(DAY_SECONDS, (token.expiresAt - token.issuedAt) / 2);
}

export async function authenticate(req, res, next) {
  const result = await resolveUser(req);
  if (result.status === 'missing') return res.status(401).json({ error: 'Please sign in to continue.' });
  if (result.status === 'invalid') return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  req.user = result.user;
  req.token = result.token;
  next();
}

// Reads the token if present, but never rejects the request.
export async function optionalAuthenticate(req, res, next) {
  const result = await resolveUser(req);
  if (result.status === 'ok') req.user = result.user;
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

export const isDoctor = (user) => user?.role === 'doctor' || user?.role === 'admin';

export function requireDoctor(req, res, next) {
  if (!isDoctor(req.user)) {
    return res.status(403).json({ error: 'Doctor access required' });
  }
  next();
}
