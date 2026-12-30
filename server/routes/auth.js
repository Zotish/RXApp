/* =============================================
   VEDA - Auth Routes
   ============================================= */
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import db, { findUserIdByEmail } from '../db.js';
import { generateToken, authenticate, isDueForRenewal } from '../middleware/auth.js';
import { noStore, rateLimit } from '../middleware/security.js';
import { alertPatient } from '../utils/alerts.js';
import * as v from '../utils/validate.js';
import { OPEN_STATUSES } from '../../src/features/doctors/schedule.js';

const router = Router();
router.use(noStore); // every answer here holds a session or a profile

const BCRYPT_ROUNDS = 10;
// Used so a login for an unknown email costs the same as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('veda-timing-equaliser', BCRYPT_ROUNDS);

const OPEN = OPEN_STATUSES.map((status) => `'${status}'`).join(', ');
const PROFILE_COLUMNS = 'id, email, name, phone, avatar, role, language, subscription_plan, subscription_expiry, age_group, created_at';
const selectProfile = db.prepare(`SELECT ${PROFILE_COLUMNS} FROM users WHERE id = ?`);

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyGenerator: (req) => `${req.ip}:${String(req.body?.email || '').toLowerCase().trim()}`,
  message: 'Too many attempts. Please wait a few minutes and try again.',
});

/* Guesses of a password by someone who has only the sign-in, such as a phone left open. */
const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyGenerator: (req) => req.user.id,
  message: 'Too many attempts. Please wait a few minutes and try again.',
});
const whenPasswordIsSent = (req, res, next) => (req.body?.currentPassword === undefined ? next() : passwordLimiter(req, res, next));

async function track(eventType, userId) {
  try {
    await db.prepare('INSERT INTO analytics (event_type, user_id) VALUES (?, ?)').run(eventType, userId);
  } catch { /* analytics must never break auth */ }
}

