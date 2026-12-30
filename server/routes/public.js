/* =============================================
   VEDA - Public API Routes (content, symptom log, consultations)
   ============================================= */
import crypto from 'crypto';
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db, { parseJson } from '../db.js';
import { authenticate, isDoctor, optionalAuthenticate } from '../middleware/auth.js';
import { noStore, rateLimit } from '../middleware/security.js';
import { addDevice, alertAdmins, alertDoctor, alertKey, alertPatient } from '../utils/alerts.js';
import { LATE_MS, closeLapsed } from '../utils/bookings.js';
import * as v from '../utils/validate.js';
// Shared with the web app: antibiotics are listed without doses (prescription only), and when a doctor can be booked.
import { redactAntibioticDoses } from '../../src/features/conditions/prescriptionOnly.js';
import { bmdcNumber } from '../../src/features/doctors/application.js';
import { DOCTOR_TYPE_IDS } from '../../src/features/doctors/doctorTypes.js';
import { OPEN_STATUSES, isDoctorSlot, parseDays, parseHours } from '../../src/features/doctors/schedule.js';

const router = Router();

// Signed-in people are counted one by one, because many visitors can arrive through one shared address.
const writeLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, keyGenerator: (req) => req.user?.id || req.ip });
const bookingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.user?.id || req.ip,
  message: 'You have made several bookings in a short time. Please try again later.',
});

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

const parseGuide = (g) => ({
  ...g,
  steps: parseJson(g.steps, []),
  steps_bn: parseJson(g.steps_bn, []),
  steps_hi: parseJson(g.steps_hi, []),
  translations: parseJson(g.translations, null),
});

// GET /api/public/conditions
router.get('/conditions', async (req, res) => {
  const rows = await db.prepare('SELECT * FROM conditions WHERE is_active = 1 ORDER BY name').all();
  res.json({ conditions: rows.map(parseCondition) });
});

// GET /api/public/protocols?condition=&age_group=
router.get('/protocols', async (req, res) => {
  const condition = typeof req.query.condition === 'string' ? req.query.condition.trim().slice(0, 100) : '';
  const ageGroup = typeof req.query.age_group === 'string' ? req.query.age_group : '';

  let sql = 'SELECT * FROM treatment_protocols WHERE 1=1';
  const params = [];
  if (condition) {
    const escaped = condition.replace(/[\\%_]/g, (ch) => `\\${ch}`);
    sql += " AND (condition_en LIKE ? ESCAPE '\\' OR condition_bn LIKE ? ESCAPE '\\')";
    params.push(`%${escaped}%`, `%${escaped}%`);
  }
  if (ageGroup) {
    sql += ' AND age_group = ?';
    params.push(ageGroup);
  }
  sql += ' ORDER BY photo_num ASC';

  const protocols = (await db.prepare(sql).all(...params)).map((p) => ({
    ...p,
    medicines: redactAntibioticDoses(parseJson(p.medicines_json, [])),
  }));
  res.json({ protocols });
});

// GET /api/public/symptoms
router.get('/symptoms', async (req, res) => {
  const symptoms = (await db.prepare('SELECT * FROM symptoms WHERE is_active = 1 ORDER BY label').all())
    .map((s) => ({ ...s, translations: parseJson(s.translations, null) }));
  res.json({ symptoms });
});

// GET /api/public/first-aid
router.get('/first-aid', async (req, res) => {
  const guides = await db.prepare('SELECT * FROM first_aid_guides WHERE is_active = 1 ORDER BY title').all();
  res.json({ guides: guides.map(parseGuide) });
});

// GET /api/public/doctors
router.get('/doctors', async (req, res) => {
  const doctors = await db.prepare(`
    SELECT id, name, specialization, qualification, experience_years, bio,
      consultation_fee, available_days, available_hours, doctor_type, bmdc_number, rating, total_consultations
    FROM doctors WHERE is_active = 1 AND (approval IS NULL OR approval = 'approved')
    ORDER BY rating DESC, name ASC
  `).all();
  res.json({ doctors });
});

// GET /api/public/subscription-plans
router.get('/subscription-plans', async (req, res) => {
  const plans = (await db.prepare('SELECT * FROM subscription_plans WHERE is_active = 1 ORDER BY price').all())
    .map((p) => ({ ...p, features: parseJson(p.features, []) }));
  res.json({ plans });
});

