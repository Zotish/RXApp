import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isCarePlace, plainName, splitScripts, tidyName } from './placeRules.js';

test('names compare without capitals and punctuation', () => {
  assert.equal(plainName('Square Hospitals Ltd.'), plainName('square  hospitals, LTD'));
  assert.equal(plainName('Enam Medical College & Hospital'), 'enam medical college and hospital');
  assert.equal(plainName('স্কয়ার হাসপাতাল'), 'স্কয়ার হাসপাতাল');
  assert.equal(plainName(null), '');
});

test('only places a sick person can be sent to are listed', () => {
  for (const name of ['Dhaka Medical College Hospital', 'Community Clinic', 'Popular Diagnostic Centre', 'কমিউনিটি ক্লিনিক', 'Kriya, Drug Rehabilitation Center', 'Bangladesh Eye Hospital', 'Popular Diagnostic Center Ltd Unit-2',
    '5 No Ward Community Clinic', 'City Hospital, Block E', 'Asgar Ali Hospital Emergency Department', 'School Health Clinic', 'Tulatoly Eye Care, Tulatoli Road', 'BRAC', 'C R P',
    'Dr. M R Khan Shishu Hospital', 'Dr. Sirajul Islam Medical College', 'Dream Hospital', 'Pro Health Clinic', 'ডাঃ আজমল হাসপাতাল']) {
    assert.equal(isCarePlace(name), true, name);
  }
  for (const name of ['', 'ab', null, 'Muktagachha Animal Hospital', 'Upazilla Veterinary Hospital', 'Vet-RX', 'উপজেলা প্রাণী হাসপাতাল', 'Hijama Center Chittagong', 'A G Homeo Clinic',
    'Medona Dental Clinic', 'Modern Physiotherapy', 'Meherun Homeo Pharmacy', 'Advanced Laser Cosmetic and Skin Care Center', 'D Block, BMU', 'BSMMU Outdoor 1 (Medicine)',
    'Neuro ICU, IBN SINA HOSPITAL', 'IBN Sina (Building 6)', 'Square hospital extension bldg', 'Islami Bank Hospital Buding 5', 'Apollo Hospital Information Center', 'PG Nursing Department', 'Cabin Block',
    'Physical Medicine and Rehabilitation Ward', 'Bunagati High School', 'Icddrb field office', 'road to MC 2', 'Life save Blood bank', 'TOWHID MEDICIN CORNER', 'tyu', 'ghdgn', 'Haji Guest House', 'Hospital Main Gate, Rajshahi', 'City Dentel',
    'Dr. Md. Rezaul Karim', 'Pro.Dr.Md. Mohsin Kawser', 'DR.PRANOB KARMAKER, MD (Cardiology)', 'Dr Nighat Rahman Chamber', 'Chowdury Doctors Chamber', 'ডাঃ রফিকুল ইসলাম']) {
    assert.equal(isCarePlace(name), false, String(name));
  }
});

test('an address after a long name is taken off it', () => {
  assert.deepEqual(tidyName('South Point Hospital, Agrabad Access Rd, Chotopool, Chattogram'), { name: 'South Point Hospital', rest: 'Agrabad Access Rd, Chotopool, Chattogram' });
  assert.deepEqual(tidyName('ICDDR, B Tuberculosis Diagnosis and Treatment Centre, Shop-06, Shardar Plaza, Chattogram'), { name: 'ICDDR, B Tuberculosis Diagnosis and Treatment Centre', rest: 'Shop-06, Shardar Plaza, Chattogram' });
  assert.deepEqual(tidyName('Sadar Hospital,  Natore'), { name: 'Sadar Hospital, Natore', rest: '' }, 'a short name keeps its town');
  assert.deepEqual(tidyName('Alpha Clinic, Mohadevpur, Naogaon'), { name: 'Alpha Clinic', rest: 'Mohadevpur, Naogaon' }, 'two commas are an address');
  assert.deepEqual(tidyName('Alif General Hospital, Hospital'), { name: 'Alif General Hospital', rest: '' }, 'the kind of place is not part of the name');
  assert.deepEqual(tidyName('Dhaka Medical College Hospital, Government hospital, Secretariat Rd, Dhaka'), { name: 'Dhaka Medical College Hospital', rest: 'Secretariat Rd, Dhaka' });
  assert.deepEqual(tidyName('National Institute of Traumatology and Orthopaedic Rehabilitation'), { name: 'National Institute of Traumatology and Orthopaedic Rehabilitation', rest: '' });
});

test('a name written in both scripts gives one name for each language', () => {
  assert.deepEqual(splitScripts('ABC Eye Hospital এবিসি চক্ষু হাসপাতাল'), { latin: 'ABC Eye Hospital', bangla: 'এবিসি চক্ষু হাসপাতাল' });
  assert.deepEqual(splitScripts('বারডেম হাসপাতাল (BIRDEM General Hospital)'), { latin: 'BIRDEM General Hospital', bangla: 'বারডেম হাসপাতাল' });
  assert.deepEqual(splitScripts('Anwara Nursing Home(আনোয়ারা নার্সিং হোম)'), { latin: 'Anwara Nursing Home', bangla: 'আনোয়ারা নার্সিং হোম' });
  assert.deepEqual(splitScripts('Popular Pharmacy পপুলার ফার্মেসী'), { latin: 'Popular Pharmacy', bangla: 'পপুলার ফার্মেসী' });
  assert.deepEqual(splitScripts('Dhaka Clinic'), { latin: 'Dhaka Clinic', bangla: '' });
  assert.deepEqual(splitScripts('একতা ক্লিনিক'), { latin: '', bangla: 'একতা ক্লিনিক' });
  assert.deepEqual(splitScripts('গালিব ডিজিটাল ডায়াগনস্টিক সেন্টার, Gopalpur'), { latin: '', bangla: 'গালিব ডিজিটাল ডায়াগনস্টিক সেন্টার, Gopalpur' }, 'one word is a place, not a second name');
});