// POST /api/auth/register
router.post('/register', authLimiter, async (req, res) => {
  const body = req.body || {};
  const email = v.email(body.email);
  const password = v.password(body.password);
  const name = v.personName(body.name);
  const phone = v.phone(body.phone) ?? null;
  const language = v.LANGUAGES.includes(body.language) ? body.language : 'en';
  const ageGroup = v.AGE_GROUPS.includes(body.age_group) ? body.age_group : null;

  if (await findUserIdByEmail(email)) {
    throw v.conflict('An account with this email already exists');
  }

  const id = uuidv4();
  const hashed = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    await db.prepare(`
      INSERT INTO users (id, email, password, name, phone, language, age_group)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, email, hashed, name, phone, language, ageGroup);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) throw v.conflict('An account with this email already exists');
    throw err;
  }

  const user = await selectProfile.get(id);
  await track('user_registered', id);
  res.status(201).json({ user, token: generateToken({ ...user, token_version: 0 }) });
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req, res) => {
  const body = req.body || {};
  if (typeof body.email !== 'string' || typeof body.password !== 'string' || !body.email.trim() || !body.password) {
    throw v.badRequest('Email and password are required');
  }
  const email = body.email.trim().toLowerCase();

  const userId = await findUserIdByEmail(email);
  const record = userId ? await db.prepare('SELECT id, password, token_version FROM users WHERE id = ?').get(userId) : undefined;
  const valid = await bcrypt.compare(body.password, record?.password || DUMMY_HASH);
  if (!record || !valid) {
    return res.status(401).json({ error: 'Incorrect email or password' });
  }

  const user = await selectProfile.get(record.id);
  await track('user_login', record.id);
  res.json({ user, token: generateToken({ ...user, token_version: record.token_version }) });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  const user = await selectProfile.get(req.user.id);
  if (!user) throw v.notFound('User not found');
  // The app asks this each time it opens, so a sign-in that is in use is renewed here before it can run out.
  const token = isDueForRenewal(req.token) ? generateToken({ ...user, token_version: req.token.version }) : undefined;
  res.json({ user, ...(token && { token }) });
});

// PUT /api/auth/profile  (partial update: only supplied fields change)
router.put('/profile', authenticate, whenPasswordIsSent, async (req, res) => {
  const body = req.body || {};
  const updates = {};

  if (body.name !== undefined) updates.name = v.personName(body.name);
  if (body.email !== undefined) updates.email = v.email(body.email);
  if (body.phone !== undefined) updates.phone = v.phone(body.phone);
  if (body.language !== undefined) updates.language = v.oneOf(body.language, v.LANGUAGES, 'Language');
  if (body.avatar !== undefined) updates.avatar = v.avatar(body.avatar);

  // The email is what the person signs in with. One letter wrong and they are locked out, and whoever holds the phone
  // could take the account over: so it takes the password.
  const record = updates.email ? await db.prepare('SELECT email, password FROM users WHERE id = ?').get(req.user.id) : null;
  if (updates.email && updates.email !== String(record?.email || '').toLowerCase()) {
    if (typeof body.currentPassword !== 'string' || !body.currentPassword) throw v.badRequest('Enter your current password to change your email');
    if (!(await bcrypt.compare(body.currentPassword, record?.password || DUMMY_HASH))) throw v.badRequest('Current password is incorrect');
    if (await findUserIdByEmail(updates.email, req.user.id)) throw v.conflict('This email is already used by another account');
  }

  const fields = Object.keys(updates);
  if (fields.length > 0) {
    const assignments = fields.map((f) => `${f} = ?`).join(', ');
    try {
      await db.prepare(`UPDATE users SET ${assignments}, updated_at = datetime('now') WHERE id = ?`)
        .run(...fields.map((f) => updates[f]), req.user.id);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) throw v.conflict('This email is already used by another account');
      throw err;
    }
  }

  res.json({ user: await selectProfile.get(req.user.id), message: 'Profile updated' });
});

// PUT /api/auth/password
router.put('/password', authenticate, authLimiter, async (req, res) => {
  const body = req.body || {};
  if (typeof body.currentPassword !== 'string' || !body.currentPassword) {
    throw v.badRequest('Current password is required');
  }
  const newPassword = v.password(body.newPassword, 'New password');

  const record = await db.prepare('SELECT password, token_version FROM users WHERE id = ?').get(req.user.id);
  if (!record) throw v.notFound('User not found');
  if (!(await bcrypt.compare(body.currentPassword, record.password))) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  if (newPassword === body.currentPassword) throw v.badRequest('The new password must be different from the current one');

  const hashed = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  const nextVersion = (record.token_version || 0) + 1;
  await db.prepare(`UPDATE users SET password = ?, token_version = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(hashed, nextVersion, req.user.id);

  // Other devices are signed out; this one gets a fresh token.
  const user = await selectProfile.get(req.user.id);
  res.json({ message: 'Password changed', token: generateToken({ ...user, token_version: nextVersion }) });
});

// PUT /api/auth/age-group
router.put('/age-group', authenticate, async (req, res) => {
  const ageGroup = v.oneOf(req.body?.age_group, v.AGE_GROUPS, 'Age group');
  await db.prepare(`UPDATE users SET age_group = ?, updated_at = datetime('now') WHERE id = ?`).run(ageGroup, req.user.id);
  res.json({ user: await selectProfile.get(req.user.id) });
});

// DELETE /api/auth/account — permanently removes the account and personal health data.
router.delete('/account', authenticate, async (req, res) => {
  const body = req.body || {};
  const record = await db.prepare('SELECT password, role FROM users WHERE id = ?').get(req.user.id);
  if (!record) throw v.notFound('User not found');
  if (typeof body.password !== 'string' || !(await bcrypt.compare(body.password, record.password))) {
    return res.status(400).json({ error: 'Password is incorrect' });
  }
  if (record.role === 'admin') {
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get();
    if (n <= 1) throw v.badRequest('The last admin account cannot be deleted');
  }

  // A doctor who leaves takes their open visits along: each patient is told, instead of waiting for a call nobody joins.
  const waiting = await db.prepare(`
    SELECT DISTINCT c.user_id FROM consultations c JOIN doctors d ON d.id = c.doctor_id
    WHERE d.user_id = ? AND c.status IN (${OPEN})
  `).all(req.user.id);
  await db.batch([
    [`UPDATE consultations SET status = 'cancelled', closed_by = 'doctor_left', updated_at = datetime('now')
      WHERE doctor_id IN (SELECT id FROM doctors WHERE user_id = ?) AND status IN (${OPEN})`, req.user.id],
    ['DELETE FROM symptom_history WHERE user_id = ?', req.user.id],
    ['DELETE FROM consultations WHERE user_id = ?', req.user.id],
    ['UPDATE analytics SET user_id = NULL WHERE user_id = ?', req.user.id],
    ['UPDATE doctors SET user_id = NULL, is_active = 0 WHERE user_id = ?', req.user.id],
    ['DELETE FROM alert_devices WHERE user_id = ?', req.user.id],
    ['DELETE FROM users WHERE id = ?', req.user.id],
  ]);
  await Promise.all(waiting.map((row) => alertPatient(row.user_id)));
  res.json({ message: 'Account deleted' });
});

export default router;