const CLIENT_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;

// POST /api/public/symptom-check — log a check (anonymous or signed in).
// `saved: true` puts a check the person has already seen into their history; it was counted when they saw it.
router.post('/symptom-check', optionalAuthenticate, writeLimiter, async (req, res) => {
  const body = req.body || {};
  const symptoms = v.stringList(body.symptoms, 'Symptoms', { maxItems: 100, maxLength: 200, required: true });
  const matched = v.stringList(body.matched_conditions, 'Matched conditions', { maxItems: 20, maxLength: 200 }) || [];
  const followUp = v.jsonBlob(body.follow_up_answers ?? {}, 'Follow-up answers', { maxBytes: 4096 });
  const saved = body.saved === true;
  const sessionId = saved ? 'saved' : typeof body.session_id === 'string' ? body.session_id.slice(0, 64) : uuidv4();

  // A phone on a weak connection may not hear that its check was saved, and sends it again. The check's own name on
  // that phone (client_id) makes the same line both times, so the history holds it once.
  const sameCheck = saved && req.user && typeof body.client_id === 'string' && CLIENT_ID_RE.test(body.client_id);
  const id = sameCheck
    ? crypto.createHash('sha256').update(`${req.user.id}:${body.client_id}`).digest('hex').slice(0, 36)
    : uuidv4();
  await db.prepare(`
    INSERT INTO symptom_history (id, user_id, session_id, symptoms, matched_conditions, follow_up_answers)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING
  `).run(id, req.user?.id || null, sessionId, JSON.stringify(symptoms), JSON.stringify(matched), followUp);

  if (!saved) {
    await db.prepare('INSERT INTO analytics (event_type, event_data, session_id) VALUES (?, ?, ?)')
      .run('symptom_check', JSON.stringify({ symptom_count: symptoms.length }), sessionId);
  }

  res.status(201).json({ message: 'Check logged', id });
});

// POST /api/public/analytics — lightweight frontend event tracking
const EVENT_TYPE_RE = /^[a-z0-9_.:-]{1,60}$/i;
router.post('/analytics', writeLimiter, async (req, res) => {
  const body = req.body || {};
  if (typeof body.event_type !== 'string' || !EVENT_TYPE_RE.test(body.event_type)) {
    throw v.badRequest('Invalid event type');
  }
  const data = v.jsonBlob(body.event_data, 'Event data', { maxBytes: 2048 });
  const sessionId = typeof body.session_id === 'string' ? body.session_id.slice(0, 64) : null;
  await db.prepare('INSERT INTO analytics (event_type, event_data, session_id) VALUES (?, ?, ?)')
    .run(body.event_type, data, sessionId);
  res.status(201).json({ message: 'Event tracked' });
});

// ============= Signed-in routes =============

// POST /api/public/consultations — request a consultation
const OPEN = OPEN_STATUSES.map((status) => `'${status}'`).join(', ');

// ============= A DOCTOR'S OWN REQUEST TO JOIN =============
// Someone with an ordinary account asks to be listed as a doctor. The request is a row in `doctors` that is never
// listed (is_active 0, approval 'pending') until an admin has checked it; see PUT /admin/doctors/:id/approval.
const requestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 12, // room to correct a few mistakes, since a refused attempt counts as well
  keyGenerator: (req) => req.user?.id || req.ip,
  message: 'You have sent several requests in a short time. Please try again later.',
});
const REQUEST_FIELDS = 'name, doctor_type, bmdc_number, qualification, experience_years, consultation_fee, available_days, available_hours, bio';

// GET /api/public/doctor-request — the signed-in person's own request, or null
router.get('/doctor-request', authenticate, noStore, async (req, res) => {
  const row = await db.prepare(`SELECT ${REQUEST_FIELDS}, approval, approval_note, applied_at FROM doctors WHERE user_id = ?`).get(req.user.id);
  if (!row) { res.json({ request: null }); return; }
  const { approval, approval_note: note, applied_at: sentAt, ...answers } = row;
  // A doctor the admin added has no request of their own: they count as accepted.
  res.json({ request: { ...answers, status: approval || 'approved', note: approval === 'rejected' ? note || '' : '', sent_at: sentAt } });
});

