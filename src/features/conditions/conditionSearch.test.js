import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionDatabase, agesAvailableFor, resolveConditionForAge } from '../../data/medicalData.js';
import { searchConditions, findExactCondition, ageLabel, AGE_GROUPS, conditionById, conditionKey, searchable } from './conditionSearch.js';
import { BANGLISH } from './banglish.js';
import { PLAIN_ENGLISH } from './plainEnglish.js';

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
  const cases = {
    feverr: 'Fever', hedache: 'Headache', diarrea: 'Diarrhoea', 'matha beta': 'Headache', tonsilitis: 'Acute Tonsillitis', jaundise: 'Jaundice',
    headahce: 'Headache', dairrhea: 'Diarrhoea', 'patla paykana': 'Diarrhoea', 'chiken pox': 'Chicken Pox',
  };
  for (const [typed, name] of Object.entries(cases)) assert.equal(searchConditions(typed)[0]?.name, name, typed);
  for (const typed of ['xyz', 'covid', 'qwertyuiop', 'bone', 'cat']) assert.deepEqual(searchConditions(typed), [], typed);
});

test('a short word is never read as another: one letter makes another part of the body, or another illness', () => {
  // each of these was answered with a condition once: "rash" with Cough ("kash"), "dat betha" (a tooth) with Abdominal Pain ("pet betha")
  const wrong = [
    'rash', 'dat betha', 'pa betha', 'hat betha', 'hate betha', 'hater betha', 'kesh', 'gasp', 'dead', 'dada', 'pora',
    'heartache', 'heart ache', 'toothache', 'earache', 'enema', 'thana', 'diabetes', 'chest pain',
  ];
  for (const typed of wrong) assert.deepEqual(searchConditions(typed).map((c) => c.name), [], typed);
  // nor on the way to a longer word, once its first letters stop being the start of a name ("amb" still starts "ambol")
  for (const [word, from] of [['ambulance', 4], ['blood pressure', 2], ['kidney stone', 2]]) {
    for (let length = from; length <= word.length; length += 1) assert.deepEqual(searchConditions(word.slice(0, length)).map((c) => c.name), [], word.slice(0, length));
  }
});

test('a word is found from its start, not from its middle', () => {
  assert.deepEqual(searchConditions('bp'), [], '"bp" is not in "(LBP)"');
  assert.deepEqual(searchConditions('worm'), [], 'worms are not ringworm');
  assert.deepEqual(searchConditions('burn'), [], 'a burn is not heartburn');
  assert.equal(searchConditions('lbp')[0].name, 'Low Back Pain (LBP)');
  assert.equal(searchConditions('boil')[0].name, 'Abscess / Boil', 'after the slash');
  assert.equal(searchConditions('vomit')[0].name, 'Nausea & Vomiting');
  assert.equal(searchConditions('swelling')[0].name, 'Oedema (Swelling)', 'inside the brackets');
  assert.deepEqual(searchConditions('('), []);
});

test('"pain" is one word however it is spelled', () => {
  for (const pain of ['betha', 'beta', 'batha', 'byatha', 'bytha', 'bedona']) {
    assert.equal(searchConditions(`pet ${pain}`)[0]?.name, 'Abdominal Pain', pain);
    assert.equal(findExactCondition(`komor ${pain}`)?.name, 'Low Back Pain (LBP)', pain);
  }
  const all = ['Abdominal Pain', 'Headache', 'Knee Joint Pain', 'Low Back Pain (LBP)', 'Sore Throat'];
  assert.deepEqual(searchConditions('ব্যথা').map((c) => c.name).sort(), all);
  assert.deepEqual(searchConditions('ব্যাথা').map((c) => c.name).sort(), all, 'the other Bangla spelling');
});

test('a part of the body is found in each form people write', () => {
  const cases = {
    'mathay betha': 'Headache', 'mathar betha': 'Headache', 'mata betha': 'Headache', 'pete betha': 'Abdominal Pain', 'peter betha': 'Abdominal Pain',
    'golay betha': 'Sore Throat', 'golar betha': 'Sore Throat', 'komore betha': 'Low Back Pain (LBP)', 'pithe betha': 'Low Back Pain (LBP)',
    'pite betha': 'Low Back Pain (LBP)', 'hatur betha': 'Knee Joint Pain', 'hatute betha': 'Knee Joint Pain',
  };
  for (const [typed, name] of Object.entries(cases)) assert.deepEqual(searchConditions(typed).map((c) => c.name), [name], typed);
});

test('plain English finds a condition with a hard name', () => {
  const cases = {
    sleep: 'Insomnia', 'no sleep': 'Insomnia', sleepless: 'Insomnia', itching: 'Scabies', itchy: 'Scabies', breathing: 'Bronchial Asthma',
    'short of breath': 'Bronchial Asthma', dizzy: 'Vertigo', 'swollen feet': 'Oedema (Swelling)', 'mouth ulcer': 'Aphthous Ulcer',
    backache: 'Low Back Pain (LBP)', 'stomach ache': 'Abdominal Pain', 'runny nose': 'Common Cold', 'loose stool': 'Diarrhoea',
    'hard stool': 'Constipation', constipated: 'Constipation', coughing: 'Cough', 'throat pain': 'Sore Throat', boils: 'Abscess / Boil',
    anxious: 'Anxiety & Depression', 'bed wetting': 'Nocturnal Enuresis (Bedwetting)', 'throwing up': 'Nausea & Vomiting',
  };
  for (const [typed, name] of Object.entries(cases)) assert.deepEqual(searchConditions(typed).map((c) => c.name), [name], typed);
  // everyday words that are in those phrases, or near them, find nothing by themselves
  for (const typed of ['problem', 'skin', 'eye', 'swollen tonsils', 'worried']) assert.deepEqual(searchConditions(typed), [], typed);
});

test('every list of other words belongs to a condition that exists', () => {
  const families = new Set(searchable().map((c) => c.family || c.id));
  for (const [list, words] of [['BANGLISH', BANGLISH], ['PLAIN_ENGLISH', PLAIN_ENGLISH]]) {
    for (const family of Object.keys(words)) assert.ok(families.has(family), `${list}.${family}`);
  }
});

test('an address names a condition by a plain word, and older addresses still open', () => {
  for (const c of searchable()) {
    const key = conditionKey(c);
    assert.match(key, /^[a-z_]+$/, `${c.name}: ${key}`);
    assert.equal(conditionById(key), c, key);
    assert.equal(conditionById(c.id), c, `${c.id}, as saved checks and older links have it`);
  }
  assert.equal(conditionKey(conditionById('fever')), 'fever');
  assert.equal(conditionById('fever_photo34_18_').name, 'Fever');
  assert.equal(conditionById('nope'), null);
  assert.equal(conditionById(''), null);
  assert.equal(conditionKey({ id: 'clinic-1' }), 'clinic-1', 'a condition the clinic added has only its id');
});
