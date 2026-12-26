import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { slotAt, startServer } from './helpers.js';

let t;
let doctorId;

before(async () => {
  t = await startServer();
  const admin = await t.adminToken();
  const res = await t.request('POST', '/admin/doctors', {
    token: admin,
    body: { name: 'Dr. Test', email: 'doc@test.local', password: 'DoctorPass#1', specialization: 'Medicine', consultation_fee: 500 },
  });
  assert.equal(res.status, 201);
  doctorId = res.body.id;
});
after(async () => { await t.stop(); });

const inHours = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();

describe('public content', () => {
  test('lists doctors, plans and content without auth', async () => {
    const doctors = await t.request('GET', '/public/doctors');
    assert.equal(doctors.status, 200);
    assert.equal(doctors.body.doctors.length, 1);
    assert.equal(doctors.body.doctors[0].user_id, undefined, 'internal ids are not exposed');

    const plans = await t.request('GET', '/public/subscription-plans');
    assert.deepEqual(plans.body.plans.map((p) => p.id), ['free', 'basic', 'premium']);
    assert.ok(Array.isArray(plans.body.plans[0].features));

    for (const path of ['/public/conditions', '/public/symptoms', '/public/first-aid', '/public/protocols']) {
      assert.equal((await t.request('GET', path)).status, 200, path);
    }
  });

  test('protocols list antibiotics without doses', async () => {
    await t.db.prepare(`INSERT INTO treatment_protocols
      (photo_num, photo_name, condition_bn, condition_en, age_group, medicines_json)
      VALUES (999, 'test.jpg', 'পরীক্ষা জ্বর', 'Test Fever', 'adult', ?)`).run(JSON.stringify([
      { form: 'Tab.', name: 'Cefotil', strength: '500mg', dosage: '1+0+1', duration: '7 days', instructions: 'after meal' },
      { form: 'Tab.', name: 'Napa', strength: '500mg', dosage: '1+1+1', duration: '3 days' },
    ]));
    const res = await t.request('GET', '/public/protocols?condition=Test%20Fever');
    assert.equal(res.status, 200);
    const [cefotil, napa] = res.body.protocols[0].medicines;
    assert.deepEqual(cefotil, { form: 'Tab.', name: 'Cefotil', prescription_only: true });
    assert.equal(napa.dosage, '1+1+1');
  });

  test('protocol search treats LIKE wildcards literally', async () => {
    const res = await t.request('GET', '/public/protocols?condition=%25');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.protocols, []);
  });
});

describe('symptom checks', () => {
  test('anonymous checks are logged; signed-in checks show in history', async () => {
    const anon = await t.request('POST', '/public/symptom-check', { body: { symptoms: ['fever'], matched_conditions: ['Flu'] } });
    assert.equal(anon.status, 201);

    const u = await t.registerUser();
    await t.request('POST', '/public/symptom-check', {
      token: u.token,
      body: { symptoms: ['cough', 'fever'], matched_conditions: ['Cold'], follow_up_answers: { age_group: 'adult' } },
    });
    const history = await t.request('GET', '/public/history', { token: u.token });
    assert.equal(history.status, 200);
    assert.equal(history.headers.get('cache-control'), 'no-store');
    assert.equal(history.body.history.length, 1);
    assert.deepEqual(history.body.history[0].symptoms, ['cough', 'fever']);
    assert.deepEqual(history.body.history[0].follow_up_answers, { age_group: 'adult' });

    const cleared = await t.request('DELETE', '/public/history', { token: u.token });
    assert.equal(cleared.body.deleted, 1);
    assert.equal((await t.request('GET', '/public/history', { token: u.token })).body.history.length, 0);
  });

  test('saving a check adds it to the history without counting it twice', async () => {
    const admin = await t.adminToken();
    const counted = async () => {
      const [dashboard, analytics] = [await t.request('GET', '/admin/dashboard', { token: admin }), await t.request('GET', '/admin/analytics', { token: admin })];
      return [
        dashboard.body.stats.totalChecks,
        analytics.body.topSymptoms.find((s) => s.symptoms === '["Vertigo"]')?.count || 0,
        analytics.body.eventCounts.filter((e) => e.event_type === 'symptom_check').reduce((n, e) => n + e.count, 0),
      ];
    };
    const u = await t.registerUser();
    const [total, vertigo, events] = await counted();
    await t.request('POST', '/public/symptom-check', { body: { symptoms: ['Vertigo'] } }); // seen
    await t.request('POST', '/public/symptom-check', { token: u.token, body: { symptoms: ['Vertigo'], saved: true } }); // then saved
    assert.deepEqual(await counted(), [total + 1, vertigo + 1, events + 1]);
    assert.equal((await t.request('GET', '/public/history', { token: u.token })).body.history.length, 1);
  });

  test('a check sent twice by a phone that did not hear the answer is kept once', async () => {
    const { token } = await t.registerUser();
    const other = await t.registerUser();
    const send = (who, clientId) => t.request('POST', '/public/symptom-check', {
      token: who,
      body: { symptoms: ['Fever'], matched_conditions: ['Fever'], follow_up_answers: { age_group: 'adult', condition_id: 'fever' }, saved: true, client_id: clientId },
    });
    const count = async (who) => (await t.request('GET', '/public/history', { token: who })).body.history.length;
    const first = await send(token, 'check-abc123xyz');
    const again = await send(token, 'check-abc123xyz');
    assert.deepEqual([first.status, again.status], [201, 201]);
    assert.equal(first.body.id, again.body.id);
    await send(token, 'check-another99');
    await send(other.token, 'check-abc123xyz'); // another person's phone may use the same name
    assert.deepEqual([await count(token), await count(other.token)], [2, 1]);
    // Without a name, or with something that is not one, each sending is a line of its own as before.
    await send(token);
    await send(token, 'x y');
    await send(token, 'x y');
    assert.equal(await count(token), 5);
  });

  test('rejects malformed or oversized payloads', async () => {
    assert.equal((await t.request('POST', '/public/symptom-check', { body: {} })).status, 400);
    assert.equal((await t.request('POST', '/public/symptom-check', { body: { symptoms: 'fever' } })).status, 400);
    const many = Array.from({ length: 101 }, (_, i) => `s${i}`);
    assert.equal((await t.request('POST', '/public/symptom-check', { body: { symptoms: many } })).status, 400);
  });

  test('an invalid token is treated as anonymous, not an error', async () => {
    const res = await t.request('POST', '/public/symptom-check', { token: 'bogus', body: { symptoms: ['fever'] } });
    assert.equal(res.status, 201);
  });
});

