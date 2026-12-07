import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionDatabase } from '../../data/medicalData.js';
import { CATEGORIES, categoryOf } from './categories.js';

const primaries = conditionDatabase.filter((c) => !c.family || c.familyPrimary);

test('every condition shown on the page has a category', () => {
  const missing = primaries.filter((c) => !categoryOf(c)).map((c) => c.name);
  assert.deepEqual(missing, []);
});

test('categories only name real conditions, each once', () => {
  const names = new Set(primaries.map((c) => c.name));
  const listed = CATEGORIES.flatMap((c) => c.conditions);
  assert.deepEqual(listed.filter((n) => !names.has(n)), [], 'unknown condition names');
  assert.equal(new Set(listed).size, listed.length, 'a condition is listed twice');
});

test('categories have ids and both languages', () => {
  for (const c of CATEGORIES) {
    assert.ok(c.id && c.en && c.bn, c.id);
  }
});
