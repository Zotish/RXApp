/* Regional, old-fashioned and hurriedly typed Bangla, read as standard words. The lines are of the kind that an
   independent writer gave in the test of 28 December 2026. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionKey } from '../conditions/conditionSearch.js';
import { bothNames } from './controls.js';
import { standardBangla } from './dialect.js';
import { understand } from './understand.js';

const same = (cases) => { for (const [said, plain] of Object.entries(cases)) assert.equal(standardBangla(said), plain.normalize('NFC'), said); };
const HOME = { path: '/', search: '' };
const what = (said) => { const a = understand(said, HOME); return a.kind === 'condition' ? conditionKey(a.condition) : a.kind === 'guide' ? `guide:${a.id}` : a.kind === 'screen' ? a.path : a.kind; };

test('the regular endings', () => same({
  'হাত পুইড়া গেছে': 'হাত পুড়ে গেছে', 'আঙুল কাইটা গেছে': 'আঙুল কেটে গেছে', 'হাত ভাইঙ্গা গেছে': 'হাত ভেঙ্গে গেছে', 'মনে করাইয়া দিও': 'মনে করিয়ে দিও', 'রাইখা দেন': 'রেখে দেন', 'রক্ত বন্ধ হইতাছে না': 'রক্ত বন্ধ হচ্ছে না',
  'কী করমু': 'কী করব', 'হইছে': 'হয়েছে', 'মাথাডা': 'মাথা', 'যেইডা ওইডা': 'যেইটা ওইটা', 'মুছিয়া দিন': 'মুছে দিন', 'চাইনা': 'চাই না', 'হাপে কামড় দিছে': 'সাপে কামড় দিয়েছে',
}));

test('standard words, names and poison stay as they are', () => {
  for (const said of ['ঠান্ডা লেগেছে', 'ভাইয়া', 'সাদিয়া রহমান', 'মারিয়া', 'বিষ খেয়ে ফেলেছে', 'সকাল আটটায় নাপা খাওয়ার কথা মনে করিয়ে দিও', 'ঢাকা মেডিকেল কলেজ', 'open the second one']) assert.equal(standardBangla(said), said.normalize('NFC'));
  assert.equal(standardBangla('পেটে বিষ করতাছে'), 'পেটে ব্যথা করছে'.normalize('NFC'), '"বিষ করে" is pain in much of the country');
});

test('a regional sentence does what the standard one does', () => {
  const cases = { 'মাথাডা ফাইটা যাইতাছে ব্যথায়': 'headache', 'আমার ফেটো বিষ করের, কিতা করতাম?': 'abdominal_pain', 'রানতে গিয়া গরম তেল ছিটকাইয়া হাত পুইড়া গেছে': 'guide:burns', 'আঁর ভাইরে হাপে কামড় দিছে': 'guide:snake_bite',
    'ছুরি দিয়া আঙুল কাইটা গেছে': 'guide:bleeding', 'একজন পইড়া গেছে, হাত মনে হয় ভাইঙ্গা গেছে': 'guide:fracture', 'sokal theke jr hoise': 'fever', 'hsptl kothay': '/nearby' };
  for (const [said, means] of Object.entries(cases)) assert.equal(what(said).replace('hospital-near', '/nearby'), means, said);
});

test('what is dictated is written down the way it was said', () => {
  const note = { path: '/my-health/journal/new', search: '', screen: { controls: [], fields: [{ names: bothNames('Note'), type: 'textarea', options: [], el: { value: '' } }], lines: [], sheet: false } };
  assert.deepEqual(understand('লেখো মাথাডা ব্যথা করতাছে', note), { kind: 'note', value: 'মাথাডা ব্যথা করতাছে' });
});
