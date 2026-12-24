import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN, slotAt, startServer } from './helpers.js';

let t;
let admin;
before(async () => {
  t = await startServer();
  admin = await t.adminToken();
});
after(async () => { await t.stop(); });

describe('access control', () => {
  test('admin routes reject anonymous and regular users', async () => {
    assert.equal((await t.request('GET', '/admin/dashboard')).status, 401);
    const u = await t.registerUser();
    assert.equal((await t.request('GET', '/admin/dashboard', { token: u.token })).status, 403);
  });

  test('role changes take effect immediately on existing tokens', async () => {
    const u = await t.registerUser();
    await t.request('PUT', `/admin/users/${u.user.id}/role`, { token: admin, body: { role: 'admin' } });
    assert.equal((await t.request('GET', '/admin/dashboard', { token: u.token })).status, 200);
    await t.request('PUT', `/admin/users/${u.user.id}/role`, { token: admin, body: { role: 'user' } });
    assert.equal((await t.request('GET', '/admin/dashboard', { token: u.token })).status, 403);
  });

  test('roles are validated and the last admin cannot be demoted', async () => {
    const u = await t.registerUser();
    assert.equal((await t.request('PUT', `/admin/users/${u.user.id}/role`, { token: admin, body: { role: 'superuser' } })).status, 400);
    assert.equal((await t.request('PUT', '/admin/users/missing/role', { token: admin, body: { role: 'user' } })).status, 404);

    const me = await t.request('GET', '/auth/me', { token: admin });
    const demote = await t.request('PUT', `/admin/users/${me.body.user.id}/role`, { token: admin, body: { role: 'user' } });
    assert.equal(demote.status, 400);
  });

  test('admins can set a user plan', async () => {
    const u = await t.registerUser();
    const res = await t.request('PUT', `/admin/users/${u.user.id}/plan`, { token: admin, body: { plan: 'premium' } });
    assert.equal(res.status, 200);
    const me = await t.request('GET', '/auth/me', { token: u.token });
    assert.equal(me.body.user.subscription_plan, 'premium');
    assert.ok(me.body.user.subscription_expiry);
  });
});

describe('dashboard & analytics', () => {
  test('returns stats', async () => {
    const res = await t.request('GET', '/admin/dashboard', { token: admin });
    assert.equal(res.status, 200);
    assert.ok(res.body.stats.totalUsers >= 1);
    assert.equal(res.headers.get('cache-control'), 'no-store');
  });

  test('analytics clamps the days parameter', async () => {
    const res = await t.request('GET', '/admin/analytics?days=99999', { token: admin });
    assert.equal(res.status, 200);
    assert.equal(res.body.days, 365);
    const junk = await t.request('GET', '/admin/analytics?days=abc', { token: admin });
    assert.equal(junk.body.days, 30);
  });
});