describe('analytics', () => {
  test('validates event type and size', async () => {
    assert.equal((await t.request('POST', '/public/analytics', { body: { event_type: 'page_view', event_data: { p: '/' } } })).status, 201);
    assert.equal((await t.request('POST', '/public/analytics', { body: { event_type: 'bad type!' } })).status, 400);
    assert.equal((await t.request('POST', '/public/analytics', { body: { event_type: 'x', event_data: { blob: 'a'.repeat(3000) } } })).status, 400);
  });
});

describe('consultations', () => {
  test('booking requires sign-in', async () => {
    const res = await t.request('POST', '/public/consultations', { body: { doctor_id: doctorId, scheduled_at: inHours(24) } });
    assert.equal(res.status, 401);
  });

  test('free users can request a consultation; validation guards dates and doctors', async () => {
    const u = await t.registerUser();

    const past = await t.request('POST', '/public/consultations', { token: u.token, body: { doctor_id: doctorId, scheduled_at: inHours(-2) } });
    assert.equal(past.status, 400);

    const garbage = await t.request('POST', '/public/consultations', { token: u.token, body: { doctor_id: doctorId, scheduled_at: 'tomorrow-ish' } });
    assert.equal(garbage.status, 400);

    const oddTime = await t.request('POST', '/public/consultations', { token: u.token, body: { doctor_id: doctorId, scheduled_at: inHours(30) } });
    assert.equal(oddTime.status, 400, 'only the times the doctor offers can be booked');

    const ghost = await t.request('POST', '/public/consultations', { token: u.token, body: { doctor_id: 'nope', scheduled_at: inHours(24) } });
    assert.equal(ghost.status, 404);

    const when = slotAt(1);
    const ok = await t.request('POST', '/public/consultations', { token: u.token, body: { doctor_id: doctorId, scheduled_at: when, notes: 'Headache' } });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.meetingLink, undefined, 'link is not handed out before confirmation');

    const dupe = await t.request('POST', '/public/consultations', { token: u.token, body: { doctor_id: doctorId, scheduled_at: when } });
    assert.equal(dupe.status, 409);

    const mine = await t.request('GET', '/public/consultations/my', { token: u.token });
    assert.equal(mine.body.consultations.length, 1);
    assert.equal(mine.body.consultations[0].status, 'pending');
    assert.equal(mine.body.consultations[0].meeting_link, null, 'link is hidden until confirmed');
    assert.equal(mine.body.consultations[0].doctor_name, 'Dr. Test');
  });

  test('tapping "Book" twice at the same moment makes one booking', async () => {
    const u = await t.registerUser();
    const body = { doctor_id: doctorId, scheduled_at: slotAt(2) };
    const answers = await Promise.all([1, 2, 3].map(() => t.request('POST', '/public/consultations', { token: u.token, body })));
    assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409]);
    const mine = await t.request('GET', '/public/consultations/my', { token: u.token });
    assert.equal(mine.body.consultations.length, 1);
  });

  test('meeting link appears after an admin confirms; users can cancel their own bookings only', async () => {
    const owner = await t.registerUser();
    const other = await t.registerUser();
    const booked = await t.request('POST', '/public/consultations', { token: owner.token, body: { doctor_id: doctorId, scheduled_at: slotAt(3) } });

    const admin = await t.adminToken();
    await t.request('PUT', `/admin/consultations/${booked.body.id}/status`, { token: admin, body: { status: 'confirmed' } });
    const mine = await t.request('GET', '/public/consultations/my', { token: owner.token });
    assert.match(mine.body.consultations[0].meeting_link, /^https:\/\/meet\.jit\.si\//);

    assert.equal((await t.request('PUT', `/public/consultations/${booked.body.id}/cancel`, { token: other.token })).status, 404);
    assert.equal((await t.request('PUT', `/public/consultations/${booked.body.id}/cancel`, { token: owner.token })).status, 200);
    assert.equal((await t.request('PUT', `/public/consultations/${booked.body.id}/cancel`, { token: owner.token })).status, 400);
  });
});

describe('limits', () => {
  test('guests who use up a shared address do not stop a signed-in person from saving', async () => {
    const u = await t.registerUser();
    let guest;
    for (let i = 0; i < 31; i += 1) guest = await t.request('POST', '/public/symptom-check', { body: { symptoms: ['fever'] } });
    assert.equal(guest.status, 429);
    const saved = await t.request('POST', '/public/symptom-check', { token: u.token, body: { symptoms: ['fever'], saved: true } });
    assert.equal(saved.status, 201);
  });
});
