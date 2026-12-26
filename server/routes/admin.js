/* =============================================
   VEDA - Admin Routes (Full CRUD)
   ============================================= */
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import db, { findUserIdByEmail, parseJson } from '../db.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { noStore } from '../middleware/security.js';
import { alertDoctor, alertPatient } from '../utils/alerts.js';
import { closeLapsed } from '../utils/bookings.js';
import { translateObject } from '../utils/translator.js';
import * as v from '../utils/validate.js';
// Shared with the web app, so the admin panel, the booking screen and the API agree on a doctor's times.
import { bmdcNumber } from '../../src/features/doctors/application.js';
import { DOCTOR_TYPE_IDS } from '../../src/features/doctors/doctorTypes.js';
import { OPEN_STATUSES, parseDays, parseHours } from '../../src/features/doctors/schedule.js';
import { firstAidGuides } from '../../src/data/firstAidGuides.js';

const router = Router();

// All admin routes require authentication + admin role, and are never cached.
router.use(authenticate, requireAdmin, noStore);

/** Run a partial UPDATE with only the fields that were supplied. Throws 404 if no row matched. */
async function updateRow(table, id, fields, { touch = false, label = 'Record' } = {}) {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  if (entries.length === 0) {
    if (!(await db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id))) throw v.notFound(`${label} not found`);
    return;
  }
  const assignments = entries.map(([key]) => `${key} = ?`);
  if (touch) assignments.push("updated_at = datetime('now')");
  const { changes } = await db.prepare(`UPDATE ${table} SET ${assignments.join(', ')} WHERE id = ?`)
    .run(...entries.map(([, value]) => value), id);
  if (changes === 0) throw v.notFound(`${label} not found`);
}

async function deactivate(table, id, label) {
  const { changes } = await db.prepare(`UPDATE ${table} SET is_active = 0 WHERE id = ?`).run(id);
  if (changes === 0) throw v.notFound(`${label} not found`);
}

async function insertOrConflict(run, message) {
  try {
    await run();
  } catch (err) {
    if (String(err.message).includes('UNIQUE') || String(err.message).includes('PRIMARY KEY')) {
      throw v.conflict(message);
    }
    throw err;
  }
}

const jsonList = (value, field, opts) => {
  const list = v.stringList(value, field, opts);
  return list === undefined ? undefined : JSON.stringify(list);
};

