import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionDatabase, agesAvailableFor, resolveConditionForAge } from '../../data/medicalData.js';
import { searchConditions, findExactCondition, ageLabel, AGE_GROUPS } from './conditionSearch.js';

test('empty queries return nothing', () => {
  assert.deepEqual(searchConditions(''), []);
  assert.deepEqual(searchConditions('   '), []);
  assert.equal(findExactCondition(''), null);
});

test('finds fever by English and Bangla name', () => {
  const en = searchConditions('fever');
  assert.ok(en.length > 0);
  assert.equal(en[0].name.toLowerCase(), 'fever');
  const bn = searchConditions('জ্বর');
  assert.ok(bn.some((c) => c.name.toLowerCase() === 'fever'));
});

test('Bangla is found however its letters were typed', () => {
  const composed = 'ডায়রিয়া'.replaceAll('\u09af\u09bc', '\u09df');
  const split = composed.replaceAll('\u09df', '\u09af\u09bc');
  assert.notEqual(composed, split);
  assert.ok(searchConditions(composed).length > 0);
  assert.deepEqual(searchConditions(composed).map((c) => c.id), searchConditions(split).map((c) => c.id));
});

test('search is case-insensitive and respects the limit', () => {
  assert.deepEqual(searchConditions('FEVER').map((c) => c.id), searchConditions('fever').map((c) => c.id));
  assert.ok(searchConditions('a', { limit: 3 }).length <= 3);
});

test('only one entry per condition family is listed', () => {
  for (const q of ['fever', 'constipation', 'cough', 'a']) {
    const families = searchConditions(q, { limit: 100 }).map((c) => c.family).filter(Boolean);
    assert.equal(new Set(families).size, families.length, `duplicate family for "${q}"`);
  }
});

test('exact match works on aliases', () => {
  const c = findExactCondition('পায়খানা কষা');
  assert.ok(c);
  assert.equal(c.family, 'constipation');
});

test('every searchable condition resolves to a protocol for each age it offers', () => {
  const primaries = conditionDatabase.filter((c) => !c.family || c.familyPrimary);
  for (const c of primaries) {
    const ages = agesAvailableFor(c);
    assert.ok(ages.length > 0, `${c.id} offers no ages`);
    for (const age of ages) {
      const resolved = resolveConditionForAge(c, age);
      assert.ok(resolved, `${c.id} @ ${age}`);
      if (c.family) assert.equal(resolved.family, c.family);
    }
  }
});

test('age labels exist in both languages', () => {
  for (const g of AGE_GROUPS) {
    assert.ok(ageLabel(g.id, 'en'));
    assert.ok(ageLabel(g.id, 'bn'));
  }
  assert.equal(ageLabel('nope', 'en'), '');
});

test('names come first, and every name with the word is listed', () => {
  assert.deepEqual(searchConditions('fever').map((c) => c.name), ['Fever', 'Dengue Fever']);
  assert.deepEqual(searchConditions('pain').map((c) => c.name).sort(), ['Abdominal Pain', 'Knee Joint Pain', 'Low Back Pain (LBP)']);
  assert.deepEqual(searchConditions('stomach').map((c) => c.name), ['Abdominal Pain'], 'another word is used only when no name fits');
});

test('Bangla typed in English letters is understood', () => {
  const cases = { jor: 'Fever', 'pet betha': 'Abdominal Pain', 'matha byatha': 'Headache', kashi: 'Cough', bomi: 'Nausea & Vomiting', 'gola betha': 'Sore Throat', sordi: 'Common Cold', 'patla paykhana': 'Diarrhoea' };
  for (const [typed, name] of Object.entries(cases)) assert.equal(searchConditions(typed)[0]?.name, name, typed);
  assert.equal(findExactCondition('Jor').name, 'Fever');
});

test('a spelling slip is forgiven, a different word is not', () => {
  const cases = { feverr: 'Fever', hedache: 'Headache', diarrea: 'Diarrhoea', 'matha beta': 'Headache', tonsilitis: 'Acute Tonsillitis', jaundise: 'Jaundice' };
  for (const [typed, name] of Object.entries(cases)) assert.equal(searchConditions(typed)[0]?.name, name, typed);
  for (const typed of ['xyz', 'covid', 'qwertyuiop', 'bone', 'cat']) assert.deepEqual(searchConditions(typed), [], typed);
});
