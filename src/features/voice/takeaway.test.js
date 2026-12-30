/* What is to go, and what is not wanted. On 30 December 2026 "প্রেশারের ওষুধের রিমাইন্ডার মুছে দাও" made a new reminder of that name.
   A thing that is named opens its own page, whose own button asks first: nothing here is ever removed without a yes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { bothNames } from './controls.js';
import { fillReminder, reminderSaid } from './reminders.js';
import { understand } from './understand.js';

const named = (name, more = {}) => ({ name, names: bothNames(name), kind: 'button', row: false, ...more });
const row = (name) => named(name, { kind: 'link', row: true });
const box = (name, type = 'text') => ({ name, names: bothNames(name), type, options: [], el: { value: '' } });
const TABS = ['Home', 'First aid', 'Nearby', 'Doctors', 'Profile'].map((name) => named(name, { kind: 'link' }));
const on = (path, controls = [], fields = [], more = {}) => {
  const all = [...controls, ...TABS];
  return { path, search: '', doctors: [], ...more, screen: { controls: all, fields, lines: all.filter((c) => c.row), sheet: false } };
};
const HOME = on('/');
const REMINDERS = on('/reminders', [row('প্রেশারের ওষুধ'), row('নাপা'), row('Tab. Sergel 20mg'), named('Add reminder')]);
const FORM = on('/reminders/new', [named('Add another time'), named('Save')], [box('Reminder'), box('Time', 'time')]);
const FAMILY = on('/family', [row('আমি'), row('মা'), row('আব্বা'), named('Add family profile')]);
const NOTES = on('/my-health/journal', [row('রাত ১০টায় ১০২ জ্বর'), row('পরের বারের প্রশ্ন'), named('New note')]);
const VISITS = on('/appointments', [row('Dr. Eva Rahman'), row('Dr. Nabil Hasan'), named('Find a doctor')]);
/** "gone:নাপা", "tap:মা", or the kind alone. */
const what = (said, where) => {
  const action = understand(said, where);
  const name = action.index === undefined ? '' : where.screen.controls[action.index]?.name;
  return action.kind === 'line-gone' ? `gone:${name}` : action.kind === 'tap' ? `tap:${name}` : action.kind;
};
const check = (lines, where) => { for (const [said, wanted] of Object.entries(lines)) assert.equal(what(said, where), wanted, said); };

test('a line of a list is taken away by its name, its place, or a word of it', () => {
  check({ 'প্রেশারের ওষুধের রিমাইন্ডার মুছে দাও': 'gone:প্রেশারের ওষুধ', 'নাপার রিমাইন্ডারটা বাদ দাও': 'gone:নাপা', 'নাপা মুইছা দেন': 'gone:নাপা', 'নাপার অ্যালার্ম বন্ধ করো': 'gone:নাপা',
    'delete the napa reminder': 'gone:নাপা', 'amar sergel er reminder ta muche den': 'gone:Tab. Sergel 20mg', '২ নম্বরটা মুছে দাও': 'gone:নাপা',
    'রিমাইন্ডার মুছে দাও': 'gone-which', 'কমেটের রিমাইন্ডার মুছে দাও': 'gone-which' }, REMINDERS);
  assert.deepEqual(['রিমাইন্ডার মুছে দাও', 'কমেটের রিমাইন্ডার মুছে দাও'].map((said) => understand(said, REMINDERS).named), [false, true], 'the app says so when a name is not on the list');
  check({ 'আব্বার প্রোফাইল মুছে দাও': 'gone:আব্বা', 'মা কে বাদ দাও': 'gone:মা', 'আম্মারটা ডিলিট করো': 'gone:মা' }, FAMILY);
  check({ 'জ্বরের নোটটা মুছে দাও': 'gone:রাত ১০টায় ১০২ জ্বর', 'প্রশ্নেরটা ডিলিট করো': 'gone:পরের বারের প্রশ্ন' }, NOTES);
  check({ 'ডাক্তার ইভারটা বাতিল করো': 'gone:Dr. Eva Rahman', 'cancel dr nabil': 'gone:Dr. Nabil Hasan' }, VISITS);
  check({ 'নাপা': 'gone:নাপা', 'প্রথমটা': 'gone:প্রেশারের ওষুধ', 'না': 'write-no', 'থাক': 'write-no', 'না না লাগবে না': 'write-no' }, { ...REMINDERS, asked: 'gone' });
});