// POST /api/public/doctor-request — ask to be listed as a doctor; after a "no", ask again
router.post('/doctor-request', authenticate, requestLimiter, async (req, res) => {
  if (req.user.role !== 'user') throw v.conflict('This account is already a doctor or an admin');
  const b = req.body || {};
  const number = bmdcNumber(b.bmdc_number);
  if (!number) throw v.badRequest('Enter your BMDC registration number, such as A-12345');
  const days = parseDays(b.available_days);
  if (!days) throw v.badRequest('Choose the days you see patients');
  const hours = parseHours(b.available_hours);
  if (!hours) throw v.badRequest('Choose a start and an end time, with the end after the start');
  const answers = [
    v.personName(b.name, { max: 120 }),
    v.oneOf(b.doctor_type, DOCTOR_TYPE_IDS, 'Kind of doctor'),
    number,
    v.requiredString(b.qualification, 'Qualification', { max: 200 }),
    v.optionalNumber(b.experience_years, 'Experience', { min: 0, max: 70, integer: true }) ?? null,
    v.optionalNumber(b.consultation_fee, 'Fee', { min: 0, max: 100000 }) ?? 0,
    days.join(','),
    `${hours.from}-${hours.to}`,
    v.optionalString(b.bio, 'About you', { max: 2000 }) || null,
  ];

  const mine = await db.prepare('SELECT id, approval FROM doctors WHERE user_id = ?').get(req.user.id);
  if (mine?.approval === 'pending') throw v.conflict('Your request is already waiting for approval');
  if (mine && mine.approval !== 'rejected') throw v.conflict('This account already has a doctor profile');
  if (mine) {
    await db.prepare(`
      UPDATE doctors SET ${REQUEST_FIELDS.split(', ').map((field) => `${field} = ?`).join(', ')},
        approval = 'pending', approval_note = NULL, applied_at = datetime('now'), is_active = 0
      WHERE id = ?
    `).run(...answers, mine.id);
  } else {
    await db.prepare(`
      INSERT INTO doctors (id, user_id, ${REQUEST_FIELDS}, approval, applied_at, is_active)
      VALUES (?, ?, ${answers.map(() => '?').join(', ')}, 'pending', datetime('now'), 0)
    `).run(uuidv4(), req.user.id, ...answers);
  }
  res.status(201).json({ message: 'Request sent' });
});

// GET /api/public/doctors/:id/taken — the times that can no longer be booked (no names)
router.get('/doctors/:id/taken', noStore, async (req, res) => {
  const rows = await db.prepare(`
    SELECT scheduled_at FROM consultations WHERE doctor_id = ? AND status IN (${OPEN}) AND scheduled_at > ?
  `).all(req.params.id, new Date().toISOString());
  res.json({ taken: rows.map((r) => r.scheduled_at) });
});

/** The doctor, when they are listed and see patients at that time. */
async function doctorFor(id, scheduledAt) {
  const doctor = await db.prepare('SELECT id, user_id, available_days, available_hours, consultation_fee FROM doctors WHERE id = ? AND is_active = 1').get(id);
  if (!doctor) throw v.notFound('This doctor is not available');
  if (!isDoctorSlot(doctor, new Date(scheduledAt))) throw v.badRequest('The doctor does not see patients at that time. Please choose another time.');
  return doctor;
}

