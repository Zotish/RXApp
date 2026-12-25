/* The rules that decide whether a place the map's search answers with is the hospital that was asked for
   (scripts/map-names.mjs, used when the country's places are built). Each case here is an answer the search really gave. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALSO_CALLED, alsoCalled, isTheHospital, searchesFor, telling } from '../../../scripts/map-names.mjs';

const hospital = { category: 'amenity', type: 'hospital', lat: 23.6, lon: 89.84 };
const asked = (name, district, upazila = `${district} Sadar`, name_bn = '') => ({ name, name_bn, district, upazila, near: [23.6, 89.84], reachKm: 12 });

test('a name is told apart by the words that say which hospital it is', () => {
  assert.deepEqual(telling('Jamalpur 250 Beded General Hospital'), ['jamalpur']);
  assert.deepEqual(telling('National Institute Of Cardiovascular Disease (NICVD)'), ['national', 'institute', 'cardiovascular', 'disease']);
  assert.deepEqual(telling('Fulbari Upazila Health Complex'), telling('Phulbari Upazilla Health complex'), 'one name, written two ways');
  assert.deepEqual(telling('Jessore 250 bed General Hospital'), telling('Jashore General Hospital'), 'a town with an old and a new spelling');
  assert.deepEqual(telling('খালিয়াজুরী উপজেলা স্বাস্থ্য কমপ্লেক্স', true), ['খালিয়াজুরী', 'উপজেলা', 'স্বাস্থ্য', 'কমপ্লেক্স']);
  assert.deepEqual(telling('M.A.G Osmani Medical College Hospital'), telling('MAG Osmani Medical College Hospital'), 'initials are one word however they are typed');
});

test('a hospital asked for by its own name is only found under that name', () => {
  const same = [
    ['Sher-e-bangla Medical College Hospital', 'Barishal', { ...hospital, category: 'building', name: 'শের-ই-বাংলা মেডিকেল কলেজ হাসপাতাল', name_en: 'Sher-E Bangla Medical College Hospital' }],
    ['National Institute Of Cardiovascular Disease (NICVD)', 'Dhaka', { ...hospital, name: 'National Institute of Cardiovascular Diseases' }],
    ['Mugda Medical College Hospital, Dhaka', 'Dhaka', { ...hospital, name: 'Mugda Medical College & Hospital' }],
    ['Combined Military Hospital, Dhaka', 'Dhaka', { ...hospital, name: 'Combined Military Hospital (CMH)' }],
    ['Railway General Hospital. Komlapur, Dhaka', 'Dhaka', { ...hospital, name: 'Railway General Hospital' }],
    ['Gausul Azam BNSB eye Hospital, Dinajpur', 'Dinajpur', { ...hospital, name: 'Gausul Azam BNSB Eye Hospital' }],
  ];
  for (const [name, district, answer] of same) assert.equal(isTheHospital(answer, asked(name, district)), true, name);
  const other = [
    ['Faridpur General Hospital', 'Faridpur', { ...hospital, name: 'Faridpur Shamorita General Hospital Ltd.' }],
    ['Netrokona District Hospital', 'Netrokona', { ...hospital, name: 'Mission Hospital Netrokona' }],
    ['Thakurgaon District Hospital', 'Thakurgaon', { ...hospital, name: 'Grameen Eye Hospital Thakurgaon' }],
    ['Rajshahi Medical College Hospital', 'Rajshahi', { ...hospital, name: 'Hospital Main Gate,Rajshahi' }],
    ['Pirojpur District Hospital', 'Pirojpur', { category: 'leisure', type: 'pitch', lat: 23.6, lon: 89.84, name: 'Old Hospital Field' }],
    ['Jashore Medical College Hospital', 'Jashore', { ...hospital, name: 'Ad-din Sakina Medical College and Hospital' }],
    ['Pabna Medical College Hospital', 'Pabna', { category: 'amenity', type: 'college', lat: 23.6, lon: 89.84, name: 'Pabna Medical College' }],
    ['Dhaka Medical College Hospital', 'Dhaka', { ...hospital, lat: 24.4, name: 'Dhaka Medical College Hospital' }], // 90 km from where it should be
    ['Seba Hospital', 'Pabna', { category: 'shop', type: 'chemist', lat: 23.6, lon: 89.84, name: 'Seba Hospital' }],
  ];
  for (const [name, district, answer] of other) assert.equal(isTheHospital(answer, asked(name, district)), false, name);
});

test('a hospital the map knows under another name is looked for under that name too', () => {
  assert.equal(ALSO_CALLED.length, 12);
  const karmachari = asked('Sarkari Karmachari Hospital- Fulbaria', 'Dhaka', 'Ramna', 'সরকারি কর্মচারী হাসপাতাল');
  assert.equal(alsoCalled(karmachari).show, 'Sarkari Karmachari Hospital');
  assert.equal(searchesFor(karmachari).list[0].q, 'Government Employees Hospital, Dhaka');
  assert.equal(isTheHospital({ ...hospital, category: 'building', name: 'সরকারী কর্মচারী হাসপাতাল', name_en: 'Government Employees Hospital' }, karmachari), true);
  assert.equal(isTheHospital({ ...hospital, name: 'Government Employees Hospital Canteen' }, karmachari), false);
  assert.equal(alsoCalled(asked('Sarkari Karmachari Hospital', 'Rangpur')), null, 'only in its own district');
  // The map has the college only, and college and hospital are one place: no other college counts as its hospital.
  const national = asked('Dhaka National Medical College Hospital', 'Dhaka', '');
  const college = { category: 'amenity', type: 'college', lat: 23.6, lon: 89.84 };
  assert.equal(isTheHospital({ ...college, name: 'Dhaka National Medical College' }, national), true);
  assert.equal(isTheHospital({ ...college, name: 'Dhaka Central International Medical College' }, national), false);
  assert.equal(isTheHospital({ ...college, name: 'Pabna Medical College' }, asked('Pabna Medical College Hospital', 'Pabna')), false);
  const rangpur = asked('Rangpur Community Hospital Medical College Hospital', 'Rangpur');
  assert.equal(isTheHospital({ category: 'building', type: 'yes', lat: 23.6, lon: 89.84, name: 'Rangpur Community Medical Hospital' }, rangpur), true);
  assert.equal(isTheHospital({ ...hospital, name: 'Islami Bank Community Hospital' }, rangpur), false);
});

test('a hospital that moved is found where the map has its college, and a branch only in its own upazila', () => {
  // Keraniganj: the registry still has it on the point of its sister hospital across the river.
  const addin = asked('Bashundhara Ad-din Medical College Hospital', 'Dhaka', 'Keraniganj');
  const building = { category: 'building', type: 'college', lat: 23.6, lon: 89.84 };
  assert.equal(searchesFor(addin).list[0].q, 'Ad-din Momin Medical College, Dhaka');
  assert.equal(isTheHospital({ ...building, name: 'Ad-din Momin Medical College' }, addin), true);
  assert.equal(isTheHospital({ ...building, name: 'Ad-din Womens Medical College' }, addin), false);
  assert.equal(isTheHospital({ ...hospital, name: 'Ad-din Barrister Rafique-ul Huq Hospital' }, addin), false);
  // Two branches of one name in one district: each is its own place on the map.
  const sikder = (upazila) => asked('Zainul Haque Sikder Womens Medical College & Hospital', 'Dhaka', upazila);
  assert.equal(alsoCalled(sikder('Dhanmondi')).map, 'Sikder Medical College Hospital');
  assert.equal(alsoCalled(sikder('Gulshan')).map, 'Z.H. Sikder W.M.C. General and Cardiac Hospital');
  assert.equal(alsoCalled(sikder('Badda')), null);
  assert.equal(isTheHospital({ ...hospital, name: 'Sikder Medical College Hospital' }, sikder('Dhanmondi')), true);
  assert.equal(isTheHospital({ ...hospital, name: 'Sikder Medical College Hospital' }, sikder('Gulshan')), false);
});

test('a name is also asked for without what the registry adds to it', () => {
  // The map's search wants every word it is given: "… Hospital Ltd" finds nothing where the map says "… Hospital".
  const queries = (name, district) => searchesFor(asked(name, district)).list.map(({ q }) => q);
  assert.deepEqual(queries('United Medical College Hospital Ltd', 'Dhaka'), ['United Medical College Hospital Ltd, Dhaka', 'United Medical College Hospital, Dhaka']);
  assert.deepEqual(queries('National Institute Of Ophthalmology (NIO)', 'Dhaka'), ['National Institute Of Ophthalmology (NIO), Dhaka', 'National Institute Of Ophthalmology, Dhaka']);
  assert.deepEqual(queries('Mugda Medical College Hospital', 'Dhaka'), ['Mugda Medical College Hospital, Dhaka'], 'nothing to leave out: asked once');
  assert.equal(isTheHospital({ ...hospital, category: 'building', name: 'United Medical College Hospital (Madani Ave, Badda)' }, asked('United Medical College Hospital Ltd', 'Dhaka')), true);
});

test('a district hospital is also looked for as "the hospital of its district", and is not taken for a medical college', () => {
  const jamalpur = asked('Jamalpur 250 Beded General Hospital', 'Jamalpur');
  assert.deepEqual(searchesFor(jamalpur).list.map((s) => s.q), ['Jamalpur 250 Beded General Hospital, Jamalpur', 'District Hospital, Jamalpur', 'Sadar Hospital, Jamalpur', 'General Hospital, Jamalpur']);
  // Named after a town that is not its district: only its own name will do.
  assert.deepEqual(searchesFor(asked('Ullapara Sadar 30 bed Hospital', 'Sirajganj', 'Ullapara')).list.map((s) => s.q), ['Ullapara Sadar 30 bed Hospital, Sirajganj']);
  assert.deepEqual(searchesFor(asked('Square Hospital', 'Dhaka')).list.map((s) => s.q), ['Square Hospital, Dhaka']);
  for (const name of ['Jamalpur General Hospital', 'Adhunik Sadar Hospital, Hospital', 'Jamalpur Sadar Hospital জামালপুর সদর হাসপাতাল', 'Jamalpur Govt: Hospital']) {
    assert.equal(isTheHospital({ ...hospital, name }, jamalpur, 'district'), true, name);
  }
  for (const name of ['Jamalpur Medical College Hospital', 'Jamalpur Upazila Health Complex', 'Jamalpur Apollo Hospital', 'Hazrat Shah Jamal General Hospital', 'Jamalpur Eye Hospital', 'জামালপুর চক্ষু হাসপাতাল']) {
    assert.equal(isTheHospital({ ...hospital, name }, jamalpur, 'district'), false, name);
  }
});

test('an upazila health complex is looked for by its upazila, and is not taken for a union\'s centre', () => {
  const ghior = asked('Ghior Upazila Health Complex', 'Manikganj', 'Ghior', 'ঘিওর উপজেলা স্বাস্থ্য কমপ্লেক্স');
  assert.deepEqual(searchesFor(ghior).list.map((s) => s.q), ['Upazila Health Complex, Ghior, Manikganj', 'ঘিওর উপজেলা স্বাস্থ্য কমপ্লেক্স']);
  for (const name of ['Upazila Health Complex', 'Ghior Upazilla Health Complex', 'ঘিওর উপজেলা স্বাস্থ্য কমপ্লেক্স']) assert.equal(isTheHospital({ ...hospital, name }, ghior, 'upazila'), true, name);
  for (const name of ['Baliakhora Union Health Sub Center', 'Ghior Diagnostic Centre', 'Shibalaya Upazila Health Complex']) assert.equal(isTheHospital({ ...hospital, name }, ghior, 'upazila'), false, name);
});
