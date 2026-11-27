/* =============================================
   VEDA - Admin Routes (Full CRUD)
   ============================================= */
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import db, { findUserIdByEmail, parseJson, transaction } from '../db.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { noStore } from '../middleware/security.js';
import { translateObject } from '../utils/translator.js';
import * as v from '../utils/validate.js';

const router = Router();

// All admin routes require authentication + admin role, and are never cached.
router.use(authenticate, requireAdmin, noStore);

/** Run a partial UPDATE with only the fields that were supplied. Throws 404 if no row matched. */
function updateRow(table, id, fields, { touch = false, label = 'Record' } = {}) {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  if (entries.length === 0) {
    if (!db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id)) throw v.notFound(`${label} not found`);
    return;
  }
  const assignments = entries.map(([key]) => `${key} = ?`);
  if (touch) assignments.push("updated_at = datetime('now')");
  const { changes } = db.prepare(`UPDATE ${table} SET ${assignments.join(', ')} WHERE id = ?`)
    .run(...entries.map(([, value]) => value), id);
  if (Number(changes) === 0) throw v.notFound(`${label} not found`);
}

function deactivate(table, id, label) {
  const { changes } = db.prepare(`UPDATE ${table} SET is_active = 0 WHERE id = ?`).run(id);
  if (Number(changes) === 0) throw v.notFound(`${label} not found`);
}

