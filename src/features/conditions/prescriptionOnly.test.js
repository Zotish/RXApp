import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionDatabase, resolveConditionForAge, agesAvailableFor } from '../../data/medicalData.js';
import { isAntibiotic, splitMedicines, redactAntibioticDoses } from './prescriptionOnly.js';

test('recognises antibiotic brands in any form and strength', () => {
  for (const name of [
    'Tab. Cefotil 500mg', 'Tab. Cefotil Plus 250mg', 'Syp. Cefotil Plus', 'Cefotil',
    'Cap. Doxin 100mg', 'Syp. Filmet', 'Tab. Flamyd 500mg', 'Cap. Fluclox 250mg', 'Syp. Zimax',
  ]) assert.equal(isAntibiotic(name), true, name);
});

test('does not flag non-antibiotics', () => {
  for (const name of [
    'Tab. Napa 500mg', 'Syp. Zox', 'Syp. Flamex', 'Syp. Uriset', 'Syp. Fexo',
    'Cap. Flugal 50mg', 'Tab. Valovir 500mg', 'Powder ORS', '', undefined,
  ]) assert.equal(isAntibiotic(name), false, String(name));
});

test('splits a list into shown medicines and antibiotics', () => {
  const meds = [{ name: 'Tab. Napa 500mg' }, { name: 'Tab. Zimax 500mg' }, { name: 'Syp. Fexo' }];
  const { shown, antibiotics } = splitMedicines(meds);
  assert.deepEqual(shown.map((m) => m.name), ['Tab. Napa 500mg', 'Syp. Fexo']);
  assert.deepEqual(antibiotics.map((m) => m.name), ['Tab. Zimax 500mg']);
});

test('redaction strips dosing from antibiotics only', () => {
  const out = redactAntibioticDoses([
    { form: 'Tab.', name: 'Cefotil', dosage: '1+0+1', duration: '7 days', instructions: 'after meal' },
    { form: 'Tab.', name: 'Napa', dosage: '1+1+1', duration: '3 days' },
  ]);
  assert.deepEqual(out[0], { form: 'Tab.', name: 'Cefotil', prescription_only: true });
  assert.equal(out[1].dosage, '1+1+1');
});

test('the adult fever result keeps paracetamol but holds back its antibiotics', () => {
  const fever = conditionDatabase.find((c) => c.name === 'Fever' && (!c.family || c.familyPrimary));
  assert.ok(fever, 'fever condition exists');
  const adult = resolveConditionForAge(fever, 'adult');
  const { shown, antibiotics } = splitMedicines(adult.medicines);
  assert.ok(antibiotics.some((m) => /cefotil|zimax/i.test(m.name)), 'cefotil or zimax is held back');
  assert.ok(shown.some((m) => /napa/i.test(m.name)), 'paracetamol is still shown');
});

test('every condition and age resolves without throwing', () => {
  for (const condition of conditionDatabase) {
    for (const age of agesAvailableFor(condition)) {
      const resolved = resolveConditionForAge(condition, age);
      assert.doesNotThrow(() => splitMedicines(resolved?.medicines));
    }
  }
});
