/* A reminder must never tell someone to take a medicine at an hour its own page does not give. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { agesAvailableFor, conditionDatabase, resolveConditionForAge } from '../../data/medicalData.js';
import { doseTimes } from './doseTimes.js';
import { splitMedicines } from './prescriptionOnly.js';

const at = (dose, timing = '', duration = '') => { const { times, ifNeeded } = doseTimes({ dose, timing, duration }); return `${times.join(' ') || '-'}${ifNeeded ? ' if needed' : ''}`; };

test('the times of a dose, as the clinic writes it', () => {
  assert.equal(at('১+০+১'), '08:00 20:00');
  assert.equal(at('০+০+১', 'খাবার আগে'), '20:00', 'once, at night, and not in the morning');
  assert.equal(at('১+০+০'), '08:00');
  assert.equal(at('১+১+১'), '08:00 14:00 20:00');
  assert.equal(at('২ চামচ x ৩ বার'), '08:00 14:00 20:00');
  assert.equal(at('১/২ চামচ x ২ বার'), '08:00 20:00', 'half a spoon is no pattern of the day');
  assert.equal(at('১ চামচ x রাতে'), '20:00');
  assert.equal(at('আক্রান্ত স্থানে দিনে ৪ বার'), '08:00 12:00 16:00 20:00');
  assert.equal(at('০+০+১', 'সন্ধ্যা ৭ টায় খাবেন'), '19:00', 'the hour that is written');
});

test('what is only for when it is needed is not taken every day unasked', () => {
  assert.equal(at('১+১+১', 'জ্বর হলে', 'As needed'), '08:00 14:00 20:00 if needed');
  assert.equal(at('১+০+১', 'খাবার আগে (৩ দিন পর জ্বর না কমলে)', '১০ দিন'), '08:00 20:00 if needed');
  assert.equal(at('২ চামচ x ৩ বার', 'পায়খানা নরম হলে বন্ধ', '১০ দিন'), '08:00 14:00 20:00', 'when to stop is not "if needed"');
  assert.equal(at('২ চামচ x ৩ বার', 'পায়খানা কসা হলে খাবেন, পায়খানা নরম হলে বন্ধ'), '08:00 14:00 20:00 if needed');
});

test('what is not taken by the clock every day has no times', () => {
  assert.equal(at('প্রতিবার পায়খানার পর', 'খাবেন'), '-');
  assert.equal(at('০+০+১', '১ম দিন এবং ৭ম দিন ১টি করে খাবেন', '১ম দিন ও ৭ম দিন'), '-');
  assert.equal(at('প্রতিদিন গোসল করবেন', 'প্রতিদিন গোসল করবেন'), '-');
});

test('every page with medicines has at least one that a reminder can be set for, and "1+0+1" is never anything else', () => {
  let pages = 0;
  for (const condition of conditionDatabase) {
    for (const age of agesAvailableFor(condition)) {
      const { shown } = splitMedicines(resolveConditionForAge(condition, age).medicines || []);
      if (!shown.length) continue;
      pages += 1;
      assert.ok(shown.some((m) => doseTimes(m).times.length), `${condition.name} ${age}`);
      for (const m of shown) {
        const digits = String(m.dose).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).match(/^(\d)\+(\d)\+(\d)$/);
        const { times } = doseTimes(m);
        if (!digits || !times.length || /টায়/.test(m.timing.normalize('NFC'))) continue;
        assert.deepEqual(times, ['08:00', '14:00', '20:00'].filter((x, i) => digits[i + 1] !== '0'), `${condition.name} ${age} ${m.name} ${m.dose}`);
      }
    }
  }
  assert.ok(pages > 300);
});
