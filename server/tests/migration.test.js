/* Upgrading a database created by the previous version of the app. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';

let dir;
let server;
let base;
let db;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veda-migration-'));
  const file = path.join(dir, 'old.db');

  // Schema of the old users table: no avatar / age_group / token_version columns.
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE, password TEXT, name TEXT, phone TEXT,
      role TEXT DEFAULT 'user', language TEXT DEFAULT 'en', subscription_plan TEXT DEFAULT 'free',
      subscription_expiry TEXT, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
    );
  `);
  // Bookings as the version before kept them: nothing said who called one off.
  old.exec(`
    CREATE TABLE consultations (
      id TEXT PRIMARY KEY, user_id TEXT, doctor_id TEXT, status TEXT DEFAULT 'pending', scheduled_at TEXT,
      duration_minutes INTEGER DEFAULT 15, notes TEXT, prescription TEXT, meeting_link TEXT,
      created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
    );
    INSERT INTO consultations (id, user_id, doctor_id, status, scheduled_at) VALUES ('c1', 'u3', 'd1', 'cancelled', '2026-12-20T04:00:00.000Z');
  `);
  const hash = bcrypt.hashSync('OldPassword1', 4);
  const insert = old.prepare('INSERT INTO users (id, email, password, name) VALUES (?, ?, ?, ?)');
  insert.run('u1', 'Bob@X.com', hash, 'Bob upper');
  insert.run('u2', 'bob@x.com', hash, 'Bob lower');
  insert.run('u3', 'Alice@Y.com', hash, 'Alice');
  old.close();

  process.env.NODE_ENV = 'test';
  process.env.DATABASE_PATH = file;
  process.env.TURSO_DATABASE_URL = '';
  process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-hs256-signing';
  process.env.TRANSLATION_ENABLED = 'false';
  // Empty (not deleted) so dotenv cannot fill them in from a developer's .env file.
  process.env.ADMIN_EMAIL = '';
  process.env.ADMIN_PASSWORD = '';
  delete process.env.VERCEL;

  const { default: app } = await import('../app.js');
  const database = await import('../db.js');
  db = database.default;
  await database.ready();
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const post = (url, body) => fetch(base + url, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}).then(async (r) => ({ status: r.status, body: await r.json() }));

test('new columns are added to an old users table', async () => {
  const cols = (await db.prepare('PRAGMA table_info(users)').all()).map((c) => c.name);
  for (const c of ['avatar', 'age_group', 'token_version']) assert.ok(cols.includes(c), c);
});

test('an old bookings table learns who called a booking off, and keeps the bookings it had', async () => {
  const cols = (await db.prepare('PRAGMA table_info(consultations)').all()).map((c) => c.name);
  for (const column of ['closed_by', 'for_name', 'fee']) assert.ok(cols.includes(column), column);
  assert.deepEqual({ ...(await db.prepare('SELECT status, closed_by FROM consultations WHERE id = ?').get('c1')) }, { status: 'cancelled', closed_by: null });
});

test('one case clash does not stop other emails from being normalised', async () => {
  const { email } = await db.prepare("SELECT email FROM users WHERE id = 'u3'").get();
  assert.equal(email, 'alice@y.com');
});

test('users with capitalised emails can still sign in, and cannot be duplicated', async () => {
  const login = await post('/auth/login', { email: 'ALICE@y.com', password: 'OldPassword1' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.id, 'u3');

  const bob = await post('/auth/login', { email: 'bob@x.com', password: 'OldPassword1' });
  assert.equal(bob.status, 200, 'clashing account still reachable');

  const dupe = await post('/auth/register', { name: 'Bob', email: 'BOB@X.COM', password: 'Password#123' });
  assert.equal(dupe.status, 409);
});

test('no admin is created without ADMIN_EMAIL / ADMIN_PASSWORD', async () => {
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get();
  assert.equal(n, 0);
});