// ============= DASHBOARD =============
router.get('/dashboard', async (req, res) => {
  await closeLapsed();
  const [stats, recentEvents, recentUsers, subscriptionStats] = await Promise.all([
    db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM users) AS totalUsers,
        (SELECT COUNT(*) FROM conditions WHERE is_active = 1) AS totalConditions,
        (SELECT COUNT(*) FROM symptoms WHERE is_active = 1) AS totalSymptoms,
        (SELECT COUNT(*) FROM medicines WHERE is_active = 1) AS totalMedicines,
        (SELECT COUNT(*) FROM doctors WHERE is_active = 1) AS totalDoctors,
        (SELECT COUNT(*) FROM consultations) AS totalConsultations,
        (SELECT COUNT(*) FROM consultations WHERE status = 'pending') AS pendingConsultations,
        (SELECT COUNT(*) FROM symptom_history WHERE session_id IS NOT 'saved') AS totalChecks
    `).get(),
    db.prepare(`
      SELECT event_type, COUNT(*) AS count FROM analytics
      WHERE created_at > datetime('now', '-7 days')
      GROUP BY event_type ORDER BY count DESC
    `).all(),
    db.prepare(`
      SELECT id, name, email, role, subscription_plan, created_at
      FROM users ORDER BY created_at DESC LIMIT 10
    `).all(),
    db.prepare(`
      SELECT subscription_plan, COUNT(*) AS count FROM users GROUP BY subscription_plan
    `).all(),
  ]);
  res.json({ stats, recentEvents, recentUsers, subscriptionStats });
});

// ============= CONDITIONS =============
const parseCondition = (c) => ({
  ...c,
  primary_care: parseJson(c.primary_care, []),
  primary_care_bn: parseJson(c.primary_care_bn, []),
  when_to_see_doctor: parseJson(c.when_to_see_doctor, []),
  when_to_see_doctor_bn: parseJson(c.when_to_see_doctor_bn, []),
  prevention_tips: parseJson(c.prevention_tips, []),
  match_symptoms: parseJson(c.match_symptoms, []),
  translations: parseJson(c.translations, null),
});

router.get('/conditions', async (req, res) => {
  const rows = await db.prepare('SELECT * FROM conditions ORDER BY created_at DESC').all();
  res.json({ conditions: rows.map(parseCondition) });
});

/** A kind of doctor from the app's list. Left out: not changed. Empty: none chosen. */
function doctorKind(value, field) {
  if (value === undefined) return undefined;
  if (value === null || (typeof value === 'string' && value.trim() === '')) return null;
  return v.oneOf(value, DOCTOR_TYPE_IDS, field);
}

router.post('/conditions', async (req, res) => {
  const b = req.body || {};
  const name = v.requiredString(b.name, 'Name', { max: 120 });
  const id = b.id ? v.slugify(b.id) : v.slugify(name);
  if (!id) throw v.badRequest('Name must contain letters or numbers');
  if (await db.prepare('SELECT 1 FROM conditions WHERE id = ?').get(id)) {
    throw v.conflict('A condition with this name already exists');
  }

  const primaryCare = v.stringList(b.primary_care, 'Primary care') || [];
  const whenToSee = v.stringList(b.when_to_see_doctor, 'When to see a doctor') || [];
  // The Bangla lines are typed by the clinic, so nothing a machine translated is shown as medical advice.
  const primaryCareBn = v.stringList(b.primary_care_bn, 'Primary care (BN)') || [];
  const whenToSeeBn = v.stringList(b.when_to_see_doctor_bn, 'When to see a doctor (BN)') || [];
  const prevention = v.stringList(b.prevention_tips, 'Prevention tips') || [];
  const matchSymptoms = v.stringList(b.match_symptoms, 'Matching symptoms', { maxItems: 100, maxLength: 120 }) || [];
  const description = v.optionalString(b.description, 'Description', { max: 4000 }) || null;

  const translations = await translateObject({
    name,
    description,
    primary_care: primaryCare.join('|'),
    when_to_see_doctor: whenToSee.join('|'),
    prevention_tips: prevention.join('|'),
  });

  await insertOrConflict(() => db.prepare(`
    INSERT INTO conditions (id, name, name_bn, severity, category, description, description_bn,
      primary_care, when_to_see_doctor, prevention_tips, match_symptoms, min_match, translations,
      primary_care_bn, when_to_see_doctor_bn, doctor_type, doctor_type_child)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, name,
    v.optionalString(b.name_bn, 'Name (BN)', { max: 120 }) || null,
    v.optionalOneOf(b.severity, v.SEVERITIES, 'Severity') || 'mild',
    v.optionalString(b.category, 'Category', { max: 80 }) || null,
    description,
    v.optionalString(b.description_bn, 'Description (BN)', { max: 4000 }) || null,
    JSON.stringify(primaryCare), JSON.stringify(whenToSee), JSON.stringify(prevention), JSON.stringify(matchSymptoms),
    v.optionalNumber(b.min_match, 'Min matches', { min: 1, max: 20, integer: true }) ?? 2,
    JSON.stringify(translations), JSON.stringify(primaryCareBn), JSON.stringify(whenToSeeBn),
    doctorKind(b.doctor_type, 'Doctor to see (adults)') ?? null,
    doctorKind(b.doctor_type_child, 'Doctor to see (children)') ?? null,
  ), 'A condition with this name already exists');

  res.status(201).json({ message: 'Condition created', id });
});