test('from another screen its list is opened, and the same sentence is read again there', () => {
  for (const [said, path] of Object.entries({ 'প্রেশারের ওষুধের রিমাইন্ডার মুছে দাও': '/reminders', 'cancel my napa reminder': '/reminders', 'নাপার রিমাইন্ডার আর লাগবে না': '/reminders',
    'জ্বরের নোটটা মুছে দাও': '/my-health/journal', 'আব্বার প্রোফাইলটা মুছে দাও': '/family', 'ডাক্তার ইভার অ্যাপয়েন্টমেন্টটা বাতিল করো': '/appointments' })) {
    assert.deepEqual(understand(said, HOME), { kind: 'screen', path, next: said, quiet: true }, said);
  }
  assert.equal(understand('আমার অ্যাকাউন্ট ডিলিট করো', HOME).path, '/settings/delete-account');
  check({ 'ভয়েস বন্ধ করো': 'stop', 'বন্ধ করো': 'stop' }, HOME);
});

test('to see something is not to add it', () => {
  check({ 'রিমাইন্ডার দেখাও': 'here', 'show my reminders': 'here', 'reminder dekhao': 'here', 'নাপার রিমাইন্ডার দেখাও': 'tap:নাপা', 'রিমাইন্ডার যোগ করো': 'tap:Add reminder' }, REMINDERS);
  check({ 'মায়ের প্রোফাইল দেখাও': 'tap:মা', 'বাবার প্রোফাইল': 'tap:আব্বা', 'বউয়ের প্রোফাইল খোলো': 'person', 'আম্মার নামে একটা প্রোফাইল খুলব': 'person' }, FAMILY);
});

test('while the app asks for a name, an order is an order and an illness is an illness', () => {
  const asked = { ...FORM, asked: 'write', pending: { index: 0, names: bothNames('Reminder') } };
  check({ 'হাসপাতাল দেখাও': 'screen', 'হোমে যাও': 'tap:Home', 'জ্বরের ওষুধ দেখাও': 'condition', 'বুকে ব্যথা করছে': 'not-in-veda', 'হাত পুড়ে গেছে': 'guide' }, asked);
  for (const name of ['প্রেশারের ওষুধ', 'ডাক্তার দেখানো', 'বুকে ব্যথার ওষুধ', 'রক্তের রিপোর্ট আনতে যাওয়া']) assert.equal(understand(name, asked).name, name);
  const note = { ...on('/my-health/journal/new', [named('Save note')], [box('Title (optional)'), box('Note', 'textarea')]), asked: 'write', pending: { index: 1, names: bothNames('Note') } };
  check({ 'বুকে ব্যথা করছে': 'write', 'ডাক্তার দেখাও': 'write' }, note);
});

test('a name that was taken back, and a name that is none', () => {
  assert.equal(understand('না না, নাপা না, নাপা এক্সট্রা', FORM).name, 'নাপা এক্সট্রা');
  assert.equal(understand('না, কমেট না, সেকলো', FORM).name, 'সেকলো');
  assert.equal(understand('সকাল ৮টার বদলে ৯টায় করো, আগেরটা বাদ দাও', FORM).name, '');
  assert.equal(fillReminder({ id: '', name: 'নাপা', times: ['08:00'] }, reminderSaid('ওষুধের রিমাইন্ডার দাও'), []).form.name, 'নাপা');
});

