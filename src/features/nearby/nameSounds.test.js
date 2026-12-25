/* Names by their sound (scripts/name-sounds.mjs, used when the country's places are built): one name in two scripts,
   or spelt two ways, has to come out the same, and two names must not. Each name here is one a source really has. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soundOf, soundsAlike, soundsWithin } from '../../../scripts/name-sounds.mjs';

const named = (name, name_bn = '') => ({ sound: soundOf(name), sound_bn: name_bn ? soundOf(name_bn) : '' });

test('a name sounds the same in Bangla and in Latin letters', () => {
  const pairs = [
    ['New Dhaka Modern Clinic', 'নিউ ঢাকা মডার্ন ক্লিনিক'],
    ['Ad-din Barrister Rafique-ul Huq Hospital', 'আদ-দ্বীন ব্যারিস্টার রফিক উল হক হাসপাতাল'],
    ['Mohammadbag Diagnostic & Consultation Center', 'মোহাম্মদবাগ ডায়াগনষ্টিক এন্ড কনসালটেশন সেন্টার'],
    ['Zinzira 20 bed hospital', 'জিনজিরা ২০ শয্যা হাসপাতাল'],
    ['Chowdhury General Hospital', 'চৌধুরী জেনারেল হাসপাতাল'],
    ['Square Hospitals Ltd.', 'স্কয়ার হসপিটালস লিমিটেড'],
    ['Bagerhat', 'বাগেরহাট'], // a hard "g" before an "e"
  ];
  for (const [latin, bangla] of pairs) assert.equal(soundOf(latin), soundOf(bangla), latin);
  assert.equal(soundOf('New Dhaka Modern Clinic'), 'n dk mdrn', 'what every clinic is called is left out');
});

test('two spellings of one name sound the same', () => {
  assert.equal(soundOf('Ad-din Berrister Rafiq-ul- Haque hospital'), soundOf('Ad-din Barrister Rafique-ul Huq Hospital'));
  assert.equal(soundOf('Popular Diagnostic Centre Ltd.'), soundOf('পপুলার ডায়াগনস্টিক সেন্টার লিঃ'));
  assert.equal(soundOf('ডায়াগনস্টিক'), soundOf('ডায়াগনষ্টিক'), 'one English word, spelt two ways in Bangla');
  assert.equal(soundOf('Chittagong Medical College Hospital'), soundOf('Chattogram Medical College Hospital'), 'a town with an old and a new name');
  assert.equal(soundOf('Dr. Sirajul Islam Medical College & Hospital (Pvt.) Ltd'), soundOf('Dr Sirajul Islam Medical College and Hospital'));
});

test('what tells two places apart is kept', () => {
  assert.notEqual(soundOf('Narsingdi Adhunik Eye Hospital'), soundOf('Narsingdi Adhunik Hospital'), '"eye" has no consonant, and still counts');
  assert.notEqual(soundOf('Al-Tareq Medical Center'), soundOf('Tarik Medical Centre'));
  assert.notEqual(soundOf('Rangpur Community Medical College'), soundOf('Rangpur Medical College'));
});

test('names are alike when they sound the same, a letter or two apart when they are long', () => {
  assert.equal(soundsAlike(named('New Dhaka Modern Clinic'), named('নিউ ঢাকা মর্ডান ক্লিনিক')), true, 'two letters changed places in a long name');
  assert.equal(soundsAlike(named('Ibn Sina Hospital & Diagnostic Keranigaj'), named('ইবনে সিনা হাসপাতাল এন্ড ডায়াগনোস্টিক কেরানীগঞ্জ')), true);
  assert.equal(soundsAlike(named('Karnaphuli Hospital', 'কর্ণফুলী হাসপাতাল'), named('কর্ণফুলী হসপিটাল')), true, 'the Bangla name counts too');
  // "Seba" and "Shuvo" are both "sb": too short to say anything, unless the caller asks for that little.
  assert.equal(soundsAlike(named('Seba Clinic'), named('Shuvo Clinic')), false);
  assert.equal(soundsAlike(named('Iraji Hospital'), named('ইরাজী হাসপাতাল')), false);
  assert.equal(soundsAlike(named('Iraji Hospital'), named('ইরাজী হাসপাতাল'), 2), true);
  assert.equal(soundsAlike(named('Padma General Hospital'), named('Meghna General Hospital')), false);
});

test('one name inside another, by a word or two', () => {
  assert.equal(soundsWithin(named('Chittagong Medical College Hospital CMCH'), named('Chattogram Medical College Hospital')), true);
  assert.equal(soundsWithin(named('Popular Hospital'), named('Popular Diagnostic Centre')), false, 'one word in common is not enough');
  assert.equal(soundsWithin(named('Dhaka National Medical College'), named('Dhaka Community Medical College')), false);
});
