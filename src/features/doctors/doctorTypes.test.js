import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOCTOR_TYPES, DOCTOR_TYPE_IDS, doctorTypeName, doctorTypeShort, isDoctorType, kindOfDoctor, kindsFrom, specialityOf } from './doctorTypes.js';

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

test('a button gets the name without what its brackets explain', () => {
  assert.equal(doctorTypeShort('ent', 'en'), 'ENT specialist');
  assert.equal(doctorTypeShort('bone', 'en'), 'Orthopaedic specialist');
  assert.equal(doctorTypeShort('ent', 'bn'), 'নাক-কান-গলা বিশেষজ্ঞ');
  assert.equal(doctorTypeShort('women', 'bn'), 'স্ত্রীরোগ বিশেষজ্ঞ');
  assert.equal(doctorTypeShort('child', 'en'), 'Child specialist');
  assert.equal(doctorTypeShort('nope', 'en'), '');
  for (const kind of DOCTOR_TYPES) for (const language of ['en', 'bn']) assert.doesNotMatch(doctorTypeShort(kind.id, language), /[()]|^$|\s{2}/, `${kind.id} ${language}`);
});

test("a doctor's line is in the reader's language: what was typed, or the name of their kind", () => {
  // typed in English, as most are; the app has no Bangla for it, so a Bangla reader gets the kind
  assert.equal(specialityOf({ specialization: 'Child health' }, 'en'), 'Child health');
  assert.equal(specialityOf({ specialization: 'Child health' }, 'bn'), 'শিশু বিশেষজ্ঞ');
  // the app has its own Bangla for some ("General medicine"), which the caller passes in
  assert.equal(specialityOf({ specialization: 'General medicine' }, 'bn', 'সাধারণ মেডিসিন'), 'সাধারণ মেডিসিন');
  // typed in Bangla: it is the English reader who gets the kind
  assert.equal(specialityOf({ specialization: 'শিশু স্বাস্থ্য' }, 'bn'), 'শিশু স্বাস্থ্য');
  assert.equal(specialityOf({ specialization: 'শিশু স্বাস্থ্য' }, 'en'), 'Child specialist');
  // the kind the admin chose wins over what the words suggest
  assert.equal(specialityOf({ specialization: 'Sports injuries', doctor_type: 'bone' }, 'bn'), 'হাড় ও জোড়া (অর্থোপেডিক) বিশেষজ্ঞ');
  // no kind known: what was typed is all there is
  assert.equal(specialityOf({ specialization: 'Sports injuries' }, 'bn'), 'Sports injuries');
  // nothing typed: the kind, or nothing
  assert.equal(specialityOf({ doctor_type: 'ent' }, 'en'), 'ENT specialist (ear, nose, throat)');
  assert.equal(specialityOf({}, 'bn'), '');
  assert.equal(specialityOf(null, 'en'), '');
});