test('what is not needed is not opened, and what is wanted beside it is', () => {
  check({ 'ডাক্তার লাগবে না': 'chat', 'অ্যাম্বুলেন্স লাগবে না': 'chat', 'অ্যাম্বুলেন্স লাগবে': 'emergency', 'হাসপাতাল লাগবে না, ডাক্তার দেখাও': 'tap:Doctors', 'আমার জ্বর আইছে, হাসপাতাল লাগবে না': 'condition',
    'অ্যাম্বুলেন্স লাগবে না আগুন লাগছে': 'emergency' }, HOME);
  assert.equal(what('রিমাইন্ডার লাগবে না', FORM), 'leave');
});

test('while a window asks about one thing, another name is no yes', () => {
  const asks = (behind, title = 'রিমাইন্ডার সরাবেন?', path = '/reminders/new') => ({ path, search: '', doctors: [], sheetTitle: title, behind,
    screen: { controls: [named('বন্ধ করুন'), named('সরান')], fields: [], lines: [], sheet: true } });
  const pressure = asks('রিমাইন্ডার বদলান রিমাইন্ডার সময় সেভ করুন রিমাইন্ডার সরান প্রেশারের ওষুধ 21:00');
  assert.deepEqual(understand('কমেটের রিমাইন্ডার মুছে দাও', pressure), { kind: 'screen', path: '/reminders', next: 'কমেটের রিমাইন্ডার মুছে দাও', quiet: true });
  assert.equal(understand('কমেট মুছে দাও', pressure).kind, 'sheet-ask');
  for (const yes of ['হ্যাঁ', 'হ্যাঁ মুছে দাও', 'সরাও', 'প্রেশারের ওষুধের রিমাইন্ডার মুছে দাও', 'হ্যাঁ ভাই ডিলিট করো', 'ওকে সরিয়ে দেন', 'হ সরায়া দেন', 'yes delete it', 'hae muche den', 'একদম মুছে ফেলো', 'এটাই মুছে দাও']) {
    assert.ok(['sheet-yes', 'tap'].includes(understand(yes, pressure).kind), `${yes}: ${understand(yes, pressure).kind}`);
  }
  assert.equal(understand('না', pressure).kind, 'close');
  const visit = asks('Dr. Eva Rahman General medicine', 'এই বুকিং বাতিল করবেন?', '/appointments/7');
  assert.equal(understand('নাবিল হাসানেরটা বাতিল করো', visit).kind, 'sheet-ask');
  assert.ok(['sheet-yes', 'tap'].includes(understand('হ্যাঁ বাতিল করো', visit).kind));
  const mother = asks('মা ব্যক্তিগত', 'প্রোফাইল সরাবেন?', '/family/2');
  assert.ok(['sheet-yes', 'tap'].includes(understand('আম্মারটা মুছে দাও', mother).kind));
  assert.equal(understand('আব্বার প্রোফাইল মুছে দাও', mother).path, '/family');
});

test('a button that takes something away is not meant by the name of the thing alone', () => {
  const edit = on('/reminders/new', [named('Add another time'), named('Save changes'), named('Remove reminder')], [box('Reminder'), box('Time', 'time')]);
  check({ 'রিমাইন্ডার দেখাও': 'screen', 'রিমাইন্ডার মুছে দাও': 'tap:Remove reminder', 'রিমাইন্ডারটা সরাও': 'tap:Remove reminder' }, edit);
  const note = on('/my-health/journal/3', [named('Edit note'), named('Delete note')]);
  assert.notEqual(what('নোট দেখাও', note), 'tap:Delete note');
  assert.equal(what('নোটটা মুছে দাও', note), 'tap:Delete note');
  assert.notEqual(what('ইতিহাস দেখাও', on('/settings', [named('Clear history')])), 'tap:Clear history');
});

