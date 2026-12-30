/* A booking from both sides: the patient, the doctor and the admin, and the alerts they get. */
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { dayFromNow, slotAt, startServer } from './helpers.js';
import { slotInstant } from '../../src/features/doctors/schedule.js';

const DOCTOR = { name: 'Dr. Amina', email: 'amina@test.local', password: 'Password#123' };

let t;
let admin;
let doctor; // { id, token, userId }

before(async () => {
  t = await startServer();
  admin = await t.adminToken();
  const { body } = await t.request('POST', '/admin/doctors', { token: admin, body: DOCTOR });
  const signIn = await t.request('POST', '/auth/login', { body: DOCTOR });
  doctor = { id: body.id, token: signIn.body.token, userId: signIn.body.user.id };
});
after(() => t.stop());

let next = 0;
const request = (patient, body) => t.request('POST', '/public/consultations', { token: patient.token, body });
async function book(patient, notes) {
  next += 1;
  const res = await request(patient, { doctor_id: doctor.id, scheduled_at: slotAt(next), notes });
  assert.equal(res.status, 201);
  return res.body.id;
}
const setStatus = (id, status) => t.request('PUT', `/admin/consultations/${id}/status`, { token: admin, body: { status } });
const listFor = async (token) => (await t.request('GET', '/public/consultations/my', { token })).body.consultations;

