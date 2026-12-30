/* What people say when nobody tells them what the app can do. On 29 December 2026 someone who had never seen the app's rules wrote 240 lines
   for 30 screens, as people talk at home, and the app did right by a third of them. These are some of each kind that went wrong, so that
   they stay right. The names on the screens are the ones the real screens show. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { conditionKey } from '../conditions/conditionSearch.js';
import { bothNames } from './controls.js';
import { PAGES } from './pages.js';
import { REPLY_KEYS } from './replies.js';
import { nameTold } from './forms.js';
import { understand } from './understand.js';
import { FACT_NAMES, placeKindSaid } from './wishes.js';

const named = (name, kind = 'button', more = {}) => ({ name, names: bothNames(name), kind, row: false, ...more });
const box = (name, type = 'text', value = '', options = []) => ({ name, names: bothNames(name), type, options, el: { value } });
const TABS = ['Home', 'First aid', 'Nearby', 'Doctors', 'Profile'].map((name) => named(name, 'link'));
const on = (path, controls = [], fields = [], more = {}) => {
  const all = [...controls, ...TABS];
  return { path, search: '', doctors: [{ id: '1', name: 'Dr. Eva Rahman' }, { id: '2', name: 'Dr. Nabil Hasan' }, { id: '3', name: 'Dr. Sadia Karim' }], ...more, screen: { controls: all, fields, lines: all.filter((c) => c.row), sheet: Boolean(more.sheet) } };
};
const HOME = on('/', [named('My health', 'link'), named('Family', 'link')], [box('Search symptoms', 'search')]);
const FAMILY = on('/family/new', [named('Add profile')], [box('Profile name'), box('Relationship', 'select', '', [
  { value: 'Family member', names: bothNames('Family member') }, { value: 'Parent / guardian', names: bothNames('Parent / guardian') }, { value: 'Care recipient', names: bothNames('Care recipient') }])]);
const kind = (said, where = HOME) => understand(said, where).kind;

test('how long somebody has been ill is not how old they are', () => {
  for (const said of ['আমার পাঁচ বছর ধরে গ্যাস্ট্রিক', 'তিন দিন ধরে বাচ্চার জ্বর', 'দুই মাস ধরে কাশি', 'gastric for 5 years']) {
    const action = understand(said, HOME);
    assert.ok(action.kind !== 'condition' || !action.age || action.age.startsWith('which'), `${said}: ${action.age}`);
  }
  assert.equal(understand('আমার ৫ বছরের ছেলের জ্বর', HOME).age, 'child_s');
});

test('hospitals: what is looked for is a place, not the words around it', () => {
  const MAP = on('/nearby', [named('List', 'check'), named('Map', 'check')]);
  const LIST = { ...on('/nearby', [named('List', 'check'), named('Map', 'check')], [box('Search by name', 'search')]), search: '?view=list' };
  for (const said of ['সবচেয়ে কাছের হাসপাতাল কোনটা', 'আমগো বাড়ির কাছে কোন হসপিটাল আছে', 'amar dukan er kase kono bhala clinic ase ni', 'kacher hospital er number ta dorkar ektu taratari']) assert.equal(kind(said, MAP), 'hospital-near', said);
  assert.equal(understand('is there any hospital open at this time near to me', MAP).about, 'OpenNow');
  assert.equal(understand('sylhet osmani medical konbay', LIST).kind, 'hospital-place');
  assert.equal(understand('dengue test koto taka lage', on('/saved')).about, 'Test');
  assert.equal(kind('সবচেয়ে কাছে যেইটা ওইটা খোলেন', LIST), 'hospital-open');
  for (const [said, id] of Object.entries({
    'not clinic only hospital': 'hospital', 'শুধু হাসপাতাল দেখাও ক্লিনিক না': 'hospital', 'ডায়াগনস্টিক সেন্টার': 'diagnostic', 'clinic gula dekhao': 'clinic', 'কমিউনিটি ক্লিনিক': 'community-clinic', 'সবগুলা দেখাও': 'all',
  })) assert.equal(understand(said, LIST).id, id, said);
  assert.equal(placeKindSaid('কাছের হাসপাতাল'), null, 'any place on the map is called a hospital');
});

test('a doctor, a day and an hour in one sentence', () => {
  const booked = understand('শিশু ডাক্তার নাবিল হাসানরে বৃহস্পতিবার সন্ধ্যা সাতটায় বুক করো', on('/teleconsultation', [], [box('Search doctors', 'search')]));
  assert.deepEqual([booked.kind, booked.weekday, booked.time], ['book', 4, '19:00']);
  const TIMES = on('/teleconsultation/1/schedule', [named('Thu, 31 Dec', 'check'), named('10:00 AM', 'check'), named('Continue')]);
  assert.deepEqual([kind('বৃহস্পতিবার সন্ধ্যা সাতটা', TIMES), understand('বৃহস্পতিবার সন্ধ্যা সাতটা', TIMES).time], ['visit-time', '19:00']);
  assert.equal(understand('সানডে ইলেভেন এএম', TIMES).time, '11:00');
  assert.equal(understand('শুক্রবারে সবার শেষে', TIMES).pick, 'last');
  assert.notEqual(kind('বুক ধড়ফড় করে কার কাছে যাইতাম', on('/teleconsultation')), 'book', 'the chest is no booking');
  assert.equal(kind('উনার ফি কত', on('/teleconsultation/1')), 'doctor-fee');
  assert.equal(kind('উনি কি ফ্রাইডেতে বসে', on('/teleconsultation/1')), 'doctor-hours');
});

test('"write this down" keeps the words themselves', () => {
  assert.deepEqual(understand('একটা কথা লেইখা রাখো কাইল সন্ধ্যায় রাফির জ্বর ছিল একশো দুই', HOME), { kind: 'note', value: 'কাইল সন্ধ্যায় রাফির জ্বর ছিল একশো দুই' });
  assert.equal(understand('প্রেসার মাপাইছি দেড়শো বাই নব্বই এইটা লেইখা রাখেন', on('/my-health')).value, 'প্রেসার মাপাইছি দেড়শো বাই নব্বই');
});

test('the form for a person: every box gets its own part, and a question is not an order', () => {
  const filled = (said) => { const { kind: what, fills, press } = understand(said, FAMILY); return [what, ...(fills || []).map(({ index, value }) => `${index}=${value}`), ...(press === undefined ? [] : ['add'])].join(' '); };
  assert.equal(filled('নাম আব্বু রিলেশন ফাদার অ্যাড করে দাও'), 'fill-many 0=আব্বু 1=Parent / guardian add');
  assert.equal(filled('মেয়ের নাম সুমাইয়া'), 'fill-many 0=সুমাইয়া 1=Family member');
  assert.equal(filled('উনি আমার মা'), 'fill-many 1=Parent / guardian');
  assert.equal(understand('অ্যাড করলে ওনার কাছে কি মেসেজ যাবে', FAMILY).about, 'Invite');
});

test('the app\'s own questions take the answers people give', () => {
  const booking = on('/teleconsultation/1/review', [named('Confirm booking')], [box('What is it about? (optional)', 'textarea')], { asked: 'tap', pending: { names: bothNames('Confirm booking') } });
  assert.equal(kind('হ', booking), 'tap-yes');
  assert.equal(kind('না থাক', booking), 'tap-no');
  const asks = (title, button) => on('/reminders/new', [named(button, 'button', { careful: true }), named('Close')], [], { sheet: true, sheetTitle: title });
  const removing = asks('রিমাইন্ডার সরাবেন?', 'সরান');
  for (const said of ['সরাও', 'হ্যাঁ', 'হ সরায়া দেন']) assert.ok(['tap', 'sheet-yes'].includes(kind(said, removing)), `${said}: ${kind(said, removing)}`);
  for (const said of ['না', 'থাক', 'না থাক', 'বন্ধ করো']) assert.equal(kind(said, removing), 'close', said);
});

test('questions about the app are answered, on the screen where they come up', () => {
  const asked = {
    'অ্যাপ বন্ধ থাকলেও কি অ্যালার্ম বাজবে': ['/reminders', 'AlarmClosed'], 'নেট ছাড়া চলবে এগুলা': ['/first-aid', 'Net'], 'পাসওয়ার্ড মনে নাই এখন কি করব': ['/login', 'Password'],
    'dark mode ase?': ['/profile', 'Dark'], 'is it free or I have to pay for this account': ['/login', 'Free'], 'এইডা কারা বানাইছে সরকারি নাকি': ['/about', 'WhoMade'], '1+1+1 mane ki? dine koyta kore khabo': ['/symptom-checker', 'Dose'],
  };
  for (const [said, [path, about]] of Object.entries(asked)) assert.equal(understand(said, on(path)).about, about, said);
  assert.equal(kind('এইটা কিসের খাতা', on('/my-health/journal')), 'page-help');
});

test('an illness still opens its page', () => {
  const page = (said) => { const action = understand(said, HOME); return action.kind === 'condition' ? conditionKey(action.condition) : action.kind === 'guide' ? action.id : action.kind; };
  for (const [said, id] of Object.entries({ 'জ্বরে গা পুড়ে যাচ্ছে': 'fever', 'হাত পুড়ে গেছে': 'burns', 'সাপে কাটছে': 'snake_bite', 'মাথা ব্যথা': 'headache', 'জ্বর না, পাতলা পায়খানা': 'diarrhoea' })) assert.equal(page(said), id, said);
});

/* ---------- nothing is understood and then left undone ---------- */
const read = (file) => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
const PROVIDER = read('../../context/VoiceContext.jsx');
const CARRIED_OUT = read('./deeds.js');