router.post('/consultations', authenticate, bookingLimiter, async (req, res) => {
  const body = req.body || {};
  const doctorId = v.requiredString(body.doctor_id, 'Doctor', { max: 64 });
  const scheduledAt = v.futureDate(body.scheduled_at, 'Date and time');
  const notes = v.optionalString(body.notes, 'Notes', { max: 1000 }) || null;
  // The member of the family it is for: the doctor has to know who the patient is. Empty: the person whose account it is.
  const forName = v.optionalString(body.for_name, 'Patient', { max: 80 }) || null;

  const doctor = await doctorFor(doctorId, scheduledAt);
  if (doctor.user_id === req.user.id) throw v.badRequest('You cannot book a visit with yourself');

  const id = uuidv4();
  const meetingLink = `https://meet.jit.si/veda-${uuidv4().replace(/-/g, '')}`;
  // One statement, so two people (or one person tapping twice) can never get the same time with a doctor.
  const { changes } = await db.prepare(`
    INSERT INTO consultations (id, user_id, doctor_id, scheduled_at, notes, for_name, fee, meeting_link)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (
      SELECT 1 FROM consultations WHERE doctor_id = ? AND scheduled_at = ? AND status IN (${OPEN})
    )
  `).run(id, req.user.id, doctorId, scheduledAt, notes, forName, doctor.consultation_fee || 0, meetingLink, doctorId, scheduledAt);
  if (!changes) {
    const mine = await db.prepare(`
      SELECT 1 FROM consultations WHERE user_id = ? AND doctor_id = ? AND scheduled_at = ? AND status IN (${OPEN})
    `).get(req.user.id, doctorId, scheduledAt);
    throw v.conflict(mine ? 'You already have a booking with this doctor at that time' : 'That time has just been taken. Please choose another time.');
  }

  await db.prepare('INSERT INTO analytics (event_type, event_data, user_id) VALUES (?, ?, ?)')
    .run('consultation_booked', JSON.stringify({ doctor_id: doctorId }), req.user.id);
  // The doctor can answer it themself (PUT /consultations/:id/answer below); the admin can as well.
  await Promise.all([alertAdmins(), alertDoctor(doctorId)]);

  // The video link is only shared once the doctor or the clinic confirms (see /consultations/my).
  res.status(201).json({ message: 'Consultation requested', id });
});

// GET /api/public/consultations/my — the person's own bookings and, for a doctor, the ones patients made with them
router.get('/consultations/my', authenticate, noStore, async (req, res) => {
  const me = req.user.id;
  await closeLapsed();
  const rows = await db.prepare(`
    SELECT c.id, c.user_id, c.doctor_id, c.status, c.closed_by, c.scheduled_at, c.duration_minutes, c.notes, c.prescription,
      c.for_name, COALESCE(c.fee, d.consultation_fee) AS fee,
      CASE WHEN c.status IN ('confirmed', 'in_progress') THEN c.meeting_link END AS meeting_link,
      c.created_at, c.updated_at, d.name AS doctor_name, d.specialization, p.name AS patient_name
    FROM consultations c
    LEFT JOIN doctors d ON c.doctor_id = d.id
    LEFT JOIN users p ON c.user_id = p.id
    WHERE c.user_id = ? OR c.doctor_id IN (SELECT id FROM doctors WHERE user_id = ?)
    ORDER BY c.scheduled_at DESC
  `).all(me, isDoctor(req.user) ? me : null);
  const consultations = rows.map(({ user_id: bookedBy, patient_name: patient, ...c }) => (
    bookedBy === me ? { ...c, as_doctor: false } : { ...c, as_doctor: true, patient_name: c.for_name || patient, booked_by: c.for_name ? patient : null }
  ));
  res.json({ consultations });
});