describe('the doctor', () => {
  test('sees who booked, their note and, once confirmed, the same video link as the patient', async () => {
    const patient = await t.registerUser({ name: 'Rahim Uddin' });
    const id = await book(patient, 'Fever for 3 days');

    const [waiting] = await listFor(doctor.token);
    assert.equal(waiting.id, id);
    assert.equal(waiting.as_doctor, true);
    assert.equal(waiting.patient_name, 'Rahim Uddin');
    assert.equal(waiting.notes, 'Fever for 3 days');
    assert.equal(waiting.meeting_link, null, 'no link before it is confirmed');

    await setStatus(id, 'confirmed');
    const theirs = (await listFor(doctor.token)).find((c) => c.id === id);
    const [own] = await listFor(patient.token);
    assert.match(theirs.meeting_link, /^https:\/\/meet\.jit\.si\/veda-[0-9a-f]{32}$/);
    assert.equal(theirs.meeting_link, own.meeting_link);
    assert.equal(own.as_doctor, false);
    assert.equal(own.patient_name, undefined);
  });

  test('gets no contact details, and cannot cancel for the patient', async () => {
    const patient = await t.registerUser({ phone: '+8801700000001' });
    const id = await book(patient);
    const answer = JSON.stringify(await listFor(doctor.token));
    assert.ok(!answer.includes(patient.user.email));
    assert.ok(!answer.includes('01700000001'));
    assert.ok(!answer.includes('user_id'));
    assert.equal((await t.request('PUT', `/public/consultations/${id}/cancel`, { token: doctor.token })).status, 404);
  });

  test('sees only their own bookings, and other people see none of them', async () => {
    const other = { name: 'Dr. Babul', email: 'babul@test.local', password: 'Password#123' };
    await t.request('POST', '/admin/doctors', { token: admin, body: other });
    const { body } = await t.request('POST', '/auth/login', { body: other });
    await book(await t.registerUser());
    assert.deepEqual(await listFor(body.token), []);
    assert.deepEqual(await listFor((await t.registerUser()).token), []);
    assert.deepEqual(await listFor(admin), []);
  });

  test('accepts a booking themself: the patient then has the video link, and nobody else can answer it', async () => {
    const patient = await t.registerUser();
    const id = await book(patient);
    const answer = (token, what, which = id) => t.request('PUT', `/public/consultations/${which}/answer`, { token, body: { answer: what } });

    assert.equal((await answer(undefined, 'confirm')).status, 401);
    assert.equal((await answer(patient.token, 'confirm')).status, 404, 'the patient cannot confirm their own booking');
    assert.equal((await answer((await t.registerUser()).token, 'confirm')).status, 404);
    assert.equal((await answer(admin, 'confirm')).status, 404, 'the admin answers in the admin panel, not as this doctor');
    const other = { name: 'Dr. Chameli', email: 'chameli@test.local', password: 'Password#123' };
    await t.request('POST', '/admin/doctors', { token: admin, body: other });
    assert.equal((await answer((await t.request('POST', '/auth/login', { body: other })).body.token, 'confirm')).status, 404, 'another doctor');
    for (const what of ['', 'confirmed', 'pending', 'toString', undefined]) assert.equal((await answer(doctor.token, what)).status, 400, String(what));
    assert.equal((await answer(doctor.token, 'complete')).status, 400, 'not before it was accepted');
    assert.equal((await answer(doctor.token, 'confirm', 'no-such-id')).status, 404);

    const yes = await answer(doctor.token, 'confirm');
    assert.equal(yes.status, 200);
    assert.equal(yes.body.status, 'confirmed');
    const [own] = await listFor(patient.token);
    assert.equal(own.status, 'confirmed');
    assert.match(own.meeting_link, /^https:\/\/meet\.jit\.si\/veda-/);
    assert.equal((await answer(doctor.token, 'confirm')).status, 400, 'once is enough');

    // Over only once it has begun: tomorrow's visit closed today would offer its time to someone else.
    const early = await answer(doctor.token, 'complete');
    assert.equal(early.status, 400);
    assert.equal(early.body.error, 'This visit has not started yet');
    assert.equal((await listFor(patient.token))[0].status, 'confirmed');
    await t.db.prepare('UPDATE consultations SET scheduled_at = ? WHERE id = ?').run(new Date(Date.now() - 60 * 1000).toISOString(), id);
    assert.equal((await answer(doctor.token, 'complete')).status, 200);
    assert.equal((await listFor(patient.token))[0].status, 'completed');
    for (const what of ['confirm', 'cancel', 'complete']) assert.equal((await answer(doctor.token, what)).status, 400, `closed: ${what}`);
  });

  test('declines a booking or calls off an accepted one, and that time is free again', async () => {
    const patient = await t.registerUser();
    const taken = async () => (await t.request('GET', `/public/doctors/${doctor.id}/taken`)).body.taken;
    const answer = (id, what) => t.request('PUT', `/public/consultations/${id}/answer`, { token: doctor.token, body: { answer: what } });

    const declined = await book(patient);
    const when = (await listFor(patient.token)).find((c) => c.id === declined).scheduled_at;
    assert.ok((await taken()).includes(when));
    assert.equal((await answer(declined, 'cancel')).status, 200);
    assert.equal((await listFor(patient.token)).find((c) => c.id === declined).status, 'cancelled');
    assert.ok(!(await taken()).includes(when));

    const accepted = await book(patient);
    assert.equal((await answer(accepted, 'confirm')).status, 200);
    assert.equal((await answer(accepted, 'cancel')).status, 200);
    const row = (await listFor(patient.token)).find((c) => c.id === accepted);
    assert.deepEqual([row.status, row.meeting_link], ['cancelled', null]);
  });

  test('cannot accept a visit whose time has long passed, or answer once the role is taken away', async () => {
    const patient = await t.registerUser();
    const answer = (id, what) => t.request('PUT', `/public/consultations/${id}/answer`, { token: doctor.token, body: { answer: what } });
    const late = await book(patient);
    await t.db.prepare('UPDATE consultations SET scheduled_at = ? WHERE id = ?').run(new Date(Date.now() - 3 * 3600 * 1000).toISOString(), late);
    const no = await answer(late, 'confirm');
    assert.equal(no.status, 400);
    assert.match(no.body.error, /has passed/);
    assert.equal((await answer(late, 'cancel')).status, 200, 'it can still be cleared away');

    const id = await book(patient);
    await t.request('PUT', `/admin/users/${doctor.userId}/role`, { token: admin, body: { role: 'user' } });
    assert.equal((await answer(id, 'confirm')).status, 404);
    // The visit went with the role: the patient is not left waiting for someone who can no longer see it.
    const gone = (await listFor(patient.token)).find((c) => c.id === id);
    assert.deepEqual([gone.status, gone.closed_by], ['cancelled', 'doctor_left']);
    await t.request('PUT', `/admin/users/${doctor.userId}/role`, { token: admin, body: { role: 'doctor' } });
    assert.equal((await answer(id, 'confirm')).status, 400, 'it stays called off');
    assert.equal((await answer(await book(patient), 'confirm')).status, 200, 'a new booking is answered as before');
  });

  test('loses the list when the admin takes the doctor role away', async () => {
    assert.ok((await listFor(doctor.token)).length > 0);
    await t.request('PUT', `/admin/users/${doctor.userId}/role`, { token: admin, body: { role: 'user' } });
    assert.deepEqual(await listFor(doctor.token), []);
    await t.request('PUT', `/admin/users/${doctor.userId}/role`, { token: admin, body: { role: 'doctor' } });
    assert.ok((await listFor(doctor.token)).length > 0);
  });
});

