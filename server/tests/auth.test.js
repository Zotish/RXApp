import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers.js';

let t;
before(async () => { t = await startServer(); });
after(async () => { await t.stop(); });

describe('health & hardening', () => {
  test('health endpoint reports database status', async () => {
    const res = await t.request('GET', '/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'ok');
  });

  test('security headers are set and x-powered-by is hidden', async () => {
    const res = await t.request('GET', '/health');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  test('unknown routes return JSON 404', async () => {
    const res = await t.request('GET', '/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'Not found');
  });

  test('malformed JSON returns 400 instead of 500', async () => {
    const res = await t.request('POST', '/auth/login', { raw: '{"email":' });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /valid JSON/);
  });

  test('CORS allows localhost in development and rejects unknown origins', async () => {
    const ok = await t.request('GET', '/health', { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    const bad = await t.request('GET', '/health', { headers: { Origin: 'https://evil.example' } });
    assert.equal(bad.headers.get('access-control-allow-origin'), null);
  });

  test('fresh database has every user column the API selects', async () => {
    const columns = (await t.db.prepare('PRAGMA table_info(users)').all()).map((c) => c.name);
    for (const col of ['age_group', 'avatar', 'token_version']) assert.ok(columns.includes(col), col);
  });
});

describe('registration', () => {
  test('creates an account, normalises email, never returns the password', async () => {
    const res = await t.request('POST', '/auth/register', {
      body: { name: '  Rahim  ', email: '  Rahim@Example.COM ', password: 'Password#123', language: 'bn' },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'rahim@example.com');
    assert.equal(res.body.user.name, 'Rahim');
    assert.equal(res.body.user.language, 'bn');
    assert.equal(res.body.user.password, undefined);
    assert.ok(res.body.token);
  });

  test('rejects duplicate emails regardless of case', async () => {
    await t.request('POST', '/auth/register', { body: { name: 'Asha', email: 'dupe@example.com', password: 'Password#123' } });
    const res = await t.request('POST', '/auth/register', { body: { name: 'Babul', email: 'DUPE@example.com', password: 'Password#123' } });
    assert.equal(res.status, 409);
  });

  test('validates email, password length and name', async () => {
    const badEmail = await t.request('POST', '/auth/register', { body: { name: 'Asha', email: 'nope', password: 'Password#123' } });
    assert.equal(badEmail.status, 400);
    const shortPw = await t.request('POST', '/auth/register', { body: { name: 'Asha', email: 'a1@example.com', password: 'short' } });
    assert.equal(shortPw.status, 400);
    assert.match(shortPw.body.error, /at least 8/);
    const noName = await t.request('POST', '/auth/register', { body: { name: '   ', email: 'a2@example.com', password: 'Password#123' } });
    assert.equal(noName.status, 400);
    assert.match(noName.body.error, /Name is required/);
    const wrongType = await t.request('POST', '/auth/register', { body: { name: 'Asha', email: ['x@y.com'], password: 'Password#123' } });
    assert.equal(wrongType.status, 400);
  });

  test('a single letter is not a name, and a password anybody would guess is not taken', async () => {
    const register = (body) => t.request('POST', '/auth/register', { body: { name: 'Asha', email: `rules${Math.random().toString(36).slice(2)}@example.com`, password: 'Password#123', ...body } });
    const oneLetter = await register({ name: 'A' });
    assert.equal(oneLetter.status, 400);
    assert.match(oneLetter.body.error, /Name must be at least 2 characters/);
    assert.equal((await register({ name: 'মা' })).status, 201, 'a short name in Bangla is a name');

    for (const password of ['12345678', '1234567890', '87654321', 'aaaaaaaa', '12121212', 'qwertyuiop', 'Password123', 'iloveyou', 'abcdefgh']) {
      const res = await register({ password });
      assert.equal(res.status, 400, password);
      assert.match(res.body.error, /too easy to guess/, password);
    }
    for (const password of ['Password#123', 'amar-bari-dhaka', 'নিরাপদ পাসওয়ার্ড', '0171-555-0100']) assert.equal((await register({ password })).status, 201, password);
  });

  test('ignores attempts to self-assign a role or plan', async () => {
    const res = await t.request('POST', '/auth/register', {
      body: { name: 'Sneaky', email: 'sneaky@example.com', password: 'Password#123', role: 'admin', subscription_plan: 'premium' },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'user');
    assert.equal(res.body.user.subscription_plan, 'free');
  });
});

describe('login & sessions', () => {
  test('logs in case-insensitively and rejects wrong passwords with the same message as unknown emails', async () => {
    const u = await t.registerUser({ email: 'login@example.com' });
    const ok = await t.request('POST', '/auth/login', { body: { email: 'LOGIN@example.com', password: u.password } });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.user.email, 'login@example.com');

    const wrong = await t.request('POST', '/auth/login', { body: { email: 'login@example.com', password: 'nope-nope' } });
    const unknown = await t.request('POST', '/auth/login', { body: { email: 'ghost@example.com', password: 'nope-nope' } });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.error, unknown.body.error);
  });

  test('/me requires a valid token', async () => {
    assert.equal((await t.request('GET', '/auth/me')).status, 401);
    assert.equal((await t.request('GET', '/auth/me', { token: 'garbage' })).status, 401);
    const u = await t.registerUser();
    const me = await t.request('GET', '/auth/me', { token: u.token });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.id, u.user.id);
    assert.equal(me.headers.get('cache-control'), 'no-store', 'a proxy must not keep a profile');
  });

  test('rate limits repeated login attempts for one account', async () => {
    let last;
    for (let i = 0; i < 21; i += 1) {
      last = await t.request('POST', '/auth/login', { body: { email: 'bruteforce@example.com', password: `guess-${i}` } });
    }
    assert.equal(last.status, 429);
    assert.ok(last.headers.get('retry-after'));
  });
});

describe('profile', () => {
  test('partial updates leave other fields untouched', async () => {
    const u = await t.registerUser({ phone: '+8801711000000' });
    const res = await t.request('PUT', '/auth/profile', { token: u.token, body: { name: 'New Name' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, 'New Name');
    assert.equal(res.body.user.phone, '+8801711000000');
  });

  test('phone can be cleared and validated', async () => {
    const u = await t.registerUser({ phone: '+8801711000000' });
    const cleared = await t.request('PUT', '/auth/profile', { token: u.token, body: { phone: '' } });
    assert.equal(cleared.body.user.phone, null);
    const bad = await t.request('PUT', '/auth/profile', { token: u.token, body: { phone: 'call me' } });
    assert.equal(bad.status, 400);
  });

  test('email change is validated and must be unique', async () => {
    const a = await t.registerUser();
    const b = await t.registerUser();
    const taken = await t.request('PUT', '/auth/profile', { token: a.token, body: { email: b.user.email.toUpperCase() } });
    assert.equal(taken.status, 409);
    const invalid = await t.request('PUT', '/auth/profile', { token: a.token, body: { email: 'not-an-email' } });
    assert.equal(invalid.status, 400);
  });

  test('language must be supported', async () => {
    const u = await t.registerUser();
    assert.equal((await t.request('PUT', '/auth/profile', { token: u.token, body: { language: 'fr' } })).status, 400);
    const ok = await t.request('PUT', '/auth/profile', { token: u.token, body: { language: 'bn' } });
    assert.equal(ok.body.user.language, 'bn');
  });

  test('avatar accepts small images, rejects other content, and can be removed', async () => {
    const u = await t.registerUser();
    const tiny = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const set = await t.request('PUT', '/auth/profile', { token: u.token, body: { avatar: tiny } });
    assert.equal(set.status, 200);
    assert.equal(set.body.user.avatar, tiny);

    const svg = await t.request('PUT', '/auth/profile', { token: u.token, body: { avatar: 'data:image/svg+xml;base64,PHN2Zz4=' } });
    assert.equal(svg.status, 400);

    const removed = await t.request('PUT', '/auth/profile', { token: u.token, body: { avatar: '__REMOVE__' } });
    assert.equal(removed.body.user.avatar, null);
  });

  test('age group is validated', async () => {
    const u = await t.registerUser();
    assert.equal((await t.request('PUT', '/auth/age-group', { token: u.token, body: { age_group: 'elderly' } })).status, 400);
    const ok = await t.request('PUT', '/auth/age-group', { token: u.token, body: { age_group: 'teen' } });
    assert.equal(ok.body.user.age_group, 'teen');
  });
});

describe('password change', () => {
  test('requires the current password and revokes old sessions', async () => {
    const u = await t.registerUser();
    const wrong = await t.request('PUT', '/auth/password', { token: u.token, body: { currentPassword: 'wrong-one', newPassword: 'NewPassword#1' } });
    assert.equal(wrong.status, 400);

    const ok = await t.request('PUT', '/auth/password', { token: u.token, body: { currentPassword: u.password, newPassword: 'NewPassword#1' } });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.token);

    // The old token is now invalid, the new one works.
    assert.equal((await t.request('GET', '/auth/me', { token: u.token })).status, 401);
    assert.equal((await t.request('GET', '/auth/me', { token: ok.body.token })).status, 200);

    const login = await t.request('POST', '/auth/login', { body: { email: u.user.email, password: 'NewPassword#1' } });
    assert.equal(login.status, 200);
  });

  test('the new password must be a new one, and not one anybody would guess', async () => {
    const u = await t.registerUser();
    const change = (newPassword) => t.request('PUT', '/auth/password', { token: u.token, body: { currentPassword: u.password, newPassword } });
    const same = await change(u.password);
    assert.equal(same.status, 400);
    assert.match(same.body.error, /must be different/);
    const easy = await change('12345678');
    assert.equal(easy.status, 400);
    assert.match(easy.body.error, /too easy to guess/);
    assert.equal((await t.request('GET', '/auth/me', { token: u.token })).status, 200, 'still signed in: nothing was changed');
  });
});

describe('account deletion', () => {
  test('requires the password and removes personal data', async () => {
    const u = await t.registerUser();
    await t.request('POST', '/public/symptom-check', { token: u.token, body: { symptoms: ['fever'] } });

    const wrong = await t.request('DELETE', '/auth/account', { token: u.token, body: { password: 'nope-nope' } });
    assert.equal(wrong.status, 400);

    const ok = await t.request('DELETE', '/auth/account', { token: u.token, body: { password: u.password } });
    assert.equal(ok.status, 200);
    assert.equal((await t.request('GET', '/auth/me', { token: u.token })).status, 401);
    const { n } = await t.db.prepare('SELECT COUNT(*) AS n FROM symptom_history WHERE user_id = ?').get(u.user.id);
    assert.equal(n, 0);
  });

  test('statements that belong together are saved together or not at all', async () => {
    const u = await t.registerUser();
    await assert.rejects(t.db.batch([
      ["UPDATE users SET name = 'Changed' WHERE id = ?", u.user.id],
      ['INSERT INTO users (id, email) VALUES (?, ?)', u.user.id, 'same-id@test.local'],
    ]), /UNIQUE/);
    const { name } = await t.db.prepare('SELECT name FROM users WHERE id = ?').get(u.user.id);
    assert.equal(name, u.user.name);
  });
});

describe('removed endpoints', () => {
  test('users cannot upgrade their own plan or toggle fake 2FA', async () => {
    const u = await t.registerUser();
    assert.equal((await t.request('PUT', '/auth/plan', { token: u.token, body: { plan: 'premium' } })).status, 404);
    assert.equal((await t.request('POST', '/auth/2fa', { token: u.token, body: { type: 'totp', enabled: true } })).status, 404);
  });
});