describe('conditions CRUD', () => {
  test('create, update, deactivate', async () => {
    const missing = await t.request('POST', '/admin/conditions', { token: admin, body: {} });
    assert.equal(missing.status, 400, 'missing name is a 400, not a crash');

    const created = await t.request('POST', '/admin/conditions', {
      token: admin,
      body: { name: 'Seasonal Flu', severity: 'moderate', primary_care: ['Rest', 'Fluids'], match_symptoms: ['fever', 'cough'], min_match: '2' },
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.id, 'seasonal_flu');

    const dupe = await t.request('POST', '/admin/conditions', { token: admin, body: { name: 'Seasonal flu' } });
    assert.equal(dupe.status, 409);

    const badSeverity = await t.request('PUT', '/admin/conditions/seasonal_flu', { token: admin, body: { severity: 'apocalyptic' } });
    assert.equal(badSeverity.status, 400);

    const updated = await t.request('PUT', '/admin/conditions/seasonal_flu', { token: admin, body: { name_bn: 'মৌসুমি ফ্লু', is_active: 1 } });
    assert.equal(updated.status, 200);

    const list = await t.request('GET', '/admin/conditions', { token: admin });
    const flu = list.body.conditions.find((c) => c.id === 'seasonal_flu');
    assert.equal(flu.name_bn, 'মৌসুমি ফ্লু');
    assert.equal(flu.name, 'Seasonal Flu', 'partial update keeps other fields');
    assert.deepEqual(flu.primary_care, ['Rest', 'Fluids']);

    assert.equal((await t.request('PUT', '/admin/conditions/nope', { token: admin, body: { name: 'X' } })).status, 404);
    assert.equal((await t.request('DELETE', '/admin/conditions/seasonal_flu', { token: admin })).status, 200);
    assert.equal((await t.request('DELETE', '/admin/conditions/seasonal_flu_missing', { token: admin })).status, 404);

    const pub = await t.request('GET', '/public/conditions');
    assert.ok(!pub.body.conditions.some((c) => c.id === 'seasonal_flu'), 'inactive conditions are hidden publicly');
  });
});

describe('symptoms, medicines, first aid', () => {
  test('symptom CRUD', async () => {
    const res = await t.request('POST', '/admin/symptoms', { token: admin, body: { label: 'Sore throat', is_emergency: false } });
    assert.equal(res.status, 201);
    assert.equal((await t.request('POST', '/admin/symptoms', { token: admin, body: { label: 'Sore throat' } })).status, 409);
    assert.equal((await t.request('PUT', `/admin/symptoms/${res.body.id}`, { token: admin, body: { label_bn: 'গলা ব্যথা' } })).status, 200);
    assert.equal((await t.request('DELETE', `/admin/symptoms/${res.body.id}`, { token: admin })).status, 200);
  });

  test('medicine CRUD', async () => {
    assert.equal((await t.request('POST', '/admin/medicines', { token: admin, body: { generic_name: 'x' } })).status, 400);
    const res = await t.request('POST', '/admin/medicines', { token: admin, body: { name: 'Napa', generic_name: 'Paracetamol', is_otc: true } });
    assert.equal(res.status, 201);
    assert.equal((await t.request('PUT', `/admin/medicines/${res.body.id}`, { token: admin, body: { dosage_adults: '500mg' } })).status, 200);
    assert.equal((await t.request('DELETE', `/admin/medicines/${res.body.id}`, { token: admin })).status, 200);
  });

  test('first aid CRUD normalises urgency', async () => {
    const res = await t.request('POST', '/admin/first-aid', { token: admin, body: { title: 'Burns', urgency: 'High', steps: ['Cool with water'] } });
    assert.equal(res.status, 201);
    const bad = await t.request('PUT', `/admin/first-aid/${res.body.id}`, { token: admin, body: { urgency: 'extreme' } });
    assert.equal(bad.status, 400);
    const guides = await t.request('GET', '/public/first-aid');
    assert.equal(guides.body.guides[0].urgency, 'high');
    assert.deepEqual(guides.body.guides[0].steps, ['Cool with water']);
  });
});

describe('doctors', () => {
  test('requires email + strong password and rejects duplicate accounts', async () => {
    const noPw = await t.request('POST', '/admin/doctors', { token: admin, body: { name: 'Dr. A', email: 'a@doc.test' } });
    assert.equal(noPw.status, 400, 'no insecure default password');

    const ok = await t.request('POST', '/admin/doctors', {
      token: admin, body: { name: 'Dr. A', email: 'a@doc.test', password: 'DoctorPass#1', experience_years: '5', consultation_fee: '300' },
    });
    assert.equal(ok.status, 201);

    const dupe = await t.request('POST', '/admin/doctors', { token: admin, body: { name: 'Dr. B', email: ADMIN.email, password: 'DoctorPass#1' } });
    assert.equal(dupe.status, 409);

    const badFee = await t.request('PUT', `/admin/doctors/${ok.body.id}`, { token: admin, body: { consultation_fee: -5 } });
    assert.equal(badFee.status, 400);

    const doctorLogin = await t.request('POST', '/auth/login', { body: { email: 'a@doc.test', password: 'DoctorPass#1' } });
    assert.equal(doctorLogin.body.user.role, 'doctor');
  });
});

describe('doctor to see', () => {
  test('a condition keeps a kind of doctor for adults and for children, from the list only', async () => {
    const bad = await t.request('POST', '/admin/conditions', { token: admin, body: { name: 'Ear ache', doctor_type: 'ear-doctor' } });
    assert.equal(bad.status, 400, 'a kind that is not in the list');

    const made = await t.request('POST', '/admin/conditions', { token: admin, body: { name: 'Ear ache', doctor_type: 'ent', doctor_type_child: 'child' } });
    assert.equal(made.status, 201);
    const shown = async () => (await t.request('GET', '/public/conditions')).body.conditions.find((c) => c.id === made.body.id);
    assert.deepEqual([(await shown()).doctor_type, (await shown()).doctor_type_child], ['ent', 'child']);

    // Left out: unchanged. Empty: none chosen. Anything else must be in the list.
    await t.request('PUT', `/admin/conditions/${made.body.id}`, { token: admin, body: { name: 'Ear ache' } });
    assert.equal((await shown()).doctor_type, 'ent');
    await t.request('PUT', `/admin/conditions/${made.body.id}`, { token: admin, body: { doctor_type: '', doctor_type_child: 'skin' } });
    assert.deepEqual([(await shown()).doctor_type, (await shown()).doctor_type_child], [null, 'skin']);
    assert.equal((await t.request('PUT', `/admin/conditions/${made.body.id}`, { token: admin, body: { doctor_type_child: 'Skin' } })).status, 400);
  });

  test("a doctor's kind is kept and sent with the public list", async () => {
    const made = await t.request('POST', '/admin/doctors', {
      token: admin, body: { name: 'Dr. Kind', email: 'kind@doc.test', password: 'DoctorPass#1', specialization: 'MBBS, FCPS', doctor_type: 'medicine' },
    });
    assert.equal(made.status, 201);
    const listed = async () => (await t.request('GET', '/public/doctors')).body.doctors.find((d) => d.id === made.body.id);
    assert.equal((await listed()).doctor_type, 'medicine');
    assert.equal((await t.request('PUT', `/admin/doctors/${made.body.id}`, { token: admin, body: { doctor_type: 'wizard' } })).status, 400);
    await t.request('PUT', `/admin/doctors/${made.body.id}`, { token: admin, body: { doctor_type: 'child' } });
    assert.equal((await listed()).doctor_type, 'child');
    await t.request('PUT', `/admin/doctors/${made.body.id}`, { token: admin, body: { doctor_type: '' } });
    assert.equal((await listed()).doctor_type, null);
  });
});

describe('consultation status', () => {
  test('status is validated and meeting links must be https', async () => {
    const created = await t.request('POST', '/admin/doctors', {
      token: admin, body: { name: 'Dr. C', email: 'c@doc.test', password: 'DoctorPass#1' },
    });
    const u = await t.registerUser();
    const booking = await t.request('POST', '/public/consultations', {
      token: u.token, body: { doctor_id: created.body.id, scheduled_at: slotAt(5) },
    });
    const id = booking.body.id;
    assert.equal((await t.request('PUT', `/admin/consultations/${id}/status`, { token: admin, body: { status: 'teleported' } })).status, 400);
    assert.equal((await t.request('PUT', `/admin/consultations/${id}/status`, { token: admin, body: { status: 'confirmed', meeting_link: 'javascript:alert(1)' } })).status, 400);
    assert.equal(booking.status, 201);
    assert.equal((await t.request('PUT', `/admin/consultations/${id}/status`, { token: admin, body: { status: 'completed' } })).status, 200);
    assert.equal((await t.request('PUT', '/admin/consultations/missing/status', { token: admin, body: { status: 'completed' } })).status, 404);
  });
});