describe('how a booking ends', () => {
  const answer = (id, what, token = doctor.token) => t.request('PUT', `/public/consultations/${id}/answer`, { token, body: { answer: what } });
  const rowFor = async (token, id) => (await listFor(token)).find((c) => c.id === id);
  const moveTo = (id, hoursAgo) => t.db.prepare('UPDATE consultations SET scheduled_at = ? WHERE id = ?').run(new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString(), id);

  test('the patient and the doctor both read who called it off', async () => {
    const patient = await t.registerUser();
    const own = await book(patient);
    await t.request('PUT', `/public/consultations/${own}/cancel`, { token: patient.token });
    const declined = await book(patient);
    await answer(declined, 'cancel');
    const calledOff = await book(patient);
    await answer(calledOff, 'confirm');
    await answer(calledOff, 'cancel');
    const byClinic = await book(patient);
    await setStatus(byClinic, 'cancelled');
    const kept = await book(patient);
    await answer(kept, 'confirm');
    const said = Object.fromEntries((await listFor(patient.token)).map((c) => [c.id, c.closed_by]));
    assert.deepEqual([said[own], said[declined], said[calledOff], said[byClinic], said[kept]], ['patient', 'doctor_declined', 'doctor', 'clinic', null]);
    assert.equal((await rowFor(doctor.token, own)).closed_by, 'patient', 'the doctor reads it too');
    await answer(kept, 'cancel');
  });

  test('a booking nobody answered by its time is called off, and no longer counts as waiting', async () => {
    const patient = await t.registerUser();
    const waitingNow = async () => (await t.request('GET', '/admin/consultations/pending', { token: admin })).body.pending;
    const before = await waitingNow();
    const id = await book(patient);
    assert.equal(await waitingNow(), before + 1);
    await moveTo(id, 3);
    assert.equal(await waitingNow(), before, 'the admin\'s number of new bookings no longer has it');
    const row = await rowFor(patient.token, id);
    assert.deepEqual([row.status, row.closed_by], ['cancelled', 'unanswered']);
    // One that is only a little late still waits: the doctor may accept it for two hours.
    const late = await book(patient);
    await moveTo(late, 1);
    assert.equal((await rowFor(patient.token, late)).status, 'pending');
    assert.equal((await answer(late, 'confirm')).status, 200);
    await answer(late, 'cancel');
  });

  test('a confirmed visit is taken to be over a day after its start', async () => {
    const patient = await t.registerUser();
    const id = await book(patient);
    await answer(id, 'confirm');
    await moveTo(id, 3);
    assert.equal((await rowFor(patient.token, id)).status, 'confirmed', 'three hours later it may still be going on');
    await moveTo(id, 25);
    const row = await rowFor(patient.token, id);
    assert.deepEqual([row.status, row.closed_by, row.meeting_link], ['completed', null, null]);
  });

  test('a doctor who deletes their account takes their open visits along, and the patient reads why', async () => {
    const leaving = { name: 'Dr. Leaving', email: 'leaving@test.local', password: 'Password#123' };
    const made = await t.request('POST', '/admin/doctors', { token: admin, body: leaving });
    const signIn = await t.request('POST', '/auth/login', { body: leaving });
    const patient = await t.registerUser();
    const accepted = await request(patient, { doctor_id: made.body.id, scheduled_at: slotAt(1) });
    assert.equal((await answer(accepted.body.id, 'confirm', signIn.body.token)).status, 200);
    const waiting = await request(patient, { doctor_id: made.body.id, scheduled_at: slotAt(2) });
    const over = await request(patient, { doctor_id: made.body.id, scheduled_at: slotAt(3) });
    await t.request('PUT', `/public/consultations/${over.body.id}/cancel`, { token: patient.token });
    assert.equal((await t.request('DELETE', '/auth/account', { token: signIn.body.token, body: { password: leaving.password } })).status, 200);
    const rows = await listFor(patient.token);
    for (const id of [accepted.body.id, waiting.body.id]) {
      const row = rows.find((c) => c.id === id);
      assert.deepEqual([row.status, row.closed_by, row.meeting_link, row.doctor_name], ['cancelled', 'doctor_left', null, 'Dr. Leaving']);
    }
    assert.equal(rows.find((c) => c.id === over.body.id).closed_by, 'patient', 'what was already over keeps its own reason');
  });

  test('the admin cannot list a doctor nobody can sign in as', async () => {
    const show = (id) => t.request('PUT', `/admin/doctors/${id}`, { token: admin, body: { is_active: true } });
    const listed = async (name) => (await t.request('GET', '/public/doctors')).body.doctors.some((d) => d.name === name);
    const gone = { name: 'Dr. No Account', email: 'noaccount@test.local', password: 'Password#123' };
    const made = await t.request('POST', '/admin/doctors', { token: admin, body: gone });
    const signIn = await t.request('POST', '/auth/login', { body: gone });
    await t.request('DELETE', '/auth/account', { token: signIn.body.token, body: { password: gone.password } });
    const no = await show(made.body.id);
    assert.equal(no.status, 409);
    assert.match(no.body.error, /account was deleted/);
    assert.equal(await listed('Dr. No Account'), false);
    const row = (await t.request('GET', '/admin/doctors', { token: admin })).body.doctors.find((d) => d.id === made.body.id);
    assert.deepEqual([row.account_role, row.email], [null, null]);

    const back = { name: 'Dr. Was Doctor', email: 'wasdoctor@test.local', password: 'Password#123' };
    const second = await t.request('POST', '/admin/doctors', { token: admin, body: back });
    const account = (await t.request('POST', '/auth/login', { body: back })).body.user;
    await t.request('PUT', `/admin/users/${account.id}/role`, { token: admin, body: { role: 'user' } });
    const refused = await show(second.body.id);
    assert.equal(refused.status, 409);
    assert.match(refused.body.error, /under Users/);
    assert.equal(await listed('Dr. Was Doctor'), false);
    await t.request('PUT', `/admin/users/${account.id}/role`, { token: admin, body: { role: 'doctor' } });
    assert.equal(await listed('Dr. Was Doctor'), true, 'making them a doctor again lists them');
    assert.equal((await t.request('PUT', `/admin/doctors/${second.body.id}`, { token: admin, body: { is_active: false } })).status, 200);
    assert.equal((await show(second.body.id)).status, 200, 'a doctor with a doctor\'s account is hidden and shown as before');
  });
});

