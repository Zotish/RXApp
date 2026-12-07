import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstAidGuides } from './firstAidGuides.js';

test('has all ten guides', () => {
  const ids = firstAidGuides.map((g) => g.id);
  for (const id of ['choking', 'bleeding', 'drowning', 'electric_shock', 'snake_bite', 'heatstroke', 'seizure', 'burns', 'fracture', 'fainting']) {
    assert.ok(ids.includes(id), id);
  }
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
});

test('every guide is complete in English and Bangla', () => {
  for (const g of firstAidGuides) {
    const bn = g.translations?.bn;
    assert.ok(g.title && bn?.title, `${g.id}: titles`);
    assert.ok(g.steps?.length > 0 && bn?.steps?.length > 0, `${g.id}: steps`);
    assert.ok(['critical', 'moderate'].includes(g.urgency), `${g.id}: urgency has a label`);
    assert.ok(g.steps.every((s) => typeof s === 'string' && s.trim()), `${g.id}: no empty steps`);
  }
});

test('English and Bangla have the same number of steps (voice reads them by number)', () => {
  for (const g of firstAidGuides) {
    assert.equal(g.steps.length, g.translations.bn.steps.length, g.id);
  }
});

test('heavy bleeding starts with pressure, not rinsing', () => {
  const bleeding = firstAidGuides.find((g) => g.id === 'bleeding');
  assert.match(bleeding.steps[0], /press/i);
  assert.ok(!bleeding.steps.some((s) => /rinse/i.test(s)), 'no rinsing step');
});

test('choking covers back blows, abdominal thrusts and babies', () => {
  const text = firstAidGuides.find((g) => g.id === 'choking').steps.join(' ');
  assert.match(text, /back blows/i);
  assert.match(text, /abdominal thrusts/i);
  assert.match(text, /baby/i);
});

test('critical guides come first', () => {
  const urgencies = firstAidGuides.map((g) => g.urgency);
  const firstModerate = urgencies.indexOf('moderate');
  assert.ok(firstModerate === -1 || urgencies.slice(firstModerate).every((u) => u === 'moderate'));
});
