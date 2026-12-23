/* The entry Vercel runs (api/index.js). Settings are read at import time, so each start is a fresh process. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { ADMIN } from './helpers.js';
import { startTurso } from './turso.js';

const entry = new URL('../../api/index.js', import.meta.url).href;

let dir;
let turso;
let settings;
before(async () => {
  // Run from an empty directory so dotenv cannot pick up a developer's real .env file.
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veda-vercel-'));
  turso = await startTurso(path.join(dir, 'online.db'));
  settings = {
    JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-signing',
    ADMIN_EMAIL: ADMIN.email,
    ADMIN_PASSWORD: ADMIN.password,
    TURSO_DATABASE_URL: turso.url,
    TURSO_AUTH_TOKEN: turso.token,
  };
});
after(async () => {
  await turso.stop();
  fs.rmSync(dir, { recursive: true, force: true });
});

/** Starts the entry with these settings, sends the requests one after another and returns the answers. */
async function visit(env, requests) {
  const script = `
    import http from 'node:http';
    const { default: handler } = await import(${JSON.stringify(entry)});
    const server = http.createServer(handler);
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    const answers = [];
    for (const { url, body } of ${JSON.stringify(requests)}) {
      const res = await fetch('http://127.0.0.1:' + server.address().port + url, body && {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      answers.push({ status: res.status, body: await res.json() });
    }
    console.log(JSON.stringify(answers));
    process.exit(0);
  `;
  const { stdout } = await promisify(execFile)(process.execPath, ['--input-type=module', '-e', script], {
    cwd: dir, env: { PATH: process.env.PATH, VERCEL: '1', ...env },
  });
  return JSON.parse(stdout.trim().split('\n').at(-1));
}
const health = { url: '/api/health' };

const signIn = { url: '/api/auth/login', body: ADMIN };

test('the health address names a missing setting without any values; visitors get a plain message', async () => {
  const [noDatabase, visitor] = await visit({ ...settings, TURSO_DATABASE_URL: '' }, [health, signIn]);
  assert.equal(noDatabase.status, 503);
  assert.match(noDatabase.body.error, /TURSO_DATABASE_URL/);
  assert.equal(visitor.status, 503);
  assert.match(visitor.body.error, /not ready yet/);

  const [weakSecret] = await visit({ ...settings, JWT_SECRET: 'too-short' }, [health]);
  assert.equal(weakSecret.status, 503);
  assert.match(weakSecret.body.error, /JWT_SECRET/);
  assert.doesNotMatch(weakSecret.body.error, /too-short/);
});

test('a new, empty Turso database is set up by the first visit and kept after that', async () => {
  for (const start of ['first', 'second']) {
    const [status, admin] = await visit(settings, [health, signIn]);
    assert.equal(status.status, 200, start);
    assert.equal(status.body.database, 'ok', start);
    assert.equal(admin.status, 200, start);
    assert.equal(admin.body.user.role, 'admin', start);
  }
});

test('two servers starting together create one admin', async () => {
  const other = await startTurso(path.join(dir, 'together.db'));
  try {
    const env = { ...settings, TURSO_DATABASE_URL: other.url, TURSO_AUTH_TOKEN: other.token };
    const starts = await Promise.all([1, 2, 3].map(() => visit(env, [health, signIn])));
    for (const [status, admin] of starts) {
      assert.equal(status.status, 200);
      assert.equal(admin.status, 200);
      assert.equal(admin.body.user.id, 'admin-001');
    }
  } finally {
    await other.stop();
  }
});

test('a wrong Turso token is reported as a database problem and never shown', async () => {
  const [status, login] = await visit({ ...settings, TURSO_AUTH_TOKEN: 'wrong-token' }, [health, signIn]);
  assert.equal(status.status, 503);
  assert.equal(status.body.database, 'error');
  assert.equal(login.status, 500);
  assert.doesNotMatch(JSON.stringify([status, login]), /wrong-token/);
});
