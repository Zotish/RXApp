import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionDatabase } from '../../data/medicalData.js';
import { isDoctorType } from '../doctors/doctorTypes.js';
import { OWN_DOCTORS, doctorKinds, isChildAge, ownDoctors } from './doctorFor.js';

test("every one of Veda's conditions has a doctor to see, and only kinds that exist", () => {
  const families = [...new Set(conditionDatabase.map((c) => c.family))];
  assert.deepEqual(families.filter((f) => !OWN_DOCTORS[f]), [], 'conditions without a suggestion');
  assert.deepEqual(Object.keys(OWN_DOCTORS).filter((f) => !families.includes(f)), [], 'suggestions for conditions that do not exist');
  for (const [family, { adult, child = [] }] of Object.entries(OWN_DOCTORS)) {
    assert.ok(adult.length >= 1 && adult.length <= 2 && child.length <= 2, family);
    for (const kind of [...adult, ...child]) assert.ok(isDoctorType(kind), `${family}: ${kind}`);
    assert.equal(new Set(adult).size, adult.length, family);
  }
});

test('a child starts with the child specialist; from 14 the adult suggestion is used', () => {
  assert.deepEqual(['infant', 'child_s', 'child', 'teen', 'adult'].map(isChildAge), [true, true, true, false, false]);
  for (const age of ['infant', 'child_s', 'child']) {
    assert.deepEqual(doctorKinds({ family: 'fever', age }), ['child']);
    assert.deepEqual(doctorKinds({ family: 'scabies', age }), ['child', 'skin']);
  }
  assert.deepEqual(doctorKinds({ family: 'fever', age: 'adult' }), ['medicine']);
  assert.deepEqual(doctorKinds({ family: 'acute_tonsillitis', age: 'teen' }), ['ent', 'medicine']);
  assert.deepEqual(ownDoctors('headache'), { adult: ['medicine', 'nerve'], child: ['child'] });
  assert.equal(ownDoctors('something-else'), null);
});

test("what the clinic chose in the admin panel replaces Veda's suggestion for that age only", () => {
  const chosen = { adult: 'heart', child: null };
  assert.deepEqual(doctorKinds({ family: 'fever', age: 'adult', chosen }), ['heart']);
  assert.deepEqual(doctorKinds({ family: 'fever', age: 'child', chosen }), ['child'], 'nothing chosen for children');
  assert.deepEqual(doctorKinds({ family: 'fever', age: 'child', chosen: { adult: null, child: 'skin' } }), ['skin']);
  assert.deepEqual(doctorKinds({ family: 'fever', age: 'adult', chosen: { adult: 'not-a-kind' } }), ['medicine'], 'a kind that does not exist is ignored');
  // A condition the clinic added itself has no family: only the clinic's choice is shown.
  assert.deepEqual(doctorKinds({ family: undefined, age: undefined, chosen: { adult: 'eye' } }), ['eye']);
  assert.deepEqual(doctorKinds({ family: undefined, age: undefined }), []);
});
