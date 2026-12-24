import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, bmdcNumber, requestProblems, stepProblems } from './application.js';

const GOOD = {
  name: 'Dr. Amina Rahman', doctor_type: 'medicine', bmdc_number: 'a 12345', qualification: 'MBBS, FCPS (Medicine)', experience_years: '8',
  available_days: 'sat,sun,mon', available_hours: '18:00-21:00', consultation_fee: '500', bio: '',
};

test('a BMDC registration number is a few digits, with or without a letter in front', () => {
  assert.equal(bmdcNumber('A-12345'), 'A-12345');
  assert.equal(bmdcNumber(' a 12345 '), 'A-12345');
  assert.equal(bmdcNumber('a12345'), 'A-12345');
  assert.equal(bmdcNumber('6789'), '6789');
  for (const wrong of ['', null, 'A-', 'ABC-123', '1', '12345678', 'A-12 345', 'reg 123', '<b>1234</b>']) assert.equal(bmdcNumber(wrong), null, String(wrong));
});

test('a complete request has no problems, and each missing answer is named', () => {
  assert.deepEqual(requestProblems(GOOD), {});
  assert.deepEqual(Object.keys(requestProblems({})).sort(), ['available_days', 'available_hours', 'bmdc_number', 'doctor_type', 'name', 'qualification']);
  assert.ok(requestProblems({ ...GOOD, doctor_type: 'wizard' }).doctor_type);
  assert.ok(requestProblems({ ...GOOD, bmdc_number: 'not sure' }).bmdc_number);
  assert.ok(requestProblems({ ...GOOD, available_hours: '21:00-18:00' }).available_hours, 'the end must come after the start');
  assert.ok(requestProblems({ ...GOOD, available_days: 'someday' }).available_days);
  assert.ok(requestProblems({ ...GOOD, consultation_fee: '-5' }).consultation_fee);
  assert.ok(requestProblems({ ...GOOD, consultation_fee: '500 taka' }).consultation_fee);
  assert.ok(requestProblems({ ...GOOD, experience_years: '200' }).experience_years);
  // Experience, fee and the words about themselves may be left empty.
  assert.deepEqual(requestProblems({ ...GOOD, experience_years: '', consultation_fee: '', bio: undefined }), {});
});

test('a step only stops for its own fields', () => {
  assert.deepEqual(Object.keys(stepProblems({}, 0)).sort(), ['bmdc_number', 'doctor_type', 'name', 'qualification']);
  assert.deepEqual(Object.keys(stepProblems({}, 1)).sort(), ['available_days', 'available_hours']);
  assert.deepEqual(stepProblems(GOOD, 0), {});
  assert.equal(new Set(STEPS.flat()).size, STEPS.flat().length, 'no field is asked twice');
});