// PUT /api/public/consultations/:id/cancel
router.put('/consultations/:id/cancel', authenticate, async (req, res) => {
  const row = await db.prepare('SELECT status, doctor_id FROM consultations WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) throw v.notFound('Consultation not found');
  if (!['pending', 'confirmed'].includes(row.status)) {
    throw v.badRequest('Only upcoming consultations can be cancelled');
  }
  await db.prepare(`UPDATE consultations SET status = 'cancelled', closed_by = 'patient', updated_at = datetime('now') WHERE id = ?`).run(req.params.id);
  await alertDoctor(row.doctor_id);
  res.json({ message: 'Consultation cancelled' });
});

// PUT /api/public/consultations/:id/time — the patient asks for another time with the same doctor, who then answers again
router.put('/consultations/:id/time', authenticate, bookingLimiter, async (req, res) => {
  const scheduledAt = v.futureDate(req.body?.scheduled_at, 'Date and time');
  const row = await db.prepare('SELECT status, doctor_id, scheduled_at FROM consultations WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) throw v.notFound('Consultation not found');
  if (!['pending', 'confirmed'].includes(row.status) || Date.parse(row.scheduled_at) < Date.now() - LATE_MS) {
    throw v.badRequest('Only upcoming consultations can be moved');
  }
  await doctorFor(row.doctor_id, scheduledAt);
  // One statement again: the new time is taken and the old one given back together, or neither.
  const { changes } = await db.prepare(`
    UPDATE consultations SET scheduled_at = ?, status = 'pending', updated_at = datetime('now')
    WHERE id = ? AND status = ? AND NOT EXISTS (
      SELECT 1 FROM consultations other WHERE other.doctor_id = ? AND other.scheduled_at = ? AND other.status IN (${OPEN})
    )
  `).run(scheduledAt, req.params.id, row.status, row.doctor_id, scheduledAt);
  if (!changes) throw v.conflict('That time has just been taken. Please choose another time.');
  await Promise.all([alertAdmins(), alertDoctor(row.doctor_id)]);
  res.json({ message: 'Consultation moved' });
});

// PUT /api/public/consultations/:id/answer — the doctor a visit was booked with accepts it, calls it off, or says it is over
const ANSWERS = {
  confirm: { from: ['pending'], to: 'confirmed' },
  cancel: { from: ['pending', 'confirmed'], to: 'cancelled' },
  complete: { from: ['confirmed', 'in_progress'], to: 'completed' },
};
router.put('/consultations/:id/answer', authenticate, async (req, res) => {
  const step = Object.hasOwn(ANSWERS, req.body?.answer ?? '') ? ANSWERS[req.body.answer] : null;
  if (!step) throw v.badRequest('Answer must be one of: confirm, cancel, complete');
  // Only the doctor it was booked with, and only while they are a doctor: a patient or another doctor finds nothing here.
  const row = isDoctor(req.user) ? await db.prepare(`
    SELECT c.status, c.user_id, c.scheduled_at FROM consultations c
    JOIN doctors d ON d.id = c.doctor_id
    WHERE c.id = ? AND d.user_id = ?
  `).get(req.params.id, req.user.id) : null;
  if (!row) throw v.notFound('Consultation not found');
  if (!step.from.includes(row.status)) throw v.badRequest('This booking can no longer be changed that way');
  if (step.to === 'confirmed' && Date.parse(row.scheduled_at) < Date.now() - LATE_MS) throw v.badRequest('The time of this visit has passed');
  // A visit is over only once it has begun: closing tomorrow's visit today would offer its time to someone else.
  if (step.to === 'completed' && Date.parse(row.scheduled_at) > Date.now()) throw v.badRequest('This visit has not started yet');
  // The status is checked again in the same statement, so the doctor and the admin answering at once cannot both go through.
  // A "no" to a booking that was still waiting is a decline; calling off one already accepted is the doctor cancelling.
  const closedBy = step.to === 'cancelled' ? (row.status === 'pending' ? 'doctor_declined' : 'doctor') : null;
  const { changes } = await db.prepare(`
    UPDATE consultations SET status = ?, closed_by = ?, updated_at = datetime('now') WHERE id = ? AND status = ?
  `).run(step.to, closedBy, req.params.id, row.status);
  if (!changes) throw v.conflict('This booking has just been changed. Please look again.');
  if (step.to !== 'completed') await alertPatient(row.user_id);
  res.json({ message: 'Consultation updated', status: step.to });
});

// GET /api/public/alerts — what a browser needs to receive booking alerts
router.get('/alerts', authenticate, noStore, (req, res) => {
  res.json({ key: alertKey() });
});

// POST /api/public/alerts — send booking alerts to this device from now on
router.post('/alerts', authenticate, writeLimiter, async (req, res) => {
  await addDevice(req.user.id, v.requiredString(req.body?.endpoint, 'Device address', { max: 1000 }));
  res.status(201).json({ message: 'Alerts are on for this device' });
});

// GET /api/public/history — the signed-in user's symptom checks
router.get('/history', authenticate, noStore, async (req, res) => {
  const rows = await db.prepare(`
    SELECT * FROM symptom_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 50
  `).all(req.user.id);
  const history = rows.map((h) => ({
    ...h,
    symptoms: parseJson(h.symptoms, []),
    matched_conditions: parseJson(h.matched_conditions, []),
    follow_up_answers: parseJson(h.follow_up_answers, {}),
  }));
  res.json({ history });
});

// DELETE /api/public/history — clear the signed-in user's symptom checks
router.delete('/history', authenticate, async (req, res) => {
  const { changes } = await db.prepare('DELETE FROM symptom_history WHERE user_id = ?').run(req.user.id);
  res.json({ message: 'History cleared', deleted: changes });
});

export default router;