test('a note is found by most of its words, whatever their endings', () => {
  const notes = on('/my-health/journal', [row('মাথা ঘুরায়, প্রেশার ১৫০'), row('রাত দশটায় ১০২ জ্বর'), row('মাথা ব্যথা, বমি'), named('New note')]);
  check({ 'মাথা ঘুরার নোটটা মুছে দাও': 'gone:মাথা ঘুরায়, প্রেশার ১৫০', 'রাতের জ্বরের নোটটা মুছো': 'gone:রাত দশটায় ১০২ জ্বর', 'মাথা ব্যথারটা ডিলিট করো': 'gone:মাথা ব্যথা, বমি',
    // Two of them speak of the head, and none of the leg.
    'মাথার নোটটা মুছে দাও': 'gone-which', 'পায়ের নোটটা মুছে দাও': 'gone-which', 'আমার সব নোট মুছে ফেলো': 'gone-which' }, notes);
  assert.deepEqual(['আমার সব নোট মুছে ফেলো', 'একটা নোট মুছতে চাই', 'পায়ের নোটটা মুছে দাও'].map((said) => understand(said, notes).named), [false, false, true]);
  check({ 'মাথা ঘুরারটা': 'gone:মাথা ঘুরায়, প্রেশার ১৫০', 'বুকে ব্যথা করছে': 'not-in-veda' }, { ...notes, asked: 'gone' });
  assert.deepEqual(understand('না', { ...notes, asked: 'gone' }), { kind: 'write-no', of: 'gone' }, '"nothing was removed", and not "nothing written"');
});

test('without a name the list is opened all the same, and a paper is among the documents', () => {
  for (const [said, path] of Object.entries({ 'আমার বুকিং বাতিল করো': '/appointments', 'বুকিং ক্যান্সেল করো': '/appointments', 'cancel my appointment': '/appointments', 'amar appointment ta batil koro': '/appointments',
    'ডাক্তারের সিরিয়াল বাতিল করতে চাই': '/appointments', 'নোটটা মুছে দাও': '/my-health/journal', 'নথি মুছে দাও': '/documents', 'প্রেসক্রিপশনটা মুছে ফেলো': '/documents', 'রক্তের রিপোর্টটা ডিলিট করো': '/documents' })) {
    assert.deepEqual(understand(said, HOME), { kind: 'screen', path, next: said, quiet: true }, said);
  }
  check({ 'আমার বুকিং বাতিল করো': 'gone-which' }, VISITS);
  check({ 'প্রেসক্রিপশনটা মুছে ফেলো': 'gone:প্রেসক্রিপশন', 'রক্তের রিপোর্টটা ডিলিট করো': 'gone:রক্তের রিপোর্ট', 'রিপোর্টটা মুছে দাও': 'gone:রক্তের রিপোর্ট' }, on('/documents', [row('রক্তের রিপোর্ট'), row('প্রেসক্রিপশন'), named('Add document')]));
  assert.equal(understand('রিপোর্ট দেখাও', HOME).path, '/report');
  assert.notEqual(understand('প্রেসক্রিপশন লাগবে না', HOME).kind, 'screen');
  // On its own page the thing has its own button.
  assert.equal(what('বুকিং বাতিল করো', on('/appointments/7', [named('Change time'), named('Cancel booking')])), 'tap:Cancel booking');
});

test('the history goes as a whole, and its own window asks', () => {
  for (const said of ['আমার ইতিহাস মুছে ফেলো', 'হিস্টরি ডিলিট করো', 'clear my history', 'আগের সব ইতিহাস মুইছা দেন']) {
    const { next, ...way } = understand(said, HOME); // "মুইছা" may be handed on as "মুছে"
    assert.deepEqual(way, { kind: 'screen', path: '/history', quiet: true }, said);
    assert.ok(next, said);
    assert.equal(what(said, on('/history', [row('জ্বর'), named('Clear history')])), 'tap:Clear history', said);
  }
  assert.equal(what('আমার ইতিহাস মুছে ফেলো', on('/history', [named('Check symptoms')])), 'here', 'nothing is kept there yet, and the page says so');
  assert.deepEqual(understand('ইতিহাস দেখাও', HOME), { kind: 'screen', path: '/history' });
});
