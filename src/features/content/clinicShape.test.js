import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getLocalized } from '../../data/medicalData.js';
import { searchConditions } from '../conditions/conditionSearch.js';
import { chosenDoctorsFor, seekCareFor, shapeClinicContent } from './clinicShape.js';

const FROM_API = {
  conditions: [
    { id: 'dengue_fever', name: 'dengue fever', when_to_see_doctor: ['Bleeding from the gums'], when_to_see_doctor_bn: ['মাড়ি থেকে রক্ত পড়লে'], primary_care: ['Ignored for a built-in condition'] },
    { id: 'eye_strain', name: 'Eye strain', name_bn: 'চোখের ক্লান্তি', primary_care: ['Rest your eyes'], when_to_see_doctor: ['Sudden loss of sight'], match_symptoms: ['tired eyes'] },
    { id: 'fever', name: 'Fever', when_to_see_doctor: [], doctor_type: 'chest', doctor_type_child: 'not-a-kind' },
    { id: 'ear_ache', name: 'Ear ache', primary_care: ['Keep the ear dry'], doctor_type: 'ent', doctor_type_child: 'child' },
    { name: 'No id' },
  ],
  guides: [
    { id: 'nosebleed', title: 'Nosebleed', title_bn: 'নাক দিয়ে রক্ত', urgency: 'High', steps: ['Lean forward.', 'Pinch the nose.'], steps_bn: [] },
    { id: 'empty', title: 'Empty', steps: [] },
  ],
};
const content = shapeClinicContent(FROM_API, ['Fever', 'Dengue Fever']);

test('an entry named like a built-in condition only adds its warning signs', () => {
  assert.deepEqual(seekCareFor(content, 'Dengue Fever', 'en'), ['Bleeding from the gums']);
  assert.deepEqual(seekCareFor(content, 'Dengue Fever', 'bn'), ['মাড়ি থেকে রক্ত পড়লে']);
  assert.deepEqual(seekCareFor(content, 'Fever', 'en'), []);
  assert.deepEqual(seekCareFor({}, 'Fever', 'en'), []);
  assert.deepEqual(content.conditions.map((c) => c.name), ['Eye strain', 'Ear ache']);
});

test('a new condition can be searched by name, Bangla name and its own words', () => {
  const [extra] = content.conditions;
  assert.equal(extra.id, 'clinic-eye_strain');
  for (const typed of ['eye', 'চোখের', 'tired eyes']) assert.equal(searchConditions(typed, { database: content.conditions })[0]?.id, extra.id, typed);
  assert.deepEqual(getLocalized(extra, 'advice', 'bn'), ['Rest your eyes'], 'English is shown where no Bangla was typed');
});

test('a guide needs steps; Bangla falls back to English line by line', () => {
  assert.deepEqual(content.guides.map((g) => g.id), ['clinic-nosebleed']);
  const [guide] = content.guides;
  assert.equal(guide.urgency, 'moderate', 'only "critical" and "high" count as critical, in that spelling');
  assert.equal(getLocalized(guide, 'title', 'bn'), 'নাক দিয়ে রক্ত');
  assert.deepEqual(getLocalized(guide, 'steps', 'bn'), ['Lean forward.', 'Pinch the nose.']);
});

test("the clinic's choice of doctor goes to the built-in condition of that name, or stays with its own condition", () => {
  assert.deepEqual(chosenDoctorsFor(content, 'Fever'), { adult: 'chest', child: null }, 'a kind that does not exist counts as not chosen');
  assert.equal(chosenDoctorsFor(content, 'Dengue Fever'), null, 'nothing chosen for it');
  assert.equal(chosenDoctorsFor({}, 'Fever'), null);
  const ear = content.conditions.find((c) => c.name === 'Ear ache');
  assert.deepEqual(ear.doctors, { adult: 'ent', child: 'child' });
  assert.deepEqual(content.conditions.find((c) => c.name === 'Eye strain').doctors, { adult: null, child: null });
});

test('nothing from the server is still a valid, empty result', () => {
  assert.deepEqual(shapeClinicContent(), { conditions: [], warnings: {}, doctors: {}, guides: [] });
});