describe('times', () => {
  const taken = async (id = doctor.id) => (await t.request('GET', `/public/doctors/${id}/taken`)).body.taken;

  test('a time belongs to one patient; it is free again once that booking is called off', async () => {
    const [first, second] = [await t.registerUser(), await t.registerUser()];
    const body = { doctor_id: doctor.id, scheduled_at: slotAt(200) };
    const mine = await request(first, body);
    assert.equal(mine.status, 201);
    assert.ok((await taken()).includes(body.scheduled_at));

    const theirs = await request(second, body);
    assert.equal(theirs.status, 409);
    assert.match(theirs.body.error, /just been taken/);
    assert.match((await request(first, body)).body.error, /already have a booking/);

    await t.request('PUT', `/public/consultations/${mine.body.id}/cancel`, { token: first.token });
    assert.ok(!(await taken()).includes(body.scheduled_at));
    assert.equal((await request(second, body)).status, 201);
  });

  test('two people asking for one time at the same moment: one gets it', async () => {
    const people = await Promise.all([1, 2, 3].map(() => t.registerUser()));
    const body = { doctor_id: doctor.id, scheduled_at: slotAt(201) };
    const answers = await Promise.all(people.map((p) => request(p, body)));
    assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409]);
  });

  test('a doctor with set days and hours is booked only inside them, and never by themself', async () => {
    const evening = { name: 'Dr. Evening', email: 'evening@test.local', password: 'Password#123', available_days: 'sat, sun,mon,tue,wed,thu', available_hours: '18:00-21:00' };
    const made = await t.request('POST', '/admin/doctors', { token: admin, body: evening });
    assert.equal(made.status, 201);
    const listed = (await t.request('GET', '/public/doctors')).body.doctors.find((d) => d.id === made.body.id);
    assert.deepEqual([listed.available_days, listed.available_hours], ['sat,sun,mon,tue,wed,thu', '18:00-21:00']);

    const days = Array.from({ length: 7 }, (_, i) => dayFromNow(i + 1));
    const friday = days.find((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 5);
    const open = days.find((d) => d !== friday);
    const patient = await t.registerUser();
    const at = (day, time) => request(patient, { doctor_id: made.body.id, scheduled_at: slotInstant(day, time).toISOString() });

    assert.equal((await at(friday, '18:30')).status, 400, 'closed on Friday');
    assert.equal((await at(open, '10:00')).status, 400, 'not in the morning');
    assert.equal((await at(open, '21:00')).status, 400, 'the last visit starts at 20:30');
    assert.equal((await request(patient, { doctor_id: made.body.id, scheduled_at: new Date(slotInstant(open, '18:30').getTime() + 7 * 60000).toISOString() })).status, 400);
    assert.equal((await at(open, '18:30')).status, 201);

    const self = (await t.request('POST', '/auth/login', { body: evening })).body.token;
    const own = await t.request('POST', '/public/consultations', { token: self, body: { doctor_id: made.body.id, scheduled_at: slotInstant(open, '19:00').toISOString() } });
    assert.equal(own.status, 400);
    assert.match(own.body.error, /yourself/);
  });

  test('the admin can only save real days and hours, and can clear them', async () => {
    const put = (body) => t.request('PUT', `/admin/doctors/${doctor.id}`, { token: admin, body });
    for (const body of [{ available_days: 'funday' }, { available_days: 'Sat–Thu' }, { available_hours: '9-5' }, { available_hours: '18:00-17:00' }, { available_hours: '09:15-10:00' }]) {
      assert.equal((await put(body)).status, 400, JSON.stringify(body));
    }
    assert.equal((await put({ available_days: 'fri,sat', available_hours: '09:00-12:00' })).status, 200);
    const row = () => t.db.prepare('SELECT available_days, available_hours FROM doctors WHERE id = ?').get(doctor.id);
    assert.deepEqual({ ...(await row()) }, { available_days: 'sat,fri', available_hours: '09:00-12:00' });
    assert.equal((await put({ available_days: '', available_hours: '' })).status, 200);
    assert.deepEqual({ ...(await row()) }, { available_days: null, available_hours: null });
  });
});