function insertOrConflict(run, message) {
  try {
    return run();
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
router.get('/dashboard', (req, res) => {
  const count = (sql) => db.prepare(sql).get().count;
  res.json({
    stats: {
      totalUsers: count('SELECT COUNT(*) AS count FROM users'),
      totalConditions: count('SELECT COUNT(*) AS count FROM conditions WHERE is_active = 1'),
      totalSymptoms: count('SELECT COUNT(*) AS count FROM symptoms WHERE is_active = 1'),
      totalMedicines: count('SELECT COUNT(*) AS count FROM medicines WHERE is_active = 1'),
      totalDoctors: count('SELECT COUNT(*) AS count FROM doctors WHERE is_active = 1'),
      totalConsultations: count('SELECT COUNT(*) AS count FROM consultations'),
      pendingConsultations: count("SELECT COUNT(*) AS count FROM consultations WHERE status = 'pending'"),
      totalChecks: count('SELECT COUNT(*) AS count FROM symptom_history'),
    },
    recentEvents: db.prepare(`
      SELECT event_type, COUNT(*) AS count FROM analytics
      WHERE created_at > datetime('now', '-7 days')
      GROUP BY event_type ORDER BY count DESC
    `).all(),
    recentUsers: db.prepare(`
      SELECT id, name, email, role, subscription_plan, created_at
      FROM users ORDER BY created_at DESC LIMIT 10
    `).all(),
    subscriptionStats: db.prepare(`
      SELECT subscription_plan, COUNT(*) AS count FROM users GROUP BY subscription_plan
    `).all(),
  });
});

// ============= CONDITIONS =============
const parseCondition = (c) => ({
  ...c,
  primary_care: parseJson(c.primary_care, []),
  when_to_see_doctor: parseJson(c.when_to_see_doctor, []),
  prevention_tips: parseJson(c.prevention_tips, []),
  match_symptoms: parseJson(c.match_symptoms, []),
  translations: parseJson(c.translations, null),
});

router.get('/conditions', (req, res) => {
  const rows = db.prepare('SELECT * FROM conditions ORDER BY created_at DESC').all();
  res.json({ conditions: rows.map(parseCondition) });
});

router.post('/conditions', async (req, res) => {
  const b = req.body || {};
  const name = v.requiredString(b.name, 'Name', { max: 120 });
  const id = b.id ? v.slugify(b.id) : v.slugify(name);
  if (!id) throw v.badRequest('Name must contain letters or numbers');
  if (db.prepare('SELECT 1 FROM conditions WHERE id = ?').get(id)) {
    throw v.conflict('A condition with this name already exists');
  }

  const primaryCare = v.stringList(b.primary_care, 'Primary care') || [];
  const whenToSee = v.stringList(b.when_to_see_doctor, 'When to see a doctor') || [];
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

  insertOrConflict(() => db.prepare(`
    INSERT INTO conditions (id, name, name_bn, severity, category, description, description_bn,
      primary_care, when_to_see_doctor, prevention_tips, match_symptoms, min_match, translations)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, name,
    v.optionalString(b.name_bn, 'Name (BN)', { max: 120 }) || null,
    v.optionalOneOf(b.severity, v.SEVERITIES, 'Severity') || 'mild',
    v.optionalString(b.category, 'Category', { max: 80 }) || null,
    description,
    v.optionalString(b.description_bn, 'Description (BN)', { max: 4000 }) || null,
    JSON.stringify(primaryCare), JSON.stringify(whenToSee), JSON.stringify(prevention), JSON.stringify(matchSymptoms),
    v.optionalNumber(b.min_match, 'Min matches', { min: 1, max: 20, integer: true }) ?? 2,
    JSON.stringify(translations),
  ), 'A condition with this name already exists');

  res.status(201).json({ message: 'Condition created', id });
});

router.put('/conditions/:id', (req, res) => {
  const b = req.body || {};
  updateRow('conditions', req.params.id, {
    name: b.name === undefined ? undefined : v.requiredString(b.name, 'Name', { max: 120 }),
    name_bn: v.optionalString(b.name_bn, 'Name (BN)', { max: 120 }),
    name_hi: v.optionalString(b.name_hi, 'Name (HI)', { max: 120 }),
    severity: v.optionalOneOf(b.severity, v.SEVERITIES, 'Severity'),
    category: v.optionalString(b.category, 'Category', { max: 80 }),
    description: v.optionalString(b.description, 'Description', { max: 4000 }),
    description_bn: v.optionalString(b.description_bn, 'Description (BN)', { max: 4000 }),
    description_hi: v.optionalString(b.description_hi, 'Description (HI)', { max: 4000 }),
    primary_care: jsonList(b.primary_care, 'Primary care'),
    when_to_see_doctor: jsonList(b.when_to_see_doctor, 'When to see a doctor'),
    prevention_tips: jsonList(b.prevention_tips, 'Prevention tips'),
    match_symptoms: jsonList(b.match_symptoms, 'Matching symptoms', { maxItems: 100, maxLength: 120 }),
    min_match: v.optionalNumber(b.min_match, 'Min matches', { min: 1, max: 20, integer: true }),
    is_active: v.optionalBoolean(b.is_active, 'Active'),
  }, { touch: true, label: 'Condition' });
  res.json({ message: 'Condition updated' });
});

router.delete('/conditions/:id', (req, res) => {
  deactivate('conditions', req.params.id, 'Condition');
  res.json({ message: 'Condition deactivated' });
});

// ============= SYMPTOMS =============
router.get('/symptoms', (req, res) => {
  const symptoms = db.prepare('SELECT * FROM symptoms ORDER BY created_at DESC').all()
    .map((s) => ({ ...s, translations: parseJson(s.translations, null) }));
  res.json({ symptoms });
});

router.post('/symptoms', async (req, res) => {
  const b = req.body || {};
  const label = v.requiredString(b.label, 'Label', { max: 120 });
  const id = b.id ? v.slugify(b.id) : v.slugify(label);
  if (!id) throw v.badRequest('Label must contain letters or numbers');
  if (db.prepare('SELECT 1 FROM symptoms WHERE id = ?').get(id)) throw v.conflict('A symptom with this ID already exists');

  const translations = await translateObject({ label });
  insertOrConflict(() => db.prepare(`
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

router.put('/symptoms/:id', (req, res) => {
  const b = req.body || {};
  updateRow('symptoms', req.params.id, {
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

router.delete('/symptoms/:id', (req, res) => {
  deactivate('symptoms', req.params.id, 'Symptom');
  res.json({ message: 'Symptom deactivated' });
});

// ============= MEDICINES =============
router.get('/medicines', (req, res) => {
  const medicines = db.prepare('SELECT * FROM medicines ORDER BY created_at DESC').all()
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
  db.prepare(`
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

router.put('/medicines/:id', (req, res) => {
  const b = req.body || {};
  updateRow('medicines', req.params.id, {
    name: b.name === undefined ? undefined : v.requiredString(b.name, 'Name', { max: 120 }),
    ...medicineText(b),
    description_bn: v.optionalString(b.description_bn, 'Description (BN)', { max: 4000 }),
    description_hi: v.optionalString(b.description_hi, 'Description (HI)', { max: 4000 }),
    is_otc: v.optionalBoolean(b.is_otc, 'OTC'),
    is_active: v.optionalBoolean(b.is_active, 'Active'),
  }, { label: 'Medicine' });
  res.json({ message: 'Medicine updated' });
});

router.delete('/medicines/:id', (req, res) => {
  deactivate('medicines', req.params.id, 'Medicine');
  res.json({ message: 'Medicine deactivated' });
});

// ============= DOCTORS =============
router.get('/doctors', (req, res) => {
  const doctors = db.prepare(`
    SELECT d.*, u.email FROM doctors d
    LEFT JOIN users u ON d.user_id = u.id
    ORDER BY d.created_at DESC
  `).all();
  res.json({ doctors });
});

const doctorProfile = (b) => ({
  specialization: v.optionalString(b.specialization, 'Specialization', { max: 120 }),
  qualification: v.optionalString(b.qualification, 'Qualification', { max: 200 }),
  experience_years: v.optionalNumber(b.experience_years, 'Experience', { min: 0, max: 70, integer: true }),
  bio: v.optionalString(b.bio, 'Bio', { max: 2000 }),
  consultation_fee: v.optionalNumber(b.consultation_fee, 'Fee', { min: 0, max: 100000 }),
  available_days: v.optionalString(b.available_days, 'Available days', { max: 120 }),
  available_hours: v.optionalString(b.available_hours, 'Available hours', { max: 120 }),
});

router.post('/doctors', async (req, res) => {
  const b = req.body || {};
  const name = v.requiredString(b.name, 'Name', { max: 120 });
  const email = v.email(b.email);
  const password = v.password(b.password);
  const profile = doctorProfile(b);

  if (findUserIdByEmail(email)) {
    throw v.conflict('An account with this email already exists');
  }
  const hashed = await bcrypt.hash(password, 10);
  const userId = uuidv4();
  const doctorId = uuidv4();

  transaction(() => {
    db.prepare(`INSERT INTO users (id, email, password, name, role) VALUES (?, ?, ?, ?, 'doctor')`)
      .run(userId, email, hashed, name);
    db.prepare(`
      INSERT INTO doctors (id, user_id, name, specialization, qualification, experience_years, bio,
        consultation_fee, available_days, available_hours)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      doctorId, userId, name, profile.specialization ?? null, profile.qualification ?? null,
      profile.experience_years ?? null, profile.bio ?? null, profile.consultation_fee ?? 0,
      profile.available_days ?? null, profile.available_hours ?? null,
    );
  });

  res.status(201).json({ message: 'Doctor created', id: doctorId });
});

router.put('/doctors/:id', (req, res) => {
  const b = req.body || {};
  updateRow('doctors', req.params.id, {
    name: b.name === undefined ? undefined : v.requiredString(b.name, 'Name', { max: 120 }),
    ...doctorProfile(b),
    is_active: v.optionalBoolean(b.is_active, 'Active'),
  }, { label: 'Doctor' });
  res.json({ message: 'Doctor updated' });
});

// ============= USERS =============
router.get('/users', (req, res) => {
  const users = db.prepare(`
    SELECT id, email, name, phone, role, language, subscription_plan, subscription_expiry, created_at
    FROM users ORDER BY created_at DESC
  `).all();
  res.json({ users });
});

function assertNotLastAdmin(userId, nextRole) {
  if (nextRole === 'admin') return;
  const current = db.prepare('SELECT role FROM users WHERE id = ?').get(userId);
  if (!current) throw v.notFound('User not found');
  if (current.role === 'admin') {
    const admins = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get().n;
    if (admins <= 1) throw v.badRequest('At least one admin account is required');
  }
}

router.put('/users/:id/role', (req, res) => {
  const role = v.oneOf(req.body?.role, v.ROLES, 'Role');
  assertNotLastAdmin(req.params.id, role);
  updateRow('users', req.params.id, { role }, { touch: true, label: 'User' });
  res.json({ message: 'User role updated' });
});

router.put('/users/:id/plan', (req, res) => {
  const plan = v.oneOf(req.body?.plan, v.PLANS, 'Plan');
  const expiry = plan === 'free' ? null : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  updateRow('users', req.params.id, { subscription_plan: plan, subscription_expiry: expiry }, { touch: true, label: 'User' });
  res.json({ message: 'User plan updated' });
});

// ============= CONSULTATIONS =============
router.get('/consultations', (req, res) => {
  const consultations = db.prepare(`
    SELECT c.*, u.name AS user_name, u.email AS user_email, d.name AS doctor_name, d.specialization
    FROM consultations c
    LEFT JOIN users u ON c.user_id = u.id
    LEFT JOIN doctors d ON c.doctor_id = d.id
    ORDER BY c.scheduled_at DESC
  `).all();
  res.json({ consultations });
});

router.put('/consultations/:id/status', (req, res) => {
  const b = req.body || {};
  const status = v.oneOf(b.status, v.CONSULTATION_STATUSES, 'Status');
  let meetingLink;
  if (b.meeting_link !== undefined && b.meeting_link !== null && b.meeting_link !== '') {
    meetingLink = v.optionalString(b.meeting_link, 'Meeting link', { max: 500 });
    if (!/^https:\/\//i.test(meetingLink)) throw v.badRequest('Meeting link must start with https://');
  }
  updateRow('consultations', req.params.id, { status, meeting_link: meetingLink }, { touch: true, label: 'Consultation' });
  res.json({ message: 'Consultation updated' });
});

// ============= ANALYTICS =============
router.get('/analytics', (req, res) => {
  const days = Math.min(365, Math.max(1, Number.parseInt(req.query.days, 10) || 30));
  const since = `-${days} days`;

  res.json({
    days,
    eventCounts: db.prepare(`
      SELECT event_type, COUNT(*) AS count, DATE(created_at) AS date
      FROM analytics WHERE created_at > datetime('now', ?)
      GROUP BY event_type, DATE(created_at) ORDER BY date DESC
    `).all(since),
    topSymptoms: db.prepare(`
      SELECT symptoms, COUNT(*) AS count FROM symptom_history
      WHERE created_at > datetime('now', ?)
      GROUP BY symptoms ORDER BY count DESC LIMIT 20
    `).all(since),
    dailyUsers: db.prepare(`
      SELECT DATE(created_at) AS date, COUNT(*) AS count FROM users
      WHERE created_at > datetime('now', ?)
      GROUP BY DATE(created_at) ORDER BY date
    `).all(since),
  });
});

// ============= FIRST AID =============
const URGENCIES = ['low', 'moderate', 'high', 'critical'];
const urgencyInput = (value) => (typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : undefined);

router.get('/first-aid', (req, res) => {
  const guides = db.prepare('SELECT * FROM first_aid_guides ORDER BY created_at DESC').all().map((g) => ({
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
  const title = v.requiredString(b.title, 'Title', { max: 120 });
  const id = v.slugify(title);
  if (!id) throw v.badRequest('Title must contain letters or numbers');
  if (db.prepare('SELECT 1 FROM first_aid_guides WHERE id = ?').get(id)) {
    throw v.conflict('A guide with this title already exists');
  }
  const steps = v.stringList(b.steps, 'Steps', { maxItems: 40, maxLength: 600 }) || [];
  const translations = await translateObject({ title, steps: steps.join('|') });

  insertOrConflict(() => db.prepare(`
    INSERT INTO first_aid_guides (id, title, title_bn, icon, urgency, steps, translations)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, title,
    v.optionalString(b.title_bn, 'Title (BN)', { max: 120 }) || null,
    v.optionalString(b.icon, 'Icon', { max: 16 }) || null,
    v.optionalOneOf(urgencyInput(b.urgency), URGENCIES, 'Urgency') || 'moderate',
    JSON.stringify(steps), JSON.stringify(translations),
  ), 'A guide with this title already exists');

  res.status(201).json({ message: 'First aid guide created', id });
});

router.put('/first-aid/:id', (req, res) => {
  const b = req.body || {};
  updateRow('first_aid_guides', req.params.id, {
    title: b.title === undefined ? undefined : v.requiredString(b.title, 'Title', { max: 120 }),
    title_bn: v.optionalString(b.title_bn, 'Title (BN)', { max: 120 }),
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
