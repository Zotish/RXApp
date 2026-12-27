import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOCTOR_TYPES, doctorTypeName, doctorTypeShort } from './doctorTypes.js';
import { consonants, doctorKindSaid, doctorsNamed } from './spoken.js';

const DOCTORS = [{ id: 1, name: 'Dr. Eva Rahman' }, { id: 2, name: 'Dr. Nabil Hasan' }, { id: 3, name: 'Dr. Sadia Karim' }, { id: 4, name: 'Prof. Md. Abdul Chowdhury' }];
const named = (words) => doctorsNamed(words, DOCTORS).map((d) => d.id);

test('a kind of doctor is understood as people say it', () => {
  const cases = { 'শিশু': 'child', 'শিশু বিশেষজ্ঞ': 'child', 'হৃদরোগ': 'heart', 'হৃদ রোগ': 'heart', 'হার্টের ডাক্তার': 'heart', 'মেডিসিন': 'medicine', 'চর্মরোগ': 'skin', 'গাইনি': 'women',
    'চোখের ডাক্তার': 'eye', 'দাঁতের ডাক্তার': 'dental', 'নাক কান গলা': 'ent', 'হাড়ের ডাক্তার': 'bone', Cardiology: 'heart', Medicine: 'medicine', kidney: 'urine' };
  for (const [said, kind] of Object.entries(cases)) assert.equal(doctorKindSaid(said), kind, said);
  assert.equal(doctorKindSaid('ডাক্তার ইভা'), null);
});

test('every kind is understood by its own name, in both languages', () => {
  for (const kind of DOCTOR_TYPES) {
    for (const language of ['bn', 'en']) {
      assert.equal(doctorKindSaid(doctorTypeName(kind.id, language)), kind.id, doctorTypeName(kind.id, language));
      assert.equal(doctorKindSaid(doctorTypeShort(kind.id, language)), kind.id, doctorTypeShort(kind.id, language));
    }
  }
});

test('a name said in Bangla finds the doctor whose name is kept in English letters', () => {
  assert.equal(consonants('রহমান'), consonants('Rahman'));
  assert.equal(consonants('চৌধুরী'), consonants('Chowdhury'));
  assert.equal(consonants('সাদিয়া'), consonants('Sadia'));
  assert.deepEqual(named('ইভা রহমান'), [1]);
  assert.deepEqual(named('ডাক্তার ইভা'), [1]);
  assert.deepEqual(named('নাবিল হাসান'), [2]);
  assert.deepEqual(named('সাদিয়া করিম'), [3]);
  assert.deepEqual(named('চৌধুরী'), [4]);
  assert.deepEqual(named('Dr Nabil'), [2]);
  assert.deepEqual(named('শিশু'), []);
  assert.deepEqual(named('ডাক্তার'), []);
});