describe('the admin', () => {
  test('gets the note, the link and the number waiting, with waiting bookings first', async () => {
    const pending = async () => (await t.request('GET', '/admin/consultations/pending', { token: admin })).body;
    const { pending: start } = await pending();
    const patient = await t.registerUser();
    const waiting = await book(patient, 'Back pain');
    const later = await book(patient);
    assert.equal((await pending()).pending, start + 2);
    await setStatus(later, 'confirmed');
    assert.equal((await pending()).pending, start + 1);

    const { consultations } = (await t.request('GET', '/admin/consultations', { token: admin })).body;
    const row = consultations.find((c) => c.id === waiting);
    assert.equal(row.notes, 'Back pain');
    assert.match(row.meeting_link, /^https:\/\/meet\.jit\.si\//);
    const states = consultations.map((c) => c.status === 'pending');
    assert.deepEqual(states, [...states].sort((a, b) => b - a));
    assert.equal((await t.request('GET', '/admin/consultations/pending', { token: doctor.token })).status, 403);
  });
});

describe('the admin and accounts', () => {
  test('a closed booking stays closed', async () => {
    const id = await book(await t.registerUser());
    assert.equal((await setStatus(id, 'cancelled')).status, 200);
    for (const status of ['pending', 'confirmed', 'completed']) assert.equal((await setStatus(id, status)).status, 400, status);
    assert.equal((await setStatus(id, 'cancelled')).status, 200, 'saying the same again is harmless');
    assert.equal((await setStatus('no-such-id', 'confirmed')).status, 404);
  });

  test('making someone a doctor gives them a profile; taking it away hides it', async () => {
    const person = await t.registerUser({ name: 'Nasrin Akter' });
    const listed = async () => (await t.request('GET', '/public/doctors')).body.doctors.filter((d) => d.name === 'Nasrin Akter').length;
    const role = (value) => t.request('PUT', `/admin/users/${person.user.id}/role`, { token: admin, body: { role: value } });
    assert.equal(await listed(), 0);
    await role('doctor');
    assert.equal(await listed(), 1);
    await role('user');
    assert.equal(await listed(), 0);
    await role('doctor');
    assert.equal(await listed(), 1, 'the same profile comes back, not a second one');
    await role('user');
  });

  test('the admin can set a new password for someone who forgot theirs', async () => {
    const person = await t.registerUser();
    const reset = (id, password, token = admin) => t.request('PUT', `/admin/users/${id}/password`, { token, body: { password } });
    assert.equal((await reset(person.user.id, 'short')).status, 400);
    assert.equal((await reset(person.user.id, 'NewPassword#9', person.token)).status, 403);
    assert.equal((await reset('no-such-id', 'NewPassword#9')).status, 404);
    assert.equal((await reset(person.user.id, 'NewPassword#9')).status, 200);

    assert.equal((await t.request('GET', '/auth/me', { token: person.token })).status, 401, 'signed out everywhere');
    assert.equal((await t.request('POST', '/auth/login', { body: { email: person.user.email, password: person.password } })).status, 401);
    assert.equal((await t.request('POST', '/auth/login', { body: { email: person.user.email, password: 'NewPassword#9' } })).status, 200);

    const me = (await t.request('GET', '/auth/me', { token: admin })).body.user;
    assert.equal((await reset(me.id, 'AnotherPass#9')).status, 400, 'their own goes through Privacy & settings');
  });

  test("a doctor's email and name can be corrected, but not to someone else's email", async () => {
    const made = await t.request('POST', '/admin/doctors', { token: admin, body: { name: 'Dr. Typo', email: 'tpyo@test.local', password: 'Password#123' } });
    const put = (body) => t.request('PUT', `/admin/doctors/${made.body.id}`, { token: admin, body });
    assert.equal((await put({ email: DOCTOR.email })).status, 409);
    assert.equal((await put({ email: 'not-an-email' })).status, 400);
    assert.equal((await put({ name: 'Dr. Typo Fixed', email: 'typo@test.local' })).status, 200);
    const signIn = await t.request('POST', '/auth/login', { body: { email: 'typo@test.local', password: 'Password#123' } });
    assert.equal(signIn.status, 200);
    assert.equal(signIn.body.user.name, 'Dr. Typo Fixed');
    assert.equal((await put({ is_active: false })).status, 200);
    assert.ok(!(await t.request('GET', '/public/doctors')).body.doctors.some((d) => d.id === made.body.id));
  });
});

describe('alerts', () => {
  let push;
  let pings;
  let answer;
  const at = (name) => `http://127.0.0.1:${push.address().port}/${name}`;
  const signUp = (token, endpoint) => t.request('POST', '/public/alerts', { token, body: { endpoint } });

  before(async () => {
    push = http.createServer((req, res) => {
      const body = [];
      req.on('data', (d) => body.push(d));
      req.on('end', () => {
        pings.push({ to: req.url.slice(1), method: req.method, headers: req.headers, body: Buffer.concat(body).toString() });
        res.statusCode = answer;
        res.end();
      });
    });
    await new Promise((resolve) => push.listen(0, '127.0.0.1', resolve));
    assert.equal((await signUp(admin, at('admin'))).status, 201);
    assert.equal((await signUp(doctor.token, at('doctor'))).status, 201);
  });
  beforeEach(() => { pings = []; answer = 201; });
  after(() => new Promise((resolve) => push.close(resolve)));

  const heard = () => pings.map((p) => p.to).sort();

  test('a new booking alerts the admin and the doctor; the doctor also hears when it is confirmed or called off', async () => {
    const patient = await t.registerUser({ name: 'Salma Khatun' });
    const id = await book(patient, 'Private note');
    assert.deepEqual(heard(), ['admin', 'doctor']);

    pings = [];
    await setStatus(id, 'confirmed');
    await setStatus(id, 'confirmed');
    assert.deepEqual(heard(), ['doctor'], 'confirming twice tells the doctor once');

    pings = [];
    await t.request('PUT', `/public/consultations/${id}/cancel`, { token: patient.token });
    assert.deepEqual(heard(), ['doctor']);

    const never = await book(patient);
    pings = [];
    await setStatus(never, 'cancelled');
    assert.deepEqual(heard(), ['doctor'], 'they were told it had been asked for, so they hear that it is off');

    const withdrawn = await book(patient);
    pings = [];
    await t.request('PUT', `/public/consultations/${withdrawn}/cancel`, { token: patient.token });
    assert.deepEqual(heard(), ['doctor'], 'also when the patient takes back a booking nobody had answered');
  });

  test("the doctor's own answer alerts the patient, and nobody about a visit that is simply over", async () => {
    const patient = await t.registerUser();
    assert.equal((await signUp(patient.token, at('patient'))).status, 201);
    const answer = (id, what) => t.request('PUT', `/public/consultations/${id}/answer`, { token: doctor.token, body: { answer: what } });
    const id = await book(patient);
    pings = [];
    await answer(id, 'confirm');
    assert.deepEqual(heard(), ['patient'], 'the doctor is not told what they did themself');
    pings = [];
    await t.db.prepare('UPDATE consultations SET scheduled_at = ? WHERE id = ?').run(new Date(Date.now() - 60 * 1000).toISOString(), id);
    assert.equal((await answer(id, 'complete')).status, 200);
    assert.deepEqual(heard(), []);

    const declined = await book(patient);
    pings = [];
    await answer(declined, 'cancel');
    assert.deepEqual(heard(), ['patient']);
    await t.db.prepare("DELETE FROM alert_devices WHERE endpoint LIKE '%/patient'").run();
  });

  test('a ping is signed for that push service and carries nothing about the booking', async () => {
    await book(await t.registerUser({ name: 'Salma Khatun' }), 'Private note');
    const ping = pings.find((p) => p.to === 'admin');
    assert.equal(ping.method, 'POST');
    assert.equal(ping.body, '');
    assert.equal(ping.headers.ttl, '86400');
    assert.ok(!JSON.stringify(ping).match(/Salma|Private|Amina|veda-/));

    const [, token, key] = /^vapid t=([^,]+), k=(.+)$/.exec(ping.headers.authorization);
    assert.equal(key, (await t.request('GET', '/public/alerts', { token: admin })).body.key);
    const point = Buffer.from(key, 'base64url');
    assert.equal(point.length, 65);
    const publicKey = crypto.createPublicKey({
      format: 'jwk',
      key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') },
    });
    const claims = jwt.verify(token, publicKey, { algorithms: ['ES256'], audience: new URL(at('')).origin });
    assert.match(claims.sub, /^https:\/\//);
    assert.ok(claims.exp - claims.iat <= 24 * 3600);
  });

  test('a device that switched alerts off is forgotten; a failing push service never stops a booking', async () => {
    const devices = async () => (await t.db.prepare('SELECT endpoint FROM alert_devices ORDER BY endpoint').all()).map((d) => d.endpoint);
    const patient = await t.registerUser();
    answer = 500;
    await book(patient);
    assert.equal((await devices()).length, 2, 'a passing failure keeps the device');
    answer = 410;
    await book(patient);
    assert.deepEqual(await devices(), [], 'the booking pinged the admin and the doctor, and both devices said they are gone');

    await signUp(admin, 'http://127.0.0.1:1/nobody-listens');
    await book(patient);
    await signUp(admin, at('admin'));
    await signUp(doctor.token, at('doctor'));
  });

  test('the patient hears when the clinic confirms or calls off their booking', async () => {
    const patient = await t.registerUser();
    assert.equal((await signUp(patient.token, at('patient'))).status, 201);
    const id = await book(patient);
    await setStatus(id, 'confirmed');
    await setStatus(id, 'in_progress');
    assert.deepEqual(pings.map((p) => p.to).sort(), ['admin', 'doctor', 'doctor', 'patient'], 'the doctor: once for the booking, once for the confirmation');
    pings = [];
    await setStatus(id, 'cancelled');
    assert.deepEqual(pings.map((p) => p.to), ['patient'], 'the doctor was told when it was confirmed, the visit was already under way');
    await t.db.prepare("DELETE FROM alert_devices WHERE endpoint LIKE '%/patient'").run();
  });

  test('a person keeps only their newest few devices', async () => {
    const person = await t.registerUser();
    for (let i = 1; i <= 10; i += 1) assert.equal((await signUp(person.token, at(`phone-${i}`))).status, 201);
    const kept = (await t.db.prepare('SELECT endpoint FROM alert_devices WHERE user_id = ?').all(person.user.id)).map((d) => Number(d.endpoint.split('-').pop())).sort((a, b) => a - b);
    assert.deepEqual(kept, [3, 4, 5, 6, 7, 8, 9, 10]);
    await t.db.prepare('DELETE FROM alert_devices WHERE user_id = ?').run(person.user.id);
  });

  test('a device is signed up only by someone signed in, and only at a real push service', async () => {
    assert.equal((await signUp(undefined, at('x'))).status, 401);
    assert.equal((await t.request('GET', '/public/alerts')).status, 401);
    for (const endpoint of ['https://example.com/a', 'https://fcm.googleapis.com.evil.example/a', 'http://169.254.169.254/latest', 'https://evil.example/?https://fcm.googleapis.com/', '', 7]) {
      assert.equal((await signUp(doctor.token, endpoint)).status, 400, String(endpoint));
    }
    for (const endpoint of ['https://fcm.googleapis.com/fcm/send/a:b', 'https://web.push.apple.com/QA', 'https://updates.push.services.mozilla.com/wpush/v2/g', 'https://wns2-sg2p.notify.windows.com/w/?token=B']) {
      assert.equal((await signUp(doctor.token, endpoint)).status, 201, endpoint);
    }
    await t.db.prepare("DELETE FROM alert_devices WHERE endpoint LIKE 'https://%'").run();
  });

  test('a device follows whoever signed in on it last, and goes with a deleted account', async () => {
    await signUp(doctor.token, at('shared'));
    await signUp(admin, at('shared'));
    await book(await t.registerUser());
    assert.deepEqual(pings.map((p) => p.to).sort(), ['admin', 'doctor', 'shared'], 'the shared device is the admin\'s now; the doctor still has their own');

    const gone = { name: 'Dr. Gone', email: 'gone@test.local', password: 'Password#123' };
    await t.request('POST', '/admin/doctors', { token: admin, body: gone });
    const { body } = await t.request('POST', '/auth/login', { body: gone });
    await signUp(body.token, at('gone'));
    assert.equal((await t.request('DELETE', '/auth/account', { token: body.token, body: { password: gone.password } })).status, 200);
    assert.equal(await t.db.prepare("SELECT 1 FROM alert_devices WHERE endpoint LIKE '%/gone'").get(), undefined);
  });
});

describe('whom a visit is for, what it costs, and another time for it', () => {
  const at = (id) => t.db.prepare('SELECT * FROM consultations WHERE id = ?').get(id);
  const move = (token, id, scheduledAt) => t.request('PUT', `/public/consultations/${id}/time`, { token, body: { scheduled_at: scheduledAt } });
  const answer = (id, what) => t.request('PUT', `/public/consultations/${id}/answer`, { token: doctor.token, body: { answer: what } });

  test('a visit booked for a member of the family carries that name to the doctor and the admin', async () => {
    const patient = await t.registerUser({ name: 'Rahim Uddin' });
    next += 1;
    const { body } = await request(patient, { doctor_id: doctor.id, scheduled_at: slotAt(next), for_name: ' Rokeya Begum ' });
    const own = (await listFor(patient.token)).find((c) => c.id === body.id);
    assert.equal(own.for_name, 'Rokeya Begum');
    const theirs = (await listFor(doctor.token)).find((c) => c.id === body.id);
    assert.deepEqual([theirs.patient_name, theirs.booked_by], ['Rokeya Begum', 'Rahim Uddin']);
    const all = (await t.request('GET', '/admin/consultations', { token: admin })).body.consultations.find((c) => c.id === body.id);
    assert.deepEqual([all.for_name, all.user_name], ['Rokeya Begum', 'Rahim Uddin']);
    const mine = await book(patient);
    const forMe = (await listFor(doctor.token)).find((c) => c.id === mine);
    assert.deepEqual([forMe.patient_name, forMe.booked_by], ['Rahim Uddin', null]);
  });

  test('the fee is the one the visit was booked at', async () => {
    const patient = await t.registerUser();
    await t.db.prepare('UPDATE doctors SET consultation_fee = 500 WHERE id = ?').run(doctor.id);
    const id = await book(patient);
    await t.db.prepare('UPDATE doctors SET consultation_fee = 900 WHERE id = ?').run(doctor.id);
    assert.equal((await listFor(patient.token)).find((c) => c.id === id).fee, 500);
    await t.db.prepare('UPDATE consultations SET fee = NULL WHERE id = ?').run(id); // booked before fees were kept
    assert.equal((await listFor(patient.token)).find((c) => c.id === id).fee, 900);
    await t.db.prepare('UPDATE doctors SET consultation_fee = 0 WHERE id = ?').run(doctor.id);
  });

  test('another time: the old one is free again, and the doctor answers anew', async () => {
    const patient = await t.registerUser();
    const id = await book(patient, 'Cough');
    const before = (await at(id)).scheduled_at;
    assert.equal((await answer(id, 'confirm')).status, 200);
    next += 1;
    const later = slotAt(next);
    assert.equal((await move(patient.token, id, later)).status, 200);
    const now = await at(id);
    assert.deepEqual([now.scheduled_at, now.status, now.notes], [later, 'pending', 'Cough']);
    const { body } = await t.request('GET', `/public/doctors/${doctor.id}/taken`);
    assert.ok(body.taken.includes(later) && !body.taken.includes(before));
    assert.equal((await listFor(patient.token)).find((c) => c.id === id).meeting_link, null, 'no link until the doctor has said yes to the new time');
  });

  test('a time that is taken, past, or not the doctor\'s, and a visit that is over or somebody else\'s, stay as they are', async () => {
    const patient = await t.registerUser();
    const other = await t.registerUser();
    const id = await book(patient);
    const theirs = await book(other);
    const before = (await at(id)).scheduled_at;
    assert.equal((await move(patient.token, id, (await at(theirs)).scheduled_at)).status, 409);
    assert.equal((await move(patient.token, id, before)).status, 409, 'its own time is no other time');
    assert.equal((await move(patient.token, id, '2020-01-01T04:00:00.000Z')).status, 400);
    assert.equal((await move(patient.token, id, slotAt(next + 1).replace(/T\d\d/, 'T01'))).status, 400);
    assert.equal((await move(other.token, id, slotAt(next + 1))).status, 404);
    assert.equal((await move(undefined, id, slotAt(next + 1))).status, 401);
    assert.equal((await at(id)).scheduled_at, before);
    await t.request('PUT', `/public/consultations/${id}/cancel`, { token: patient.token });
    assert.equal((await move(patient.token, id, slotAt(next + 1))).status, 400);
    assert.equal((await at(id)).status, 'cancelled');
  });
});
