import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOCTOR_TYPES, DOCTOR_TYPE_IDS, doctorTypeName, isDoctorType, kindOfDoctor, kindsFrom } from './doctorTypes.js';

test('every kind of doctor has an id of its own and a name in both languages', () => {
  assert.equal(new Set(DOCTOR_TYPE_IDS).size, DOCTOR_TYPES.length);
  for (const kind of DOCTOR_TYPES) {
    assert.match(kind.id, /^[a-z]+$/);
    assert.ok(kind.en.length > 3 && /[\u0980-\u09ff]/.test(kind.bn), kind.id);
  }
  assert.equal(doctorTypeName('skin', 'en'), 'Skin specialist');
  assert.equal(doctorTypeName('skin', 'bn'), 'চর্মরোগ বিশেষজ্ঞ');
  assert.equal(doctorTypeName('nothing', 'en'), '');
  assert.equal(isDoctorType('ent'), true);
  assert.equal(isDoctorType('ENT'), false);
});

test("a doctor's kind is the one the admin chose, or else read from their specialization", () => {
  const kind = (specialization, doctor_type) => kindOfDoctor({ specialization, doctor_type });
  assert.equal(kind('Cardiologist', 'medicine'), 'medicine', 'the chosen kind wins');
  assert.equal(kind('Medicine', 'not-a-kind'), 'medicine', 'a kind that does not exist is ignored');
  for (const [typed, expected] of [
    ['Medicine Specialist', 'medicine'], ['General medicine', 'medicine'], ['Family medicine', 'medicine'], ['Internal Medicine', 'medicine'], ['General Physician', 'medicine'],
    ['Paediatrics', 'child'], ['Pediatrician', 'child'], ['Child Specialist', 'child'], ['শিশু বিশেষজ্ঞ', 'child'],
    ['Dermatology & Venereology', 'skin'], ['ENT', 'ent'], ['ENT & Head Neck Surgery', 'ent'], ['Otolaryngology', 'ent'],
    ['Respiratory Medicine', 'chest'], ['Chest Diseases', 'chest'], ['Gastroenterology', 'gastro'], ['Hepatology (Liver)', 'gastro'],
    ['Urology', 'urine'], ['Nephrology', 'urine'], ['Neuromedicine', 'nerve'], ['Psychiatry', 'mind'],
    ['Orthopaedic Surgery', 'bone'], ['Physical Medicine & Rehabilitation', 'bone'], ['Cardiology', 'heart'], ['Diabetes & Endocrinology', 'diabetes'],
    ['Gynae & Obs', 'women'], ['Ophthalmology', 'eye'], ['Eye', 'eye'], ['Dental Surgery', 'dental'], ['General Surgery', 'surgery'],
  ]) assert.equal(kind(typed), expected, typed);
  // Words that only look like a kind: "consultant" and "department" hold the letters "ent".
  for (const typed of ['Consultant', 'Outpatient Department', 'Resident Medical Officer', 'Accident & Emergency', 'Environmental Health', '', undefined, 'Oncology']) assert.equal(kind(typed), null, String(typed));
  assert.equal(kindOfDoctor(null), null);
});

test('kinds named in an address are taken once each, and unknown ones are dropped', () => {
  assert.deepEqual(kindsFrom('ent,medicine'), ['ent', 'medicine']);
  assert.deepEqual(kindsFrom(' chest , chest,<script>,medicine '), ['chest', 'medicine']);
  assert.deepEqual(kindsFrom(null), []);
  assert.deepEqual(kindsFrom(''), []);
});
