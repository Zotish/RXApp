/* Anything on a screen, by voice. The screens here are made up of the names real screens show (tour of 27 December 2026). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bothNames, contentWords, controlSaid, fieldSaid, inEnglish, isConsequential, needsAFinger, ordinalSaid, switchSaid, valueFor, writeSaid,
} from './controls.js';
import { dateSaid, timeSaid } from './times.js';
import { consonants } from './words.js';

const control = (name, kind = 'button', row = false) => ({ names: bothNames(name), kind, row });
const SCREEN = [
  control('Home', 'link'), control('রিমাইন্ডার যোগ করুন'), control('Save'), control('সন্ধ্যা ৬:০০', 'check', true), control('6:30 PM', 'check', true),
  control('Quiet hours', 'switch'), control('ঢাকা মেডিকেল কলেজ হাসপাতাল', 'link', true), control('Sign out'), control('Family', 'link'), control('Documents', 'link'),
  control('Privacy & settings', 'link'), control('My health', 'link'), control('Morning', 'check', true), control('Afternoon', 'check', true), control('Night', 'check', true),
];
const tapped = (said) => { const found = controlSaid(said, SCREEN); return found ? SCREEN[found.index].names[0] : null; };

test('a label has its name in the other language too', () => {
  assert.deepEqual(bothNames('Save'), ['Save', 'সংরক্ষণ']);
  assert.deepEqual(bothNames('সংরক্ষণ'), ['সংরক্ষণ', 'Save']);
  assert.deepEqual(bothNames('Dr. Eva Rahman'), ['Dr. Eva Rahman'], 'a name that is not a phrase of the app');
  assert.deepEqual(bothNames('constructor'), ['constructor'], 'not something every object has');
});

test('the words that carry a name, written one way', () => {
  assert.deepEqual(contentWords('সেভ করো'), ['save']);
  assert.deepEqual(contentWords('রিমাইন্ডার যোগ করুন'), contentWords('রিমাইন্ডার যোগ করো'));
  assert.deepEqual(contentWords('Mobile number (optional)'), ['mobile', 'number']);
  assert.deepEqual(contentWords('যান'), ['যান'], 'a name that is only such a word keeps it');
  assert.deepEqual(contentWords('সন্ধ্যা ছয়টা'), contentWords('সন্ধ্যা ৬:০০'));
  assert.deepEqual(contentWords('সাড়ে ছয়টা'), ['6', '30']);
  assert.equal(inEnglish('মাই হেলথ'), 'my health');
});

test('a button or a row is tapped by its name, said the way people say it', () => {
  const cases = {
    'সেভ করো': 'Save', save: 'Save', 'রিমাইন্ডার যোগ করো': 'রিমাইন্ডার যোগ করুন', 'অ্যাড রিমাইন্ডার': 'রিমাইন্ডার যোগ করুন', 'হোমে যাও': 'Home', 'পরিবার': 'Family',
    'ফ্যামিলি খোলো': 'Family', 'সাইন আউট করো': 'Sign out', 'ঢাকা মেডিকেল': 'ঢাকা মেডিকেল কলেজ হাসপাতাল', 'সেটিংস': 'Privacy & settings',
    'সন্ধ্যা ছয়টা': 'সন্ধ্যা ৬:০০', 'সন্ধ্যা সাড়ে ছয়টা': '6:30 PM', 'সকাল': 'Morning', 'দুপুর': 'Afternoon', 'রাত': 'Night',
  };
  for (const [said, name] of Object.entries(cases)) assert.equal(tapped(said), name, said);
});

test('an English name read aloud, as the recogniser writes it in Bangla letters, is told by its sound', () => {
  assert.equal(consonants('ডকুমেন্টস'), consonants('documents'));
  assert.equal(consonants('প্রাইভেসি'), consonants('privacy'));
  assert.equal(consonants('ফ্যামিলি'), consonants('family'));
  assert.equal(consonants('আওয়ার্স'), consonants('hours'));
  for (const [said, name] of Object.entries({ 'ডকুমেন্টস': 'Documents', 'প্রাইভেসি অ্যান্ড সেটিংস': 'Privacy & settings', 'মাই হেলথ': 'My health' })) assert.equal(tapped(said), name, said);
});

test('what the recogniser makes of common words still finds the button', () => {
  // Written for "সেভ করো", "সেভ করে দাও" and "বুকিং নিশ্চিত করুন" in the test of 27 December 2026.
  assert.equal(tapped('সেট করো'), 'Save');
  assert.equal(tapped('সেট করে'), 'Save');
  const review = [control('Confirm booking')];
  assert.deepEqual(controlSaid('বুকে নিশ্চিত করুন', review), { index: 0, exact: true });
  assert.equal(writeSaid('লেখক আগের রিপোর্ট আনতে হবে'), 'আগের রিপোর্ট আনতে হবে');
  for (const said of ['প্রথমের টা খোলো', 'প্রথমেরটা খোলো', 'প্রথমটা']) assert.equal(ordinalSaid(said), 0, said);
  assert.equal(ordinalSaid('শেষের টা খোলো'), -1);
  assert.equal(ordinalSaid('1 নং'), 0);
});

test('a sentence about something else taps nothing', () => {
  for (const said of ['আমার জ্বর হয়েছে', 'না', 'হাসপাতাল', 'ঢাকা', 'আমি ডাক্তার দেখাতে চাই', 'রিমাইন্ডার যোগ করে সেভ করো']) assert.equal(tapped(said), null, said);
});

test('a switch is set the way it was asked, and "বন্ধ করো" alone names no switch', () => {
  const set = (said) => { const found = switchSaid(said, SCREEN); return found ? `${SCREEN[found.index].names[0]}:${found.on ? 'on' : 'off'}` : null; };
  assert.equal(set('নীরব সময় চালু করো'), 'Quiet hours:on');
  assert.equal(set('নীরব সময় বন্ধ করো'), 'Quiet hours:off');
  assert.equal(set('turn on quiet hours'), 'Quiet hours:on');
  assert.equal(set('quiet hours off'), 'Quiet hours:off');
  assert.equal(set('কোয়ায়েট আওয়ার্স অন'), 'Quiet hours:on');
  assert.equal(set('বন্ধ করো'), null);
  assert.equal(set('নাক বন্ধ'), null);
  assert.equal(set('সেভ চালু করো'), null, 'not a switch');
});

test('the first, the third, the last of a list', () => {
  const cases = { 'প্রথমটা খোলো': 0, 'প্রথম': 0, 'দ্বিতীয় হাসপাতালটা': 1, '৩ নম্বর': 2, 'চার নম্বর': 3, 'the last one': -1, 'শেষেরটা': -1, 'second one': 1, 'number 2': 1 };
  for (const [said, nth] of Object.entries(cases)) assert.equal(ordinalSaid(said), nth, said);
  for (const said of ['first aid', 'প্রাথমিক চিকিৎসা', 'শেষে', 'জ্বর', 'প্রথম দিন থেকে জ্বর']) assert.equal(ordinalSaid(said), null, said);
});

const FIELDS = [
  { names: bothNames('Name'), type: 'text' }, { names: bothNames('Reminder'), type: 'text' }, { names: bothNames('Time'), type: 'time' }, { names: bothNames('Date'), type: 'date' },
  { names: bothNames('Note'), type: 'textarea' }, { names: bothNames('Email'), type: 'email' },
  { names: bothNames('Type'), type: 'select', options: [{ names: bothNames('Test report'), value: 'Test report' }, { names: bothNames('Prescription'), value: 'Prescription' }] },
  { names: bothNames('What is it about? (optional)'), type: 'textarea' },
];
const filled = (said) => { const found = fieldSaid(said, FIELDS); return found ? [FIELDS[found.index].names[0], found.value] : null; };

test('a box is named, and what follows is what to write, as it was said', () => {
  assert.deepEqual(filled('নাম রহিম উদ্দিন'), ['Name', 'রহিম উদ্দিন']);
  assert.deepEqual(filled('Name is Rahim Uddin'), ['Name', 'Rahim Uddin'], 'capitals are kept');
  assert.deepEqual(filled('রিমাইন্ডার নাপা'), ['Reminder', 'নাপা']);
  assert.deepEqual(filled('সময় সকাল ৮টা'), ['Time', 'সকাল ৮টা']);
  assert.deepEqual(filled('টাইম সাড়ে আটটা'), ['Time', 'সাড়ে আটটা']);
  assert.deepEqual(filled('নোট আগের রিপোর্ট আনতে হবে'), ['Note', 'আগের রিপোর্ট আনতে হবে']);
  assert.deepEqual(filled('নোট'), ['Note', ''], 'named alone: the app asks what to write');
  assert.deepEqual(filled('কী সমস্যা'), ['What is it about? (optional)', '']);
  assert.equal(filled('রিমাইন্ডার যোগ করুন'), null, 'a command about something of the same name');
  assert.equal(filled('জ্বর হয়েছে'), null);
});

test('"write …" gives the words to write', () => {
  assert.equal(writeSaid('লেখো জ্বর আর কাশি'), 'জ্বর আর কাশি');
  assert.equal(writeSaid('Type Fever and cough'), 'Fever and cough');
  assert.equal(writeSaid('জ্বর'), '');
});

test('a time as it is said', () => {
  const cases = { 'সকাল ৮টা': '08:00', 'সাড়ে আটটা': '08:30', 'পৌনে সাতটা': '06:45', 'রাত ৯টা ১৫': '21:15', 'বিকেল ৪টা': '16:00', 'রাত ২টা': '02:00', 'রাত ১২টা': '00:00',
    'দুপুর ১২টা': '12:00', '8:30 pm': '20:30', '8:05 am': '08:05', 'six thirty': '06:30', '10 pm': '22:00', hello: '' };
  for (const [said, time] of Object.entries(cases)) assert.equal(timeSaid(said), time, said);
});

test('a date as it is said', () => {
  const today = new Date(2026, 11, 27);
  const cases = { 'আজ': '2026-12-27', 'আগামীকাল': '2026-12-28', 'কাল': '2026-12-28', 'গতকাল': '2026-12-26', 'গত কাল': '2026-12-26', 'পরশু': '2026-12-29', '২৮ ডিসেম্বর': '2026-12-28',
    '5 January 2027': '2027-01-05', '২০ তারিখ': '2026-12-20', '31 ফেব্রুয়ারি': '', hello: '' };
  for (const [said, date] of Object.entries(cases)) assert.equal(dateSaid(said, today), date, said);
  assert.equal(dateSaid('আগামীকাল', new Date(2026, 11, 31)), '2027-01-01', 'over the end of a year');
});

test('what was said becomes the value a box takes, or the reason it cannot', () => {
  assert.deepEqual(valueFor(FIELDS[2], 'সকাল ৮টা'), { value: '08:00' });
  assert.deepEqual(valueFor(FIELDS[2], 'পরে'), { why: 'time' });
  assert.deepEqual(valueFor(FIELDS[3], 'কাল', new Date(2026, 11, 27)), { value: '2026-12-28' });
  assert.deepEqual(valueFor(FIELDS[6], 'প্রেসক্রিপশন'), { value: 'Prescription', shown: 'Prescription' });
  assert.deepEqual(valueFor(FIELDS[6], 'এক্সরে'), { why: 'choice' });
  assert.deepEqual(valueFor({ type: 'number' }, 'বারো বছর'), { value: '12' });
  assert.deepEqual(valueFor(FIELDS[5], 'rahim at gmail dot com'), { why: 'typed' }, 'an email address is never taken by voice');
  assert.deepEqual(valueFor({ type: 'password' }, 'x'), { why: 'typed' });
  assert.deepEqual(valueFor(FIELDS[0], ' রহিম '), { value: 'রহিম' });
});

test('the app asks before a tap that deletes, sends or ends something, and leaves to the finger what a browser only opens for one', () => {
  for (const name of ['Delete', 'মুছে ফেলুন', 'ইতিহাস মুছুন', 'Clear history', 'Sign out', 'সাইন আউট', 'Cancel visit', 'Confirm booking', 'বুকিং নিশ্চিত করুন', 'Send request', 'Decline']) assert.equal(isConsequential(name), true, name);
  for (const name of ['Save', 'সংরক্ষণ', 'Cancel', 'বাতিল', 'Continue', 'Add reminder', 'Back']) assert.equal(isConsequential(name), false, name);
  for (const name of ['Upload photo', 'ছবি বা ফাইল যোগ করুন', 'Download PDF', 'Share']) assert.equal(needsAFinger(name), true, name);
  assert.equal(needsAFinger('Save'), false);
});
