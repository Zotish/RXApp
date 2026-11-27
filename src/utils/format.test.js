import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseServerDate, formatDate, toLocalInputValue, safeRedirect } from './format.js';

test('SQLite timestamps are treated as UTC', () => {
  const d = parseServerDate('2026-11-27 07:30:00');
  assert.equal(d.toISOString(), '2026-11-27T07:30:00.000Z');
});

test('ISO strings, Date objects and junk', () => {
  assert.equal(parseServerDate('2026-11-27T07:30:00.000Z').toISOString(), '2026-11-27T07:30:00.000Z');
  const now = new Date();
  assert.equal(parseServerDate(now), now);
  assert.equal(parseServerDate('not a date'), null);
  assert.equal(parseServerDate(null), null);
  assert.equal(formatDate(null), '—');
});

test('datetime-local value uses local time fields', () => {
  const d = new Date(2026, 0, 5, 9, 7);
  assert.equal(toLocalInputValue(d), '2026-01-05T09:07');
});

test('redirects stay inside the app', () => {
  assert.equal(safeRedirect('/teleconsultation'), '/teleconsultation');
  assert.equal(safeRedirect('//evil.example'), '/dashboard');
  assert.equal(safeRedirect('https://evil.example'), '/dashboard');
  assert.equal(safeRedirect('/\\evil.example'), '/dashboard');
  assert.equal(safeRedirect(null, '/'), '/');
});