test('every wish the rules can return is carried out', () => {
  const wishes = new Set(['./understand.js', './wishes.js', './forms.js'].flatMap((file) => [...read(file).matchAll(/kind: '([a-z-]+)'/g)].map(([, wish]) => wish)));
  const done = new Set([...[...PROVIDER.matchAll(/case '([a-z-]+)'/g)].map(([, wish]) => wish), ...[...CARRIED_OUT.matchAll(/^ {2}'?([a-z-]+)'?(?:: |\()/gm)].map(([, wish]) => wish), 'nothing']);
  assert.deepEqual([...wishes].filter((wish) => !done.has(wish)), []);
});

test('every line that is to be said exists', () => {
  const said = [...`${PROVIDER}${CARRIED_OUT}`.matchAll(/(?:say|reply|lost|line)\('([a-zA-Z]+)'/g)].map(([, key]) => key);
  assert.ok(said.length > 60);
  assert.deepEqual([...new Set(said)].filter((key) => !REPLY_KEYS.includes(key)), []);
  assert.deepEqual(FACT_NAMES.filter((name) => !REPLY_KEYS.includes(`fact${name}`)), []);
  assert.deepEqual(PAGES.map(([, name]) => `page${name}`).filter((key) => !REPLY_KEYS.includes(key)), []);
});

test('said to the finished app: a name with "কল" in it is no call, and "remove the reminder" is not its name', () => {
  const LIST = { ...on('/nearby', [named('List', 'check'), named('Map', 'check')], [box('Search by name', 'search')]), search: '?view=list' };
  assert.deepEqual([understand('রংপুর মেডিকেল কলেজ হাসপাতাল', LIST).kind, understand('রংপুর মেডিকেল কলেজ হাসপাতাল', LIST).words], ['hospital-place', 'রংপুর মেডিকেল কলেজ']);
  assert.equal(kind('কল করো', LIST), 'hospital-open');
  const EDIT = on('/reminders/new', [named('Save changes'), named('Remove reminder', 'button', { careful: true })], [box('Reminder', 'text', 'কমেট'), box('Time', 'time', '21:00')]);
  for (const said of ['রিমাইন্ডারটা সরাও', 'রিমাইন্ডার ডিলিট করো', 'রিমাইন্ডারটা বাদ দেন']) assert.notEqual(kind(said, EDIT), 'fill', said);
  assert.equal(understand('রিমাইন্ডারটা সরাও', EDIT).index, 1);
  assert.deepEqual(understand('সবচেয়ে কম কোনটা', on('/teleconsultation')).cheapest, true);
  assert.equal(understand('ওষুধের সময় হইলে মুখে কইব নি', on('/settings/voice-alerts')).offer, true);
  assert.equal(understand('বিপদের প্রস্তুতি পাতাটা খোলো', HOME).path || understand('বিপদের প্রস্তুতি পাতাটা খোলো', HOME).kind, '/first-aid/readiness');
});

test('on the first-aid screen one word is enough, unless the sentence is about something else', () => {
  const FIRST_AID = on('/first-aid', [], [box('Search guides', 'search')]);
  const guide = (said, where = FIRST_AID) => { const action = understand(said, where); return action.kind === 'guide' ? action.id : action.kind; };
  for (const [said, wanted] of Object.entries({ 'রক্ত': 'bleeding', 'হাত কাটা': 'bleeding', 'সাপ': 'snake_bite', 'কামড়': 'snake_bite', 'হাড় ভাঙা': 'fracture', 'গরম': 'heatstroke', 'দম বন্ধ': 'choking' })) assert.equal(guide(said), wanted, said);
  // A dog's bite once opened the page on snakes, and a fish bone in the throat the one on bleeding.
  for (const said of ['কুকুরে কামড় দিছে', 'কুকুর কামড়', 'বিড়ালে কামড়াইছে', 'মৌমাছি কামড়াইছে', 'রক্ত পরীক্ষা', 'রক্তচাপ বেশি', 'blood sugar', 'গলা ভাঙা', 'ঘুম ভেঙে যায়', 'শরীর গরম', 'heat rash', 'কান দিয়ে রক্ত', 'পায়ে কাঁটা ফুটছে', 'fits of cough']) {
    assert.notEqual(understand(said, FIRST_AID).kind, 'guide', said);
  }
  for (const said of ['গলায় মাছের কাঁটা', 'গলায় কাঁটা বিঁধছে', 'golay macher kata']) { assert.equal(guide(said), 'choking', said); assert.equal(guide(said, HOME), 'choking', said); }
});

test('no breath is an emergency, also with the word that stops the voice in it', () => {
  for (const said of ['দম বন্ধ হয়ে আসতেছে', 'dom bondho hoye astese', 'দম আটকায়া আসে', 'দম পাইতেছি না', 'পইড়া মাথা ফাটছে']) assert.equal(kind(said), 'emergency', said);
  assert.equal(kind('বন্ধ করো'), 'stop');
});

test('told not to talk after an hour is about the alerts, and a person who does not talk is not', () => {
  for (const said of ['রাইত ১০টার পরে যেন আর কথা না কয়', 'রাত ১০টার পর কথা বলবা না', 'raat 10 tar por kotha bolba na', "don't speak after 10 pm"]) {
    assert.deepEqual(understand(said, HOME), { kind: 'quiet', from: '22:00', to: '' }, said);
  }
  assert.equal(kind('রাত ১০টার পর থেকে হঠাৎ কথা বলে না'), 'emergency');
  assert.notEqual(kind('রাত ১০টা থেকে বাবা কথা বলতেছে না'), 'quiet');
  assert.equal(kind('কথা বইলো না'), 'stop');
});

test('"what should I do" is answered by the page that is open, and asked back where none is', () => {
  const advice = { ...on('/symptom-checker', [named('Medicine reminders')]), search: '?id=fever&age=adult' };
  const age = { ...on('/symptom-checker', [named('18+ years')]), search: '?id=fever' };
  for (const said of ['এখন কি করমু', 'কী করব বলেন', 'ki korbo ekhon', 'what should I do now']) {
    assert.equal(kind(said), 'which-trouble', said);
    assert.equal(kind(said, advice), 'read', said);
    assert.equal(kind(said, age), 'here', said);
    assert.deepEqual(understand(said, on('/first-aid/burns')), { kind: 'step', action: 'next' }, said);
  }
  assert.equal(kind('জ্বর আসছে কী করব'), 'condition');
  assert.equal(kind('বাচ্চা পানিতে পড়ে গেছে কী করব'), 'guide');
  // The medicines of the page are read out, and not the window that sets reminders for them.
  for (const said of ['ওষুধ বলো', 'medicine gula bolo', 'oshudh ki ki', 'ডাক্তার লাগবে না শুধু ওষুধ বলো']) assert.equal(kind(said, advice), 'read-medicines', said);
  assert.equal(kind('ওষুধ খাওয়ার কথা মনে করায় দিও', advice), 'reminder');
  assert.equal(kind('ডাক্তার লাগবে না শুধু ওষুধ বলো'), 'which-complaint');
  assert.equal(kind('হাসপাতালে যাব না বাসায় কী করব'), 'which-trouble');
});

test('the sign-up form gets the name alone, and does what else was said', () => {
  const form = { ...on('/login', ['Create account', 'I have an account'].map((name) => named(name))), search: '?mode=register' };
  const told = (said) => nameTold(said, understand(said, form).kind);
  for (const said of ['আমার নাম শিরিন আক্তার', 'শিরিন আক্তার', 'আমি শিরিন আক্তার', 'শিরিন আক্তার বলতেছি', 'আমার নামটা হইলো শিরিন আক্তার']) assert.equal(told(said), 'শিরিন আক্তার', said);
  assert.equal(told('my name is Shirin Akter'), 'Shirin Akter');
  // Later, to put it right: only the name goes into the box.
  const boxed = { ...form, screen: { ...form.screen, fields: [{ ...named('Name'), type: 'text', options: [], el: { value: 'x' } }] } };
  for (const said of ['না না নামের জায়গায় শুধু শিরিন আক্তার লেখো', 'নামটা ভুল হইছে শিরিন আক্তার হবে']) assert.deepEqual(understand(said, boxed), { kind: 'fill', index: 0, value: 'শিরিন আক্তার' }, said);
  assert.equal(told('আব্দুস সালাম'), 'আব্দুস সালাম');
  for (const said of ['বাংলায় দেখাও', 'ফিরে যাও', 'এইটা কি ফ্রি', 'নাম লিখতে পারি না', 'হাসপাতাল দেখাও', 'হ্যাঁ', 'না', 'আসসালামু আলাইকুম', 'বুকে ব্যথা আর ঘাম হচ্ছে']) assert.equal(told(said), '', said);
});

test('a name with its hours, and no more, is a reminder from any screen', () => {
  assert.deepEqual(understand('কমেট সকাল আটটায় আর রাত নয়টায়', on('/')).times, ['08:00', '21:00']);
  assert.equal(understand('নাপা সকাল আটটায়', on('/')).name, 'নাপা');
  assert.equal(kind('সকাল আটটা থেকে মাথা ঘুরতেছে'), 'condition');
  assert.equal(kind('কাল সকাল আটটায়'), 'nothing');
  assert.equal(kind('কারা বানাইছে'), 'answer');
});

test('"save it" is a yes to "shall I add it?"', () => {
  const add = { ...on('/family/new', [named('Add profile')]), asked: 'tap', pending: { names: named('Add profile').names, index: -1 } };
  for (const said of ['সেভ করো', 'সেভ কইরা দেন', 'অ্যাড করে দাও', 'save koro', 'হ্যাঁ সেভ করো', 'যোগ করো']) assert.equal(kind(said, add), 'tap-yes', said);
  for (const said of ['সেভ করবেন না', 'না সেভ করো না']) assert.equal(kind(said, add), 'tap-no', said);
  const remove = { ...add, pending: { names: named('Delete note').names, index: -1 } };
  assert.notEqual(kind('সেভ করো', remove), 'tap-yes');
});

test('a woman doctor for a sister is asked for, not who can see what is kept', () => {
  assert.deepEqual(understand('my sister wants to see a lady doctor is there any', on('/my-health')), { kind: 'answer', about: 'Woman' });
  assert.equal(understand('can my sister see what i search', on('/my-health')).about, 'WhoSees');
});

test('conversations: hospitals near the person', () => {
  const HOME = on('/');
  const LIST = { ...on('/nearby', [named('List', 'check'), named('Map', 'check')], [box('Search by name', 'search')]), search: '?view=list' };
  for (const said of ['জ্বর তো নামে না কাছে হাসপাতাল কোনটা', 'হাসপাতালে নিমু কাছে কোনটা আছে']) assert.deepEqual(understand(said, HOME), { kind: 'hospital-near' }, said);
  assert.deepEqual(understand('কাছে ধারে কোনো ক্লিনিক আছে নি', HOME), { kind: 'hospital-near', clinic: true });
  assert.deepEqual(understand('কাছের হসপিটালের নাম্বারটা দেন', HOME), { kind: 'hospital-near', call: true });
  assert.deepEqual(understand('এত টাকা নাই ভাই সরকারি হাসপাতাল দেখান', HOME), { kind: 'hospital-near', about: 'Public' });
  assert.deepEqual(understand('মিরপুরের কাছে হাসপাতাল কোনটা', HOME), { kind: 'hospital-place', words: 'মিরপুরের', sure: true, near: true });
  assert.deepEqual(understand('popular diagnostic ase ni', LIST), { kind: 'hospital-place', words: 'popular', sure: false, orKind: 'diagnostic' });
  assert.deepEqual(understand('clinic gula dekhao', LIST), { kind: 'hospital-kind', id: 'clinic' });
  assert.deepEqual(understand('ওইটার লোকেশনটা দেখাও', LIST), { kind: 'hospital-open' });
  assert.deepEqual(understand('ita rakhi deo pore lagbo', LIST), { kind: 'answer', about: 'OpenToKeep' });
  assert.deepEqual(understand('ধরে না তো আরেকটা দেখান', on('/nearby/x')), { kind: 'hospital-another', call: true });
});

test('conversations: a doctor, a day and an hour, and yes to it', () => {
  const DOCTORS = on('/teleconsultation', [named('Dr. Nabil Hasan')], [box('Search doctors', 'search')]);
  const TIMES = on('/teleconsultation/x/schedule', [named('Thu 31 Dec', 'check'), named('10:00 AM', 'check'), named('Continue')]);
  const REVIEW = on('/teleconsultation/x/review', [named('Confirm booking')], [box('What is it about? (optional)', 'textarea')]);
  const sunday = understand('12 tar ta den', { ...DOCTORS, topic: { kind: 'visit', weekday: 0, date: '' } });
  assert.deepEqual([sunday.kind, sunday.weekday, sunday.time, sunday.only], ['book', 0, '12:00', true]);
  const morning = understand('ওনার কাছে কাল সকালে একটা সিরিয়াল দেন', on('/teleconsultation/x', [named('Book an appointment')]));
  assert.deepEqual([morning.kind, morning.part, morning.date.length], ['book', 'morning', 10]);
  for (const [said, part] of Object.entries({ 'কাল সকালে': 'morning', 'বিকালে কোনো টাইম আছে': 'afternoon', 'tomorrow morning': 'morning', 'রাতে দেখাইতে চাই': 'night' })) {
    const asked = understand(said, TIMES);
    assert.deepEqual([asked.kind, asked.part], ['visit-time', part], said);
  }
  assert.equal(understand('আজকে মাথা ব্যথা করতেছে', TIMES).kind, 'condition');
  for (const said of ['হ্যাঁ ঠিক আছে কনফার্ম করো', 'হ্যাঁ', 'বুক করে দাও', 'ok confirm']) assert.deepEqual(understand(said, TIMES), { kind: 'tap', index: 2, exact: true }, said);
  // The last page books the visit: a bare yes is asked about once more.
  assert.deepEqual(understand('হ্যাঁ', REVIEW), { kind: 'tap', index: 0, exact: true, ask: true });
  assert.deepEqual(understand('হ্যাঁ কনফার্ম করো', REVIEW), { kind: 'tap', index: 0, exact: true });
  assert.notEqual(understand('না কনফার্ম করো না', REVIEW).kind, 'tap');
});

test('conversations: a paper to keep, an illness told further, and a reminder for one day of the week', () => {
  const HOME = on('/');
  for (const said of ['আব্বার টেস্টের একটা রিপোর্ট আছে এটা রাখব', 'ammur report ta rakhte chai']) assert.deepEqual([understand(said, HOME).path, understand(said, HOME).next], ['/documents/new', said]);
  assert.equal(understand('আমার সেভ করা প্রেসক্রিপশন আর রিপোর্টের ফাইলগুলো ওপেন করো', HOME).path, '/documents');
  assert.deepEqual(understand('চোখের পিছনে পেইন গায়েও ব্যথা', { ...on('/symptom-checker', [named('18+ years', 'check')]), search: '?id=dengue_fever' }), { kind: 'here' });
  for (const said of ['vitamin d ta every friday sokal 9 tay', 'সপ্তাহে একদিন মেথোট্রেক্সেট রাত ৯টায়']) assert.equal(understand(said, on('/reminders', [named('Add reminder')])).about, 'Weekly', said);
  assert.equal(understand('রোজ সকাল ৯টায় ভিটামিন ডি', on('/reminders', [named('Add reminder')])).kind, 'remind');
  assert.equal(understand('সেভ করে রাখো', on('/my-health/visit', [named('Review summary', 'link')], [box('Questions for the doctor', 'textarea', 'x')])).about, 'KeptAlready');
  const FAMILY = on('/family/new', [named('Create profile')], [box('Profile name'), { ...box('Relationship', 'select'), options: ['Family member', 'Parent / guardian', 'Someone I care for'] }]);
  assert.equal(understand('মায়ের রিপোর্ট দেখাও', FAMILY).kind, 'screen');
});

test('what is not to be done is not done', () => {
  const REVIEW = on('/teleconsultation/x/review', [named('Confirm booking', 'button', { careful: true })], [box('What is it about? (optional)', 'textarea')]);
  const EDIT = on('/reminders/new', [named('Save changes'), named('Remove reminder', 'button', { careful: true })], [box('Reminder', 'text', 'কমেট'), box('Time', 'time', '21:00')]);
  const SETTINGS = on('/settings', [named('Clear history'), named('Sign out', 'button', { careful: true })]);
  assert.equal(understand('বুক করতে চাই না', REVIEW).kind, 'leave');
  for (const said of ['এখন বুক করব না', "don't book it", 'ekhon book korbo na']) assert.deepEqual(understand(said, REVIEW), { kind: 'answer', about: 'NotDone' }, said);
  assert.equal(understand('সেভ করা লাগবে না', EDIT).kind, 'chat');
  for (const said of ['সেভ করো না', 'ডিলিট করো না', "don't remove it"]) assert.deepEqual(understand(said, EDIT), { kind: 'answer', about: 'NotDone' }, said);
  for (const said of ["don't delete my history", 'লগআউট করব না']) assert.deepEqual(understand(said, SETTINGS), { kind: 'answer', about: 'NotDone' }, said);
  // A request that ends in "না" stays a request, and a reminder may be about what is not to be eaten.
  assert.equal(understand('কাছের হাসপাতাল দেখান না', on('/')).kind, 'hospital-near');
  assert.equal(understand('একটু সেভ করো না', EDIT).kind, 'tap');
  assert.equal(understand('এই রিমাইন্ডার আর লাগবে না', EDIT).kind, 'tap');
  assert.equal(understand('রাত ৮টায় মিষ্টি খাইয়ো না মনে করায় দিও', on('/')).kind, 'remind');
});

test('a hospital for one kind of illness, and a hospital asked for with an illness', () => {
  const HOME = on('/', [], [box('Search', 'search')]);
  for (const [said, words] of Object.entries({ 'কাছে চোখের হাসপাতাল আছে': 'চক্ষু', 'eye hospital near me': 'চক্ষু', 'kase kono dental clinic thakle dekhao plz': 'ডেন্টাল', 'শিশু হাসপাতাল কোনটা কাছে': 'শিশু', 'মিরপুরের শিশু হাসপাতাল': 'মিরপুরের শিশু' })) {
    assert.deepEqual(understand(said, HOME), { kind: 'hospital-place', words, sure: true }, said);
  }
  for (const said of ['আমার শিশুর জ্বর হাসপাতাল কই', 'হাসপাতাল কই আমার শিশুর জ্বর', 'my son has fever where is the hospital', 'পেট ব্যথা কোন হাসপাতালে যাব', 'বাচ্চার জ্বর কাছে হাসপাতাল কোনটা']) assert.equal(understand(said, HOME).kind, 'hospital-near', said);
  // What cannot wait still comes first.
  assert.equal(understand('হার্ট অ্যাটাক হাসপাতাল নিতে হবে', HOME).kind, 'emergency');
});

test('the first one, right after the nearest was named on the map, is the one that was named', () => {
  const PLACES = [named('TruCare Diagnostic Centre', 'link', { row: true }), named('Dhaka General Hospital', 'link', { row: true })];
  const map = { ...on('/nearby', PLACES, [], { lines: PLACES }), topic: { kind: 'nearest' } };
  assert.deepEqual(understand('প্রথম যেইটা ওইটায় ফোন দেন', map), { kind: 'hospital-open', call: true });
  assert.equal(understand('প্রথমটা খোলো', { ...map, search: '?view=list' }).index, 0);
  assert.equal(understand('দ্বিতীয়টা খোলো', map).index, 1);
});

test('a short form takes what is told while it asks "add it?"', () => {
  const PAPER = [box('Document name', 'text', 'কিডনি টেস্ট'), { ...box('Type', 'select'), options: [] }, box('Date', 'date', '2026-12-30')];
  const paper = { ...on('/documents/new', [named('Add document')], PAPER), asked: 'tap', pending: named('Add document') };
  const day = understand('গত রবিবারে করাইছি', paper);
  assert.deepEqual([day.kind, day.fills.length, day.fills[0].index], ['fill-many', 1, 2]);
  assert.deepEqual(understand('না, নাম হবে ব্লাড টেস্ট', paper).fills, [{ index: 0, value: 'ব্লাড টেস্ট' }]);
  for (const said of ['ছবি লাগবে না এমনিই রাখেন', 'এমনিই রাখেন', 'হইছে এবার রাখি দেন', 'হ্যাঁ']) assert.equal(understand(said, paper).kind, 'tap-yes', said);
  for (const said of ['না', 'না যোগ কইরো না', 'থাক লাগবে না']) assert.equal(understand(said, paper).kind, 'tap-no', said);
});

test('a saved reminder that is not needed any more is asked about, a page that is not needed is left', () => {
  const EDIT = on('/reminders/new', [named('Save changes'), named('Remove reminder', 'button', { careful: true })], [box('Reminder', 'text', 'কমেট'), box('Time', 'time', '21:00')]);
  for (const said of ['এই রিমাইন্ডার আর লাগবে না', 'এটা আর খাই না', "I don't need this reminder anymore"]) assert.deepEqual(understand(said, EDIT), { kind: 'tap', index: 1, exact: false }, said);
  assert.equal(understand('থাক লাগবে না', EDIT).kind, 'leave');
});

test('a medicine that is not taken every day never becomes a daily reminder', () => {
  const FORM = on('/reminders/new', [named('Save reminder')], [box('Reminder'), box('Time', 'time')]);
  for (const said of ['once a week methotrexate at 9 pm remind me', 'once every two weeks methotrexate 9 pm remind me', 'methotrexate weekly 9 pm reminder', 'every 3 days vitamin d at 9 am remind me', 'মেথোট্রেক্সেট সপ্তাহে একটা রাত ৯টায়', 'প্রতি সোমবার রাত ৯টায় মেথোট্রেক্সেট', 'সপ্তাহে দুই দিন রাত ৯টায় ইনজেকশন মনে করায় দিও', '৩ দিন পর পর সকাল ৮টায় ভিটামিন মনে করায় দিও', 'প্রতি দুই দিন অন্তর রাত ৮টায় ওষুধ মনে করায় দিও', 'একদিন পর পর রাতে ওষুধ মনে করায় দিও', 'দুই দিন পর সকাল ৮টায় ডাক্তার দেখানোর কথা মনে করায় দিও', 'soptahe ekbar methotrexate rat 9 tay mone korio', 'hoptay ekdin rat 9 tay osudh mone koray dio']) {
    for (const where of [HOME, on('/reminders', [named('Add reminder')]), FORM]) assert.deepEqual(understand(said, where), { kind: 'answer', about: 'Weekly' }, `${said} (${where.path})`);
  }
});

test('for how many days is no part of the name, and is told not to end by itself', () => {
  for (const [said, name, at] of [['এক সপ্তাহ পর্যন্ত রোজ রাত ৯টায় কমেট মনে করায় দিও', 'কমেট', '21:00'], ['৭ দিন সকাল ৮টায় নাপা খাওয়ার কথা মনে করিয়ে দিও', 'নাপা', '08:00'], ['napa 3 din rat 9 tay mone koray dio', 'napa', '21:00'], ['remind me to take napa for a week at 9 pm', 'napa', '21:00'], ['remind me at 8 am every day for 7 days to take azithromycin', 'azithromycin', '08:00']]) {
    const told = understand(said, HOME);
    assert.deepEqual([told.kind, told.name, told.times, told.long], ['remind', name, [at], true], said);
  }
  assert.equal(understand('নাপা ৫০০ রাত ৯টায় মনে করায় দিও', HOME).name, 'নাপা ৫০০');
  assert.ok(REPLY_KEYS.includes('remindNoEnd'));
});

/* ---------- the lines of 30 December: another writer, who had not seen the app's rules either ---------- */
const does = (where, cases) => {
  for (const [said, wanted] of Object.entries(cases)) {
    const action = understand(said, where);
    const got = { ...action, ...(action.condition ? { condition: conditionKey(action.condition) } : {}), ...(action.kind === 'tap' ? { name: where.screen.controls[action.index].name } : {}) };
    for (const [key, value] of Object.entries(wanted)) assert.deepEqual(got[key], typeof value === 'string' ? value.normalize('NFC') : value, `${said} → ${JSON.stringify(got)}`);
  }
};
const MAP = { ...on('/nearby', [named('List', 'check'), named('Map', 'check')], [box('Search by name', 'search')]) };
const PLACE = on('/nearby/x', [named('Call', 'link'), named('Directions', 'link'), named('Save service')]);
const NOTE = on('/my-health/journal/new', [named('Save note')], [box('Title'), box('Note', 'textarea')]);
const FORM = on('/reminders/new', [named('Save reminder'), named('Add another time')], [box('Reminder'), box('Time', 'time')]);
const PAPER = on('/documents/new', [named('Add photo or file'), named('Add document')], [box('Document name'), box('Type', 'select', '', ['Prescription', 'Test report', 'Other'].map((name) => ({ value: name, names: bothNames(name) }))), box('Date', 'date')]);

test('danger said by the way is still danger', () => {
  does(HOME, {
    'আমার ছেলের শ্বাসকষ্ট হচ্ছে ইনহেলারও শেষ তাড়াতাড়ি কিছু একটা বলেন': { kind: 'emergency' },
    'my father cannot speak properly and his face has gone to one side': { kind: 'emergency' },
    'my mother took her pressure medicine two times by mistake is it dangerous': { kind: 'not-in-veda', urgent: true },
    'machine er sui anguler vitore dhuke vainga gese, ber korbo?': { kind: 'not-in-veda', urgent: true },
    'বাচ্চার গায়ে গরম চা পড়ে গেছে': { kind: 'guide', id: 'burns' },
  });
  assert.notEqual(kind('গরম ভাত ভালো লাগে না'), 'guide', 'a dislike is no burn');
  assert.notEqual(kind('অ্যাসিডিটি হইছে'), 'guide', 'acidity is no acid');
});

test('a reminder: the hours of somebody\'s work are not the hours of the medicine, and a person is not its name', () => {
  does(PLACE, { 'Rat 8 tay duty, tar age 7 tar dike osudh khawar kotha mone koray dio': { kind: 'remind', times: ['19:00'] } });
  does(HOME, {
    'ammur osudher time set krbo, ammu khali vule jay': { kind: 'remind', times: [] },
    'আম্মার ওষুধ যোগ করতে চাই': { kind: 'remind', name: 'আম্মার ওষুধ', times: [] },
    'add my medicine': { kind: 'remind', name: '' },
    'ওষুধ খাইতে ভুইলা যাই একটু মনে করায়া দেওয়ার ব্যবস্থা আছে': { kind: 'remind', times: [] },
  });
  assert.equal(understand('না নাপা সকাল ৮টায়', { ...FORM, asked: 'time' }).name, 'নাপা'.normalize('NFC'));
  does({ ...FORM, asked: 'time' }, { 'সকালে নাস্তার আগে এই ধরো সাড়ে সাতটা আবার রাইতে আটটা': { kind: 'remind', name: '', times: ['07:30', '20:00'] } });
});

test('a day and an hour for a visit, as people name them', () => {
  const visit = on('/teleconsultation/2/schedule', [named('Fri 2 Jan', 'check'), named('Continue')]);
  does(visit, {
    'শুক্কুরবারে দেন ওইদিন ওর বাপে বাড়িত থাহে': { kind: 'visit-time', weekday: 5 },
    'আমার তো মর্নিং ডিউটি বিকালে কোনো স্লট নাই': { kind: 'visit-time', part: 'afternoon' },
    'robibar sare 12 ta': { kind: 'visit-time', weekday: 0, time: '12:30' },
  });
});

test('what is put off is not done now, but what is ordered first is', () => {
  const advice = { ...on('/symptom-checker', [named('Save')]), search: '?id=fever&age=adult' };
  does(FAMILY, { 'thak pore add korbo, back jao': { kind: 'back' }, 'পরে অ্যাড করব': { kind: 'answer', about: 'NotDone' } });
  does(advice, { 'এই পরামর্শটা রেখে দাও, পরে দেখবো': { kind: 'tap', name: 'Save' }, 'এখন সেভ করো না, পরে করবো': { kind: 'answer', about: 'NotDone' } });
  does(on('/teleconsultation/2/schedule', [named('Confirm booking')]), { 'বুক করে দাও, টাকা পরে দিবো': { kind: 'tap', name: 'Confirm booking' }, 'থাক, পরে বুকিং দিবো': { kind: 'answer', about: 'NotDone' } });
});

test('hospitals: by name from any screen, with their number, and the nearest one opened', () => {
  does(HOME, {
    'আমি যে ইবনে সিনায় দেখাই ওইটার ফোন নাম্বারটা একটু বাইর কইরা দাও তো': { kind: 'hospital-place', words: 'ইবনে সিনা', sure: true },
    'ctg medical er emergency number ta lagbe': { kind: 'hospital-place', words: 'ctg medical' },
    'square hospital ta khuje ekhane rakho': { kind: 'hospital-place', words: 'square', keep: true },
  });
  does(MAP, { 'সবচেয়ে কাছে যেইডা ওইডা দেহান': { kind: 'hospital-open' }, 'এইসব ম্যাপ ট্যাপ বুঝি না নাম ধইরা দেখান কোনডা কোনহানে': { kind: 'hospital-view', view: 'list' } });
  does(PLACE, { 'এইখানে একটা ফোন লাগান তো সিট খালি আছে নাকি জিগাই': { kind: 'hospital-call' }, 'আচ্ছা এখান থেকে যেতে কতক্ষণ লাগবে গুগল ম্যাপে দেখাও': { kind: 'tap', name: 'Directions' } });
});

test('what somebody has is their own, and the way there is no page help', () => {
  does(HOME, {
    'আমার নথি দেখাও': { kind: 'screen', path: '/documents' }, 'আমার নথি কোথায়': { kind: 'screen', path: '/documents' }, 'আমার ওষুধ দেখাও': { kind: 'screen', path: '/reminders' },
    'আমার মায়ের ওষুধ কোথায় পাব': { kind: 'answer', about: 'Pharmacy' }, 'kindly make one report with all my health information I have to show it to my doctor': { kind: 'screen', path: '/report' },
    'ডিউটির জন্য হাসপাতালে যাইতে পারি না অনলাইনে কি ডাক্তার দেখানো যায়': { kind: 'screen', path: '/teleconsultation' },
  });
  does(on('/family', [named('Back'), named('Add family profile', 'link')]), {
    'go back to the first page': { kind: 'screen', path: '/' }, 'প্রথম পাতায় ফিরে যাও': { kind: 'screen', path: '/' }, 'ফিরে যাও': { kind: 'tap', name: 'Back' },
    'ছোট ভাইয়ের ডেঙ্গু পজিটিভ আসছে প্লাটিলেট কত হলে হসপিটালে নিবো': { kind: 'condition', condition: 'dengue_fever' },
  });
});

test('the family form: who somebody is ends their name, and "her in here" adds the person', () => {
  does(FAMILY, {
    'নাম রাফি আমার ছোট ভাই ক্লাস থ্রিতে পড়ে': { fills: [{ index: 0, value: 'রাফি'.normalize('NFC') }, { index: 1, value: bothNames('Family member')[0] }] },
    'নাম হইলো রাহেলা বেগম আমার মা হয়': { fills: [{ index: 0, value: 'রাহেলা বেগম'.normalize('NFC') }, { index: 1, value: bothNames('Parent / guardian')[0] }] },
    'nam rahima amar ma': { fills: [{ index: 0, value: 'rahima' }, { index: 1, value: bothNames('Parent / guardian')[0] }] },
  });
  does(on('/family', [named('Add family profile', 'link')]), { 'মোর মায় একলা থাহে হের ওষুধপত্র সব মুই দেহি হেরে এইহানে ঢুকাইতে চাই': { kind: 'person', relation: 'parent' } });
  does(HOME, { 'আম্মুকে এখানে অ্যাড করা যায়': { kind: 'person', relation: 'parent' } });
});

test('a note: told in the middle, with its title, or only wanted', () => {
  does(on('/my-health/journal', [named('Add note', 'link')]), {
    'দুইদিন ধইরা বুক ধড়ফড় করে এইডা লেইখা রাখেন ডাক্তররে দেখামু': { kind: 'note', value: 'দুইদিন ধইরা বুক ধড়ফড় করে' }, 'ekta jinish likhe rakhte hobe': { kind: 'note', value: '' },
  });
  does(on('/my-health', [named('Notes', 'link')]), { 'রোজ রোজ প্রেশার মাপি এটা কোথায় লিখে রাখবো': { kind: 'note', value: '' } });
  does(NOTE, { 'টাইটেল দাও আম্মুর সুগার আর নিচে লেখো ফাস্টিং নাইন পয়েন্ট টু': { kind: 'fill-many', fills: [{ index: 0, value: 'আম্মুর সুগার'.normalize('NFC') }, { index: 1, value: 'ফাস্টিং নাইন পয়েন্ট টু'.normalize('NFC') }] } });
});

test('a paper: when the test was made is no yes, and a picture is given with a finger', () => {
  assert.equal(understand('28 december korano hoise', PAPER).press, undefined);
  does(PAPER, { 'chobi ta o dite chai': { kind: 'tap', name: 'Add photo or file' }, 'hoise, save koro': { kind: 'tap', name: 'Add document' } });
  const asked = { ...PAPER, asked: 'tap', pending: { ...named('Add document'), index: 1 } };
  does(asked, { 'chobi ta o dite chai': { kind: 'tap', name: 'Add photo or file' }, 'hoise, save koro': { kind: 'tap-yes' }, 'ছবি লাগবে না, এমনিই রাখেন': { kind: 'tap-yes' }, 'হ্যাঁ': { kind: 'tap-yes' } });
  does(on('/documents', [named('Add document', 'link')]), { 'ডাক্তরের কাগজ খালি হারায়া যায় এইখানে ফটো তুইলা রাখন যাইবো নি': { kind: 'answer', about: 'Photo' }, 'রিপোর্টে হিমোগ্লোবিন এইট পয়েন্ট ফাইভ লেখা এটা কি খুব কম': { kind: 'answer', about: 'Result' } });
});

test('settings: until when it is to be quiet, which voice, and everything wiped asks first', () => {
  const alerts = on('/settings/voice-alerts', [named('Spoken alerts', 'switch'), named('Quiet hours', 'switch')]);
  does(alerts, {
    'রাইত এগারোটার পরে আর ডাকাডাকি কইরো না ফজর পর্যন্ত চুপ থাকবা': { kind: 'quiet', from: '23:00', to: '06:00' }, 'only the medicine one should speak not the others': { kind: 'alerts', only: 'medicine' },
    'ভয়েসটা কেমন শোনায় একবার টেস্ট করেন তো': { kind: 'alerts', play: true },
  });
  does(on('/settings', [named('Clear history'), named('Delete data on this device')]), { 'মোবাইলডা বেইচা দিমু আমার যা যা আছে সব মুইছা দেন': { kind: 'tap', name: 'Delete data on this device' } });
  does(HOME, { 'please make it Bangla my mother cannot read English': { kind: 'language', language: 'bn' }, 'ইতা ফ্রি নি না টেকা কাটবো': { kind: 'answer', about: 'Free' }, 'eta ki real daktar naki robot': { kind: 'answer', about: 'NotADoctor' } });
});

test('first aid: what is done already is not told again, and a line asked about is not ticked', () => {
  const ready = on('/first-aid/readiness', ['Know how to contact the responsible person', 'Keep a clean pair of gloves'].map((name) => named(name, 'check', { row: true })));
  does(ready, { 'who is this responsible person I don\'t know anyone like that': { kind: 'answer', about: 'Responsible' } });
  const burns = on('/first-aid/burns', [named('Next step'), named('Call 999', 'link')], [], { steps: 6, step: 0 });
  does(burns, { '২০ মিনিট পানি দেওয়া হইছে এহন কি হরমু': { kind: 'step' } });
});