router.put('/conditions/:id', async (req, res) => {
  const b = req.body || {};
  await updateRow('conditions', req.params.id, {
    name: b.name === undefined ? undefined : v.requiredString(b.name, 'Name', { max: 120 }),
    name_bn: v.optionalString(b.name_bn, 'Name (BN)', { max: 120 }),
    name_hi: v.optionalString(b.name_hi, 'Name (HI)', { max: 120 }),
    severity: v.optionalOneOf(b.severity, v.SEVERITIES, 'Severity'),
    category: v.optionalString(b.category, 'Category', { max: 80 }),
    description: v.optionalString(b.description, 'Description', { max: 4000 }),
    description_bn: v.optionalString(b.description_bn, 'Description (BN)', { max: 4000 }),
    description_hi: v.optionalString(b.description_hi, 'Description (HI)', { max: 4000 }),
    primary_care: jsonList(b.primary_care, 'Primary care'),
    primary_care_bn: jsonList(b.primary_care_bn, 'Primary care (BN)'),
    when_to_see_doctor: jsonList(b.when_to_see_doctor, 'When to see a doctor'),
    when_to_see_doctor_bn: jsonList(b.when_to_see_doctor_bn, 'When to see a doctor (BN)'),
    prevention_tips: jsonList(b.prevention_tips, 'Prevention tips'),
    match_symptoms: jsonList(b.match_symptoms, 'Matching symptoms', { maxItems: 100, maxLength: 120 }),
    min_match: v.optionalNumber(b.min_match, 'Min matches', { min: 1, max: 20, integer: true }),
    doctor_type: doctorKind(b.doctor_type, 'Doctor to see (adults)'),
    doctor_type_child: doctorKind(b.doctor_type_child, 'Doctor to see (children)'),
    is_active: v.optionalBoolean(b.is_active, 'Active'),
  }, { touch: true, label: 'Condition' });
  res.json({ message: 'Condition updated' });
});

router.delete('/conditions/:id', async (req, res) => {
  await deactivate('conditions', req.params.id, 'Condition');
  res.json({ message: 'Condition deactivated' });
});

// ============= SYMPTOMS =============
router.get('/symptoms', async (req, res) => {
  const symptoms = (await db.prepare('SELECT * FROM symptoms ORDER BY created_at DESC').all())
    .map((s) => ({ ...s, translations: parseJson(s.translations, null) }));
  res.json({ symptoms });
});

