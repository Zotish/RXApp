import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICTS_BN, UPAZILAS_BN_BY_HAND, areaNames, soundKey } from '../../../scripts/area-names.mjs';

const row = (upazila, union, bangla, district = 'Dinajpur') => ({ district, upazila, union, bangla });

test('every district has its Bangla name', () => {
  assert.equal(Object.keys(DISTRICTS_BN).length, 64);
  for (const [english, name] of Object.entries(DISTRICTS_BN)) assert.match(name, /^[\u0980-\u09ff]+$/, english);
  for (const [english, name] of Object.entries(UPAZILAS_BN_BY_HAND)) assert.match(name, /^[\u0980-\u09ff ]+$/, english);
});

test('a name sounds the same in both scripts, also with a nasal sign or "chh"', () => {
  assert.equal(soundKey('Char Sindur'), soundKey('চর সিন্দুর'));
  assert.equal(soundKey('Char Sindur'), soundKey('চরসিন্দুর'));
  assert.equal(soundKey('Fulchhari'), soundKey('ফুলছড়ি'));
  assert.notEqual(soundKey('Santhia'), soundKey('সাঁথিয়া'), 'the nasal sign is not a letter, so the reader tries it both ways');
});

test('an upazila and a union are read off the names of the facilities in them', () => {
  const names = areaNames([
    row('Birganj', 'Satair', 'প্রাণনগর কমিউনিটি ক্লিনিক, বীরগঞ্জ, দিনাজপুর।'),
    row('Birganj', 'Satair', 'চৌপুকুরিয়া কমিউনিটি ক্লিনিক - বীরগঞ্জ, দিনাজপুর।'),
    row('Birganj', '', 'বীরগঞ্জ উপজেলা স্বাস্থ্য কমপ্লেক্স'),
    row('Birganj', 'Mohanpur', 'মোহনপুর ইউনিয়ন উপ-স্বাস্থ্য কেন্দ্র'),
    row('Birganj', 'Mohanpur', 'মহনপুর ইউনিয়ন স্বাস্থ্য কেন্দ্র'),
    row('Birganj', 'Mohanpur', 'মোহনপুর ইউনিয়ন স্বাস্থ্য ও পরিবার কল্যাণ কেন্দ্র'),
    row('Birganj', 'Sujalpur', 'ইউনিয়ন স্বাস্থ্য ও পরিবার কল্যাণ কেন্দ্র, সুজালপুর, বীরগঞ্জ'),
    row('Birganj', 'Paltapur', 'খামারগ্রাম ইউনিয়ন উপ-স্বাস্থ্য কেন্দ্র'),
    row('Pabna Sadar', 'Dogachhi', 'দোগাছী ইউনিয়ন স্বাস্থ্য কেন্দ্র', 'Pabna'),
    row('Santhia', 'Karanja', 'করঞ্জা ইউনিয়ন স্বাস্থ্য কেন্দ্র, সাঁথিয়া', 'Pabna'),
    row('Santhia', '', 'সাঁথিয়া উপজেলা স্বাস্থ্য কমপ্লেক্স', 'Pabna'),
  ]);
  assert.equal(names.upazila('Dinajpur', 'Birganj'), 'বীরগঞ্জ');
  assert.equal(names.upazila('Pabna', 'Santhia'), 'সাঁথিয়া', 'the nasal sign is an "n" in English');
  assert.equal(names.union('Dinajpur', 'Birganj', 'Mohanpur'), 'মোহনপুর', 'the spelling most facilities use');
  assert.equal(names.union('Dinajpur', 'Birganj', 'Sujalpur'), 'সুজালপুর', 'between commas, after what the facility is');
  assert.equal(names.union('Pabna', 'Pabna Sadar', 'Dogachhi'), 'দোগাছী', '"chh" is one letter');
  // A facility that is named after another place says nothing about its union; a union nobody spells out has no Bangla name.
  assert.equal(names.union('Dinajpur', 'Birganj', 'Paltapur'), null);
  assert.equal(names.union('Dinajpur', 'Birganj', 'Satair'), null);
  assert.equal(names.union('Dinajpur', 'Birganj', 'Nowhere'), null);
  assert.equal(names.upazila('Dinajpur', 'Nowhere'), null);
});

test('what needs no reading: a district town, a city thana, a numbered ward', () => {
  const names = areaNames([row('Bogura Sadar', 'Urban Ward No-04', 'একটি ক্লিনিক', 'Bogura')]);
  assert.equal(names.upazila('Bogura', 'Bogura Sadar'), 'বগুড়া সদর');
  assert.equal(names.upazila('Dhaka', 'Kadamtali'), 'কদমতলী');
  assert.equal(names.upazila('Chattogram', 'Lohagara'), 'লোহাগাড়া', 'written unlike the Lohagara of Narail');
  assert.equal(names.union('Bogura', 'Bogura Sadar', 'Urban Ward No-04'), 'পৌর ওয়ার্ড ৪');
  assert.equal(names.union('Bogura', 'Bogura Sadar', 'Urban Ward No-12 (part)'), 'পৌর ওয়ার্ড ১২');
});
