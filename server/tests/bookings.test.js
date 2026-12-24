/* A booking from both sides: the patient, the doctor and the admin, and the alerts they get. */
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { startServer } from './helpers.js';

const inHours = (n) => new Date(Date.now() + n * 3600 * 1000).toISOString();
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

let hours = 24;
async function book(patient, notes) {
  hours += 1;
  const res = await t.request('POST', '/public/consultations', { token: patient.token, body: { doctor_id: doctor.id, scheduled_at: inHours(hours), notes } });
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

  test('loses the list when the admin takes the doctor role away', async () => {
    assert.ok((await listFor(doctor.token)).length > 0);
    await t.request('PUT', `/admin/users/${doctor.userId}/role`, { token: admin, body: { role: 'user' } });
    assert.deepEqual(await listFor(doctor.token), []);
    await t.request('PUT', `/admin/users/${doctor.userId}/role`, { token: admin, body: { role: 'doctor' } });
    assert.ok((await listFor(doctor.token)).length > 0);
  });
});

describe('the admin', () => {
  test('gets the note, the link and the number waiting, with waiting bookings first', async () => {
    const pending = async () => (await t.request('GET', '/admin/consultations/pending', { token: admin })).body;
    const { pending: start } = await pending();
    const patient = await t.registerUser();
    const waiting = await book(patient, 'Back pain');
    const later = await book(patient);
    assert.deepEqual(await pending(), { pending: start + 2 });
    await setStatus(later, 'confirmed');
    assert.deepEqual(await pending(), { pending: start + 1 });

    const { consultations } = (await t.request('GET', '/admin/consultations', { token: admin })).body;
    const row = consultations.find((c) => c.id === waiting);
    assert.equal(row.notes, 'Back pain');
    assert.match(row.meeting_link, /^https:\/\/meet\.jit\.si\//);
    const states = consultations.map((c) => c.status === 'pending');
    assert.deepEqual(states, [...states].sort((a, b) => b - a));
    assert.equal((await t.request('GET', '/admin/consultations/pending', { token: doctor.token })).status, 403);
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

  test('a new booking alerts the admin, a confirmed or called-off one the doctor', async () => {
    const patient = await t.registerUser({ name: 'Salma Khatun' });
    const id = await book(patient, 'Private note');
    assert.deepEqual(pings.map((p) => p.to), ['admin']);

    await setStatus(id, 'confirmed');
    await setStatus(id, 'confirmed');
    assert.deepEqual(pings.map((p) => p.to), ['admin', 'doctor'], 'confirming twice tells the doctor once');

    await t.request('PUT', `/public/consultations/${id}/cancel`, { token: patient.token });
    assert.deepEqual(pings.map((p) => p.to), ['admin', 'doctor', 'doctor']);

    const never = await book(patient);
    await setStatus(never, 'cancelled');
    assert.deepEqual(pings.map((p) => p.to), ['admin', 'doctor', 'doctor', 'admin'], 'the doctor never knew about this one');
  });

  test('a ping is signed for that push service and carries nothing about the booking', async () => {
    await book(await t.registerUser({ name: 'Salma Khatun' }), 'Private note');
    const [ping] = pings;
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
    assert.deepEqual(await devices(), [at('doctor')]);

    await signUp(admin, 'http://127.0.0.1:1/nobody-listens');
    await book(patient);
    await signUp(admin, at('admin'));
  });

  test('only doctors and admins can sign a device up, and only at a real push service', async () => {
    const user = await t.registerUser();
    assert.equal((await signUp(undefined, at('x'))).status, 401);
    assert.equal((await signUp(user.token, at('x'))).status, 403);
    assert.equal((await t.request('GET', '/public/alerts', { token: user.token })).status, 403);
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
    assert.deepEqual(pings.map((p) => p.to).sort(), ['admin', 'shared']);

    const gone = { name: 'Dr. Gone', email: 'gone@test.local', password: 'Password#123' };
    await t.request('POST', '/admin/doctors', { token: admin, body: gone });
    const { body } = await t.request('POST', '/auth/login', { body: gone });
    await signUp(body.token, at('gone'));
    assert.equal((await t.request('DELETE', '/auth/account', { token: body.token, body: { password: gone.password } })).status, 200);
    assert.equal(await t.db.prepare("SELECT 1 FROM alert_devices WHERE endpoint LIKE '%/gone'").get(), undefined);
  });
});