router.post('/symptoms', async (req, res) => {
  const b = req.body || {};
  const label = v.requiredString(b.label, 'Label', { max: 120 });
  const id = b.id ? v.slugify(b.id) : v.slugify(label);
  if (!id) throw v.badRequest('Label must contain letters or numbers');
  if (await db.prepare('SELECT 1 FROM symptoms WHERE id = ?').get(id)) throw v.conflict('A symptom with this ID already exists');

  const translations = await translateObject({ label });
  await insertOrConflict(() => db.prepare(`
    INSERT INTO symptoms (id, label, label_bn, category, icon, body_region, is_emergency, translations)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, label,
    v.optionalString(b.label_bn, 'Label (BN)', { max: 120 }) || null,
    v.optionalString(b.category, 'Category', { max: 80 }) || null,
    v.optionalString(b.icon, 'Icon', { max: 16 }) || null,
    v.optionalString(b.body_region, 'Body region', { max: 80 }) || null,
    v.optionalBoolean(b.is_emergency, 'Emergency') ?? 0,
    JSON.stringify(translations),
  ), 'A symptom with this ID already exists');

  res.status(201).json({ message: 'Symptom created', id });
});

router.put('/symptoms/:id', async (req, res) => {
  const b = req.body || {};
  await updateRow('symptoms', req.params.id, {
    label: b.label === undefined ? undefined : v.requiredString(b.label, 'Label', { max: 120 }),
    label_bn: v.optionalString(b.label_bn, 'Label (BN)', { max: 120 }),
    label_hi: v.optionalString(b.label_hi, 'Label (HI)', { max: 120 }),
    category: v.optionalString(b.category, 'Category', { max: 80 }),
    icon: v.optionalString(b.icon, 'Icon', { max: 16 }),
    body_region: v.optionalString(b.body_region, 'Body region', { max: 80 }),
    is_emergency: v.optionalBoolean(b.is_emergency, 'Emergency'),
    is_active: v.optionalBoolean(b.is_active, 'Active'),
  }, { label: 'Symptom' });
  res.json({ message: 'Symptom updated' });
});

router.delete('/symptoms/:id', async (req, res) => {
  await deactivate('symptoms', req.params.id, 'Symptom');
  res.json({ message: 'Symptom deactivated' });
});

// ============= MEDICINES =============
router.get('/medicines', async (req, res) => {
  const medicines = (await db.prepare('SELECT * FROM medicines ORDER BY created_at DESC').all())
    .map((m) => ({ ...m, translations: parseJson(m.translations, null) }));
  res.json({ medicines });
});

const medicineText = (b) => ({
  generic_name: v.optionalString(b.generic_name, 'Generic name', { max: 120 }),
  category: v.optionalString(b.category, 'Category', { max: 80 }),
  dosage_adults: v.optionalString(b.dosage_adults, 'Adult dosage', { max: 500 }),
  dosage_children: v.optionalString(b.dosage_children, 'Child dosage', { max: 500 }),
  side_effects: v.optionalString(b.side_effects, 'Side effects', { max: 2000 }),
  contraindications: v.optionalString(b.contraindications, 'Contraindications', { max: 2000 }),
  description: v.optionalString(b.description, 'Description', { max: 4000 }),
});

router.post('/medicines', async (req, res) => {
  const b = req.body || {};
  const name = v.requiredString(b.name, 'Name', { max: 120 });
  const text = medicineText(b);
  const id = uuidv4();

  const translations = await translateObject({ name, ...text });
  await db.prepare(`
    INSERT INTO medicines (id, name, generic_name, category, dosage_adults, dosage_children,
      side_effects, contraindications, description, translations, is_otc)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, name, text.generic_name ?? null, text.category ?? null, text.dosage_adults ?? null, text.dosage_children ?? null,
    text.side_effects ?? null, text.contraindications ?? null, text.description ?? null,
    JSON.stringify(translations), v.optionalBoolean(b.is_otc, 'OTC') ?? 1,
  );
  res.status(201).json({ message: 'Medicine created', id });
});

router.put('/medicines/:id', async (req, res) => {
  const b = req.body || {};
  await updateRow('medicines', req.params.id, {
    name: b.name === undefined ? undefined : v.requiredString(b.name, 'Name', { max: 120 }),
    ...medicineText(b),
    description_bn: v.optionalString(b.description_bn, 'Description (BN)', { max: 4000 }),
    description_hi: v.optionalString(b.description_hi, 'Description (HI)', { max: 4000 }),
    is_otc: v.optionalBoolean(b.is_otc, 'OTC'),
    is_active: v.optionalBoolean(b.is_active, 'Active'),
  }, { label: 'Medicine' });
  res.json({ message: 'Medicine updated' });
});

router.delete('/medicines/:id', async (req, res) => {
  await deactivate('medicines', req.params.id, 'Medicine');
  res.json({ message: 'Medicine deactivated' });
});

// ============= DOCTORS =============
router.get('/doctors', async (req, res) => {
  const doctors = await db.prepare(`
    SELECT d.*, u.email, u.role AS account_role FROM doctors d
    LEFT JOIN users u ON d.user_id = u.id
    ORDER BY d.created_at DESC
  `).all();
  res.json({ doctors });
});

const isUnset = (value) => value === null || (typeof value === 'string' && value.trim() === '');
/** Days as "sat,sun,…". An empty value clears them, which means every day. */
function availableDays(value) {
  if (value === undefined) return undefined;
  if (isUnset(value)) return null;
  const days = parseDays(value);
  if (!days) throw v.badRequest('Choose the days from Saturday to Friday');
  return days.join(',');
}
/** Hours as "18:00-21:00". An empty value clears them, which means the usual six times. */
function availableHours(value) {
  if (value === undefined) return undefined;
  if (isUnset(value)) return null;
  const hours = parseHours(value);
  if (!hours) throw v.badRequest('Hours need a start and an end on the hour or half hour, with the end after the start');
  return `${hours.from}-${hours.to}`;
}

/** A BMDC registration number as the doctor's page shows it. Left out: not changed. Empty: none. */
function registrationNumber(value) {
  if (value === undefined) return undefined;
  if (isUnset(value)) return null;
  const number = bmdcNumber(value);
  if (!number) throw v.badRequest('A BMDC registration number looks like A-12345');
  return number;
}
/** A doctor's own request that no admin has accepted yet: it must not be listed by any other way. */
const isOpenRequest = (doctor) => doctor?.approval === 'pending' || doctor?.approval === 'rejected';

const doctorProfile = (b) => ({
  specialization: v.optionalString(b.specialization, 'Specialization', { max: 120 }),
  qualification: v.optionalString(b.qualification, 'Qualification', { max: 200 }),
  experience_years: v.optionalNumber(b.experience_years, 'Experience', { min: 0, max: 70, integer: true }),
  bio: v.optionalString(b.bio, 'Bio', { max: 2000 }),
  consultation_fee: v.optionalNumber(b.consultation_fee, 'Fee', { min: 0, max: 100000 }),
  available_days: availableDays(b.available_days),
  available_hours: availableHours(b.available_hours),
  doctor_type: doctorKind(b.doctor_type, 'Kind of doctor'),
  bmdc_number: registrationNumber(b.bmdc_number),
});

router.post('/doctors', async (req, res) => {
  const b = req.body || {};
  const name = v.personName(b.name, { max: 120 });
  const email = v.email(b.email);
  const password = v.password(b.password);
  const profile = doctorProfile(b);

  if (await findUserIdByEmail(email)) {
    throw v.conflict('An account with this email already exists');
  }
  const hashed = await bcrypt.hash(password, 10);
  const userId = uuidv4();
  const doctorId = uuidv4();

  await insertOrConflict(() => db.batch([
    [`INSERT INTO users (id, email, password, name, role) VALUES (?, ?, ?, ?, 'doctor')`, userId, email, hashed, name],
    [
      `INSERT INTO doctors (id, user_id, name, specialization, qualification, experience_years, bio,
         consultation_fee, available_days, available_hours, doctor_type, bmdc_number)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      doctorId, userId, name, profile.specialization ?? null, profile.qualification ?? null,
      profile.experience_years ?? null, profile.bio ?? null, profile.consultation_fee ?? 0,
      profile.available_days ?? null, profile.available_hours ?? null, profile.doctor_type ?? null,
      profile.bmdc_number ?? null,
    ],
  ]), 'An account with this email already exists');

  res.status(201).json({ message: 'Doctor created', id: doctorId });
});

router.put('/doctors/:id', async (req, res) => {
  const b = req.body || {};
  const name = b.name === undefined ? undefined : v.personName(b.name, { max: 120 });
  const email = b.email === undefined ? undefined : v.email(b.email);
  const fields = { name, ...doctorProfile(b), is_active: v.optionalBoolean(b.is_active, 'Active') };

  const doctor = await db.prepare(`
    SELECT d.user_id, d.approval, u.role AS account_role FROM doctors d LEFT JOIN users u ON u.id = d.user_id WHERE d.id = ?
  `).get(req.params.id);
  if (!doctor) throw v.notFound('Doctor not found');
  if (fields.is_active && isOpenRequest(doctor)) throw v.conflict('Approve this doctor\'s request before showing them in the app');
  // A listed doctor is booked at once, so they must be able to sign in and answer.
  if (fields.is_active && !doctor.account_role) throw v.conflict('This doctor\'s account was deleted, so nobody could answer a booking. Add them again as a new doctor.');
  if (fields.is_active && doctor.account_role === 'user') throw v.conflict('This person\'s account is no longer a doctor\'s. Make them a doctor under Users first.');
  // The doctor signs in with this email, so it is kept on their account.
  if (email && doctor.user_id && await findUserIdByEmail(email, doctor.user_id)) {
    throw v.conflict('An account with this email already exists');
  }
  await updateRow('doctors', req.params.id, fields, { label: 'Doctor' });
  if (doctor.user_id) await updateRow('users', doctor.user_id, { name, email }, { touch: true, label: 'User' });
  res.json({ message: 'Doctor updated' });
});

// A doctor asked to join (POST /public/doctor-request). Yes: they are listed and their account becomes a doctor's.
// No: they stay an ordinary user, read the reason in the app and may ask again.
router.put('/doctors/:id/approval', async (req, res) => {
  const decision = v.oneOf(req.body?.decision, ['approve', 'reject'], 'Decision');
  const note = v.optionalString(req.body?.note, 'Reason', { max: 300 }) || null;
  const doctor = await db.prepare('SELECT id, user_id, approval FROM doctors WHERE id = ?').get(req.params.id);
  if (!doctor) throw v.notFound('Doctor not found');
  if (!isOpenRequest(doctor)) throw v.conflict('This doctor has no request waiting for an answer');
  if (decision === 'approve') {
    await db.batch([
      ["UPDATE doctors SET approval = 'approved', approval_note = NULL, is_active = 1 WHERE id = ?", doctor.id],
      ["UPDATE users SET role = 'doctor', updated_at = datetime('now') WHERE id = ? AND role = 'user'", doctor.user_id],
    ]);
  } else {
    await db.prepare("UPDATE doctors SET approval = 'rejected', approval_note = ?, is_active = 0 WHERE id = ?").run(note, doctor.id);
  }
  res.json({ message: decision === 'approve' ? 'Doctor approved' : 'Request rejected' });
});

// ============= USERS =============
router.get('/users', async (req, res) => {
  const users = await db.prepare(`
    SELECT id, email, name, phone, role, language, subscription_plan, subscription_expiry, created_at
    FROM users ORDER BY created_at DESC
  `).all();
  res.json({ users });
});

async function assertNotLastAdmin(userId, nextRole) {
  if (nextRole === 'admin') return;
  const current = await db.prepare('SELECT role FROM users WHERE id = ?').get(userId);
  if (!current) throw v.notFound('User not found');
  if (current.role === 'admin') {
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get();
    if (n <= 1) throw v.badRequest('At least one admin account is required');
  }
}

const OPEN = OPEN_STATUSES.map((status) => `'${status}'`).join(', ');

router.put('/users/:id/role', async (req, res) => {
  const role = v.oneOf(req.body?.role, v.ROLES, 'Role');
  const { id } = req.params;
  await assertNotLastAdmin(id, role);
  await updateRow('users', id, { role }, { touch: true, label: 'User' });

  // A doctor needs a profile to be found and booked; someone who is no longer a doctor leaves the list.
  if (role === 'doctor') {
    // Making someone a doctor by hand also answers their own request, if they had sent one.
    const { changes } = await db.prepare(`
      UPDATE doctors SET is_active = 1, approval_note = NULL,
        approval = CASE WHEN approval IS NULL THEN NULL ELSE 'approved' END
      WHERE user_id = ?
    `).run(id);
    if (!changes) {
      const user = await db.prepare('SELECT name FROM users WHERE id = ?').get(id);
      await db.prepare('INSERT INTO doctors (id, user_id, name) VALUES (?, ?, ?)').run(uuidv4(), id, user.name || 'Doctor');
    }
  } else if (role === 'user') {
    // They can no longer see or answer a booking, so their open visits are called off and each patient is told.
    const waiting = await db.prepare(`
      SELECT DISTINCT c.user_id FROM consultations c JOIN doctors d ON d.id = c.doctor_id
      WHERE d.user_id = ? AND c.status IN (${OPEN})
    `).all(id);
    await db.batch([
      [`UPDATE consultations SET status = 'cancelled', closed_by = 'doctor_left', updated_at = datetime('now')
        WHERE doctor_id IN (SELECT id FROM doctors WHERE user_id = ?) AND status IN (${OPEN})`, id],
      ['UPDATE doctors SET is_active = 0 WHERE user_id = ?', id],
    ]);
    await Promise.all(waiting.map((row) => alertPatient(row.user_id)));
  }
  res.json({ message: 'User role updated' });
});

// A person who forgot their password asks the clinic; the admin sets a new one and tells them.
router.put('/users/:id/password', async (req, res) => {
  const password = v.password(req.body?.password, 'New password');
  if (req.params.id === req.user.id) throw v.badRequest('Change your own password under Privacy & settings');
  const hashed = await bcrypt.hash(password, 10);
  // A new token version signs the person out everywhere, so only the new password gets in.
  const { changes } = await db.prepare(`
    UPDATE users SET password = ?, token_version = COALESCE(token_version, 0) + 1, updated_at = datetime('now') WHERE id = ?
  `).run(hashed, req.params.id);
  if (!changes) throw v.notFound('User not found');
  res.json({ message: 'Password changed' });
});

router.put('/users/:id/plan', async (req, res) => {
  const plan = v.oneOf(req.body?.plan, v.PLANS, 'Plan');
  const expiry = plan === 'free' ? null : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await updateRow('users', req.params.id, { subscription_plan: plan, subscription_expiry: expiry }, { touch: true, label: 'User' });
  res.json({ message: 'User plan updated' });
});

// ============= CONSULTATIONS =============
router.get('/consultations', async (req, res) => {
  await closeLapsed();
  const consultations = await db.prepare(`
    SELECT c.*, u.name AS user_name, u.email AS user_email, d.name AS doctor_name, d.specialization
    FROM consultations c
    LEFT JOIN users u ON c.user_id = u.id
    LEFT JOIN doctors d ON c.doctor_id = d.id
    ORDER BY c.status = 'pending' DESC, c.scheduled_at DESC
  `).all();
  res.json({ consultations });
});

// How many bookings wait for an answer. Asked for often, so it stays small.
router.get('/consultations/pending', async (req, res) => {
  await closeLapsed();
  res.json(await db.prepare(`
    SELECT (SELECT COUNT(*) FROM consultations WHERE status = 'pending') AS pending,
      (SELECT COUNT(*) FROM doctors WHERE approval = 'pending') AS doctorRequests
  `).get());
});

router.put('/consultations/:id/status', async (req, res) => {
  const b = req.body || {};
  const status = v.oneOf(b.status, v.CONSULTATION_STATUSES, 'Status');
  let meetingLink;
  if (b.meeting_link !== undefined && b.meeting_link !== null && b.meeting_link !== '') {
    meetingLink = v.optionalString(b.meeting_link, 'Meeting link', { max: 500 });
    if (!/^https:\/\//i.test(meetingLink)) throw v.badRequest('Meeting link must start with https://');
  }
  const before = await db.prepare('SELECT status, doctor_id, user_id, scheduled_at FROM consultations WHERE id = ?').get(req.params.id);
  if (!before) throw v.notFound('Consultation not found');
  // The patient has been told it is over, and its time may already belong to someone else.
  if (['completed', 'cancelled'].includes(before.status) && status !== before.status) {
    throw v.badRequest('This booking is closed and cannot be changed');
  }
  // A visit is over only once it has begun: closing tomorrow's visit today would offer its time to someone else.
  if (status === 'completed' && before.status !== 'completed' && Date.parse(before.scheduled_at) > Date.now()) {
    throw v.badRequest('This visit has not started yet');
  }
  const closedBy = status === 'cancelled' && before.status !== 'cancelled' ? 'clinic' : undefined;
  await updateRow('consultations', req.params.id, { status, meeting_link: meetingLink, closed_by: closedBy }, { touch: true, label: 'Consultation' });
  if (before.status !== status) {
    // The doctor hears about a visit that is now on, or no longer on (they were told when it was asked for);
    // the patient about the clinic's answer.
    const calledOff = status === 'cancelled' && before.status !== 'in_progress';
    if (status === 'confirmed' || calledOff) await alertDoctor(before.doctor_id);
    if (status === 'confirmed' || status === 'cancelled') await alertPatient(before.user_id);
  }
  res.json({ message: 'Consultation updated' });
});

// ============= ANALYTICS =============
router.get('/analytics', async (req, res) => {
  const days = Math.min(365, Math.max(1, Number.parseInt(req.query.days, 10) || 30));
  const since = `-${days} days`;

  const [eventCounts, topSymptoms, dailyUsers] = await Promise.all([
    db.prepare(`
      SELECT event_type, COUNT(*) AS count, DATE(created_at) AS date
      FROM analytics WHERE created_at > datetime('now', ?)
      GROUP BY event_type, DATE(created_at) ORDER BY date DESC
    `).all(since),
    db.prepare(`
      SELECT symptoms, COUNT(*) AS count FROM symptom_history
      WHERE created_at > datetime('now', ?) AND session_id IS NOT 'saved'
      GROUP BY symptoms ORDER BY count DESC LIMIT 20
    `).all(since),
    db.prepare(`
      SELECT DATE(created_at) AS date, COUNT(*) AS count FROM users
      WHERE created_at > datetime('now', ?)
      GROUP BY DATE(created_at) ORDER BY date
    `).all(since),
  ]);
  res.json({ days, eventCounts, topSymptoms, dailyUsers });
});

// ============= FIRST AID =============
const URGENCIES = ['low', 'moderate', 'high', 'critical'];
/* Veda's own guides are in the app, not in this table. A second guide of the same name would stand beside the first
   in the list, and nobody could tell them apart. */
const plainTitle = (title) => String(title || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const OWN_TITLES = new Set(firstAidGuides.flatMap((g) => [g.title, g.translations?.bn?.title]).filter(Boolean).map(plainTitle));
function newGuideTitle(title, field = 'Title') {
  if (title && OWN_TITLES.has(plainTitle(title))) throw v.conflict(`Veda already has a guide called "${String(title).trim()}". Give yours another ${field.toLowerCase()}.`);
  return title;
}
const urgencyInput = (value) => (typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : undefined);

router.get('/first-aid', async (req, res) => {
  const guides = (await db.prepare('SELECT * FROM first_aid_guides ORDER BY created_at DESC').all()).map((g) => ({
    ...g,
    steps: parseJson(g.steps, []),
    steps_bn: parseJson(g.steps_bn, []),
    steps_hi: parseJson(g.steps_hi, []),
    translations: parseJson(g.translations, null),
  }));
  res.json({ guides });
});

router.post('/first-aid', async (req, res) => {
  const b = req.body || {};
  const title = newGuideTitle(v.requiredString(b.title, 'Title', { max: 120 }));
  newGuideTitle(v.optionalString(b.title_bn, 'Title (BN)', { max: 120 }), 'Bangla title');
  const id = v.slugify(title);
  if (!id) throw v.badRequest('Title must contain letters or numbers');
  if (await db.prepare('SELECT 1 FROM first_aid_guides WHERE id = ?').get(id)) {
    throw v.conflict('A guide with this title already exists');
  }
  const steps = v.stringList(b.steps, 'Steps', { maxItems: 40, maxLength: 600 }) || [];
  if (!steps.length) throw v.badRequest('Steps are required');
  const stepsBn = v.stringList(b.steps_bn, 'Steps (BN)', { maxItems: 40, maxLength: 600 }) || [];
  const translations = await translateObject({ title, steps: steps.join('|') });

  await insertOrConflict(() => db.prepare(`
    INSERT INTO first_aid_guides (id, title, title_bn, icon, urgency, steps, translations, steps_bn)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, title,
    v.optionalString(b.title_bn, 'Title (BN)', { max: 120 }) || null,
    v.optionalString(b.icon, 'Icon', { max: 16 }) || null,
    v.optionalOneOf(urgencyInput(b.urgency), URGENCIES, 'Urgency') || 'moderate',
    JSON.stringify(steps), JSON.stringify(translations), JSON.stringify(stepsBn),
  ), 'A guide with this title already exists');

  res.status(201).json({ message: 'First aid guide created', id });
});

router.put('/first-aid/:id', async (req, res) => {
  const b = req.body || {};
  await updateRow('first_aid_guides', req.params.id, {
    title: b.title === undefined ? undefined : newGuideTitle(v.requiredString(b.title, 'Title', { max: 120 })),
    title_bn: newGuideTitle(v.optionalString(b.title_bn, 'Title (BN)', { max: 120 }), 'Bangla title'),
    title_hi: v.optionalString(b.title_hi, 'Title (HI)', { max: 120 }),
    icon: v.optionalString(b.icon, 'Icon', { max: 16 }),
    urgency: v.optionalOneOf(urgencyInput(b.urgency), URGENCIES, 'Urgency'),
    steps: jsonList(b.steps, 'Steps', { maxItems: 40, maxLength: 600 }),
    steps_bn: jsonList(b.steps_bn, 'Steps (BN)', { maxItems: 40, maxLength: 600 }),
    steps_hi: jsonList(b.steps_hi, 'Steps (HI)', { maxItems: 40, maxLength: 600 }),
    is_active: v.optionalBoolean(b.is_active, 'Active'),
  }, { label: 'Guide' });
  res.json({ message: 'Guide updated' });
});

export default router;
