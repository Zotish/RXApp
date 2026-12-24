/* Shared test harness: boots the API against a throwaway SQLite file,
   or against a stand-in for Turso when VEDA_TEST_TURSO=1. */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { startTurso } from './turso.js';
import { DEFAULT_SLOTS, dhakaDay, slotInstant } from '../../src/features/doctors/schedule.js';

export const ADMIN = { email: 'admin@test.local', password: 'AdminPass#2026' };

const DAY_MS = 24 * 3600 * 1000;
/** A date in Bangladesh, `days` from today. */
export const dayFromNow = (days) => dhakaDay(new Date(Date.now() + days * DAY_MS));
/** The n-th time, from tomorrow on, that can be booked with a doctor who has no days or hours set. */
export const slotAt = (n) => slotInstant(dayFromNow(1 + Math.floor(n / DEFAULT_SLOTS.length)), DEFAULT_SLOTS[n % DEFAULT_SLOTS.length]).toISOString();

export async function startServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veda-test-'));
  const file = path.join(dir, 'test.db');
  const turso = process.env.VEDA_TEST_TURSO === '1' ? await startTurso(file) : null;
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_PATH = file;
  // Always set, so dotenv cannot point the tests at the real database named in a developer's .env file.
  process.env.TURSO_DATABASE_URL = turso?.url ?? '';
  process.env.TURSO_AUTH_TOKEN = turso?.token ?? '';
  process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-hs256-signing';
  process.env.ADMIN_EMAIL = ADMIN.email;
  process.env.ADMIN_PASSWORD = ADMIN.password;
  process.env.TRANSLATION_ENABLED = 'false';
  delete process.env.VERCEL;

  const { default: app } = await import('../app.js');
  const { default: db } = await import('../db.js');

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  async function request(method, url, { body, token, headers = {}, raw } = {}) {
    const res = await fetch(base + url, {
      method,
      headers: {
        ...(body !== undefined || raw !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
    return { status: res.status, body: json, headers: res.headers };
  }

  let counter = 0;
  async function registerUser(overrides = {}) {
    counter += 1;
    const payload = {
      name: `Test User ${counter}`,
      email: `user${counter}-${Date.now()}@test.local`,
      password: 'Password#123',
      ...overrides,
    };
    const res = await request('POST', '/auth/register', { body: payload });
    if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
    return { ...res.body, password: payload.password };
  }

  async function adminToken() {
    const res = await request('POST', '/auth/login', { body: ADMIN });
    if (res.status !== 200) throw new Error(`admin login failed: ${res.status}`);
    return res.body.token;
  }

  async function stop() {
    await new Promise((resolve) => server.close(resolve));
    try { db.close(); } catch { /* ignore */ }
    await turso?.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }

  return { request, registerUser, adminToken, stop, db, base, turso };
}
