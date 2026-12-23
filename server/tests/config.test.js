/* config.js is evaluated at import time, so each case runs in a fresh child process. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const configUrl = new URL('../config.js', import.meta.url).href;
// Run from an empty directory so dotenv cannot pick up a developer's real .env file.
const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'veda-config-'));
const serverDir = path.dirname(fileURLToPath(new URL('../config.js', import.meta.url)));

function loadConfig(env) {
  const result = spawnSync(process.execPath, [
    '--input-type=module',
    '-e',
    `const { default: c } = await import(${JSON.stringify(configUrl)}); console.log(JSON.stringify({ secret: c.jwtSecret, admin: c.admin, database: c.database }));`,
  ], {
    cwd: emptyDir,
    env: { PATH: process.env.PATH, NODE_PATH: path.join(serverDir, '..', 'node_modules'), ...env },
    encoding: 'utf8',
  });
  return { status: result.status, stderr: result.stderr, out: result.status === 0 ? JSON.parse(result.stdout.trim()) : null };
}

test('production refuses to start without a strong JWT_SECRET', () => {
  assert.notEqual(loadConfig({ NODE_ENV: 'production' }).status, 0);
  assert.notEqual(loadConfig({ VERCEL: '1', JWT_SECRET: 'too-short' }).status, 0);
  assert.equal(loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(40) }).status, 0);
});

test('on Vercel a Turso database is required, because files do not survive there', () => {
  const vercel = { VERCEL: '1', JWT_SECRET: 'x'.repeat(40) };
  const missing = loadConfig(vercel);
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /TURSO_DATABASE_URL is not set/);

  const { out } = loadConfig({ ...vercel, TURSO_DATABASE_URL: 'libsql://veda.example', TURSO_AUTH_TOKEN: 'token' });
  assert.deepEqual(out.database, { url: 'libsql://veda.example', authToken: 'token' });
});

test('without Turso the database is a file on this computer', () => {
  assert.equal(path.basename(loadConfig({}).out.database.file), 'veda.db');
  assert.equal(loadConfig({ DATABASE_PATH: '/data/clinic.db' }).out.database.file, '/data/clinic.db');
});

test('without a secret outside production, a random per-process secret is used (never a known constant)', () => {
  const a = loadConfig({});
  const b = loadConfig({});
  assert.equal(a.status, 0, a.stderr);
  assert.ok(a.out.secret.length >= 32);
  assert.notEqual(a.out.secret, b.out.secret);
});

test('there are no default admin credentials', () => {
  const { out } = loadConfig({});
  assert.equal(out.admin.email, '');
  assert.equal(out.admin.password, '');
});
