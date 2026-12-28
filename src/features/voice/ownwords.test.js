/* People's own words. On 28 December 2026 the voice was tested with 664 lines written by someone who did not know
   what the app understands, and a third of them failed. These are a few of each kind that failed, so that they stay
   understood. The screens are made up of the names the real screens show. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionKey } from '../conditions/conditionSearch.js';
import { ageIn, conditionSaid, guideNamed, isEmergency, screenForCommand } from './commands.js';
import { eitherSaid, isAComplaint } from './complaints.js';
import { bothNames, controlSaid, fieldsSaid, intentsSaid, ordinalSaid, timeIn, writeSaid } from './controls.js';
import { pickHeard, understand } from './understand.js';
import { asEnglish, fold, yesNo } from './words.js';

const named = (name, kind = 'button', row = false, more = {}) => ({ name, names: bothNames(name), kind, row, ...more });
const box = (name, type = 'text', value = '') => ({ name, names: bothNames(name), type, options: [], el: { value } });
const TABS = ['Home', 'First aid', 'Nearby', 'Doctors', 'Profile'].map((name) => named(name, 'link'));
const on = (path, controls = [], fields = [], search = '') => { const all = [...controls, ...TABS]; return { path, search, screen: { controls: all, fields, lines: all.filter((c) => c.row), sheet: false } }; };
const HOME = on('/', [named('My health', 'link'), named('Family', 'link'), named('Documents', 'link')], [box('Search symptoms', 'search')]);
const what = (action, where) => {
  if (action.kind === 'condition') return conditionKey(action.condition) + (action.age ? `@${action.age}` : '');
  if (action.kind === 'guide') return `guide:${action.id}`;
  if (action.kind === 'screen') return `→${action.path}${action.then ? `+${action.then}` : ''}`;
  if (action.kind === 'tap') return `tap:${where.screen.controls[action.index].name}`;
  if (action.kind === 'fill') return `fill:${where.screen.fields[action.index].name}=${action.value}`;
  if (action.kind === 'fill-many') return `fill:${action.fills.map((f) => `${where.screen.fields[f.index].name}=${f.value}`).join('&')}`;
  if (action.kind === 'doctor-kind') return `doctor:${action.id}`;
  if (action.kind === 'hospital-view') return `view:${action.view}`;
  if (action.kind === 'step') return `step:${action.action}`;
  if (action.kind === 'remind') return `remind:${action.name}@${action.time}`;
  if (action.kind === 'scroll') return `scroll:${action.to}`;
  return action.kind;
};
const check = (cases, where = HOME) => { for (const [said, means] of Object.entries(cases)) assert.equal(what(understand(said, where), where), means, said); };

test('a complaint with other words in between, with an English word, or in the form a region says it', () => check({
  'আমার পেটে খুব ব্যথা করছে': 'abdominal_pain', 'আমার কোমরে খুব ব্যথা, উঠতে বসতে কষ্ট হয়': 'low_back_pain', 'প্রস্রাব করার সময় খুব জ্বালাপোড়া করে': 'uti',
  'পেটে অনেক পেইন হচ্ছে, একটু হেল্প করো': 'abdominal_pain', 'কয়দিন ধরে কোমরে ব্যাক পেইন হচ্ছে, কী করবো': 'low_back_pain', 'অনেকদিন ধরে রাতে ঘুমের প্রবলেম হচ্ছে': 'insomnia',
  'সকাল থেকে লুজ মোশন হচ্ছে, স্যালাইন খাবো নাকি ডাক্তার দেখাবো': 'diarrhoea', 'আমার মেয়ের বয়স ৫ বছর আর ওর অনেক টেম্পারেচার': 'fever@child_s',
  'My stomach is paining a lot': 'abdominal_pain', 'I feel burning when I pass urine': 'uti', 'I have gastric problem, my chest burns after eating': 'gastritis',
  'amar khub mathay byatha': 'headache', 'meyer boyosh pach bosor, or jwor ashche': 'fever@child_s', 'শ্বাস নিতে কষ্ট হচ্ছে': 'bronchial_asthma',
}));

test('an injury in everyday and regional forms; a burning feeling is still no burn', () => {
  const cases = {
    'বাচ্চার গলায় খাবার আটকাইছে': 'choking', 'হাত ভাঙছে মনে হয় কী করবো': 'fracture', 'পড়ে গিয়ে হাত ফ্র্যাকচার হইছে মনে হচ্ছে': 'fracture', 'আম্মু হঠাৎ সেন্সলেস হয়ে পড়ে গেছে': 'fainting',
    'গরম তেলে হাত বার্ন হয়ে গেছে': 'burns', 'vai re sape katse ekhuni, ki korbo': 'snake_bite', 'ekjon ke current a dhorse, ki korbo': 'electric_shock', 'pore giye hat venge gese mone hoy': 'fracture',
    'Someone fell down and I think the hand is broken': 'fracture', "Food is stuck in my baby's throat and he cannot breathe": 'choking',
  };
  for (const [said, id] of Object.entries(cases)) assert.equal(guideNamed(said)?.id, id, said);
  for (const said of ['I have gastric problem, my chest burns after eating', 'I feel burning when I pass urine', 'রক্ত পরীক্ষা']) assert.equal(guideNamed(said), null, said);
  // Words that only say how bad it is give way to the injury named with them; the call itself never does.
  assert.equal(understand('আমার ভাইকে সাপে কামড়াইছে, ইমার্জেন্সি, তাড়াতাড়ি বলো', HOME).kind, 'guide');
  assert.equal(understand('সাপে কামড়েছে, অ্যাম্বুলেন্স ডাকো', HOME).kind, 'emergency');
  assert.equal(understand('শ্বাস নিতে পারছে না', HOME).kind, 'emergency');
  assert.ok(isEmergency('I cannot breathe'));
});

test('the chest is not a booking, and what Veda has nothing for is answered as such', () => {
  for (const said of ['আমার মায়ের বুকে ব্যথা করছে', 'বুকে ব্যথা', 'buke betha korche', 'my mother has chest pain', 'প্রেসার বেড়ে গেছে', 'দাঁতে ব্যথা', 'কুকুরে কামড় দিয়েছে']) {
    assert.equal(understand(said, HOME).kind, 'not-in-veda', said);
  }
  assert.equal(understand('দাঁতে ব্যথা', HOME).doctor, 'dental');
  assert.equal(what(understand('বুক করো', HOME), HOME), '→/teleconsultation', '"বুক করো" still books');
  assert.equal(asEnglish(fold('বুকে ব্যথা')), fold('বুকে ব্যথা'));
  for (const said of ['ওষুধ লাগবে', 'নাপা কয়টা খাবো', 'I need medicine']) assert.equal(understand(said, HOME).kind, 'which-complaint', said);
  assert.deepEqual(eitherSaid('পেট খারাপ হইছে সকাল থেকে'), ['diarrhoea', 'abdominal_pain']);
  assert.equal(understand('পেট খারাপ হইছে সকাল থেকে', HOME).kind, 'either');
  assert.ok(isAComplaint('চোখ উঠেছে'));
  assert.equal(isAComplaint('লেখা বড় করো'), false);
  assert.equal(understand('লেখা বড় করো', HOME).kind, 'nothing', 'a sentence that ends in a word for yes is not small talk');
});

test('"ক্যান্সেল করো" is a no, and the button named again is a yes', () => {
  for (const said of ['ক্যান্সেল করো', 'ক্যান্সেল', 'বাদ দাও', 'না থাক', 'দরকার নেই', 'leave it', 'cancel it']) assert.equal(yesNo(said), 'no', said);
  for (const said of ['হ্যাঁ', 'ওকে', 'চাপো', 'করো', 'go ahead', 'do it', 'confirm']) assert.equal(yesNo(said), 'yes', said);
  const asked = { ...on('/settings', [named('ইতিহাস মুছুন')]), asked: 'tap', pending: { names: bothNames('ইতিহাস মুছুন') } };
  assert.equal(understand('ক্যান্সেল করো', asked).kind, 'tap-no');
  assert.equal(understand('মুছে দাও', asked).kind, 'tap-yes');
  const booking = { ...on('/teleconsultation/1/review', [named('Confirm booking')]), asked: 'tap', pending: { names: bothNames('Confirm booking') } };
  assert.equal(understand('ক্যান্সেল করো', booking).kind, 'tap-no', 'a booking is not sent by "cancel"');
});

test('a box gets what was meant, not the order around it; several boxes in one sentence', () => {
  const reminder = [box('Reminder', 'text', 'Follow up with doctor'), box('Time', 'time', '09:00')];
  const family = [box('Profile name'), { ...box('Relationship', 'select'), options: [] }];
  const one = (said, fields) => JSON.stringify(fieldsSaid(said, fields));
  assert.equal(one('প্রোফাইলের নাম মা দাও', family), '[{"index":0,"value":"মা"}]');
  assert.equal(one('প্রোফাইলের নামের বক্সে মা টাইপ করো', family), '[{"index":0,"value":"মা"}]');
  assert.equal(one('প্রোফাইল নেম এ মা লিখো', family), '[{"index":0,"value":"মা"}]');
  assert.equal(one('Put Ma as the profile name', family), '[{"index":0,"value":"Ma"}]');
  assert.equal(one('name is Ma', family), '[{"index":0,"value":"Ma"}]');
  assert.equal(one('রিমাইন্ডারটা নাপার জন্য, ওটা লিখে দাও', reminder), '[{"index":0,"value":"নাপা"}]');
  assert.equal(one('রিমাইন্ডারে নাপা আর টাইম রাত 9টা সেট করো', reminder), '[{"index":0,"value":"নাপা"},{"index":1,"value":"রাত 9টা"}]');
  assert.equal(one('The reminder is for Napa and the time is 9 at night', reminder), '[{"index":0,"value":"Napa"},{"index":1,"value":"9 at night"}]');
  assert.equal(one('নোট জ্বর হয়েছিল তিন দিন', [box('Note', 'textarea')]), '[{"index":0,"value":"জ্বর হয়েছিল তিন দিন"}]', '"দিন" is days here');
  assert.equal(fieldsSaid('I am done, save the reminder', reminder), null, 'a label inside another sentence is only a word of it');
  assert.equal(writeSaid('নাপা লেখো'), 'নাপা');
  assert.equal(writeSaid('লেখো, কাল সকালে ডাক্তার দেখাতে হবে'), 'কাল সকালে ডাক্তার দেখাতে হবে');
  const form = on('/reminders/new', [named('Save')], reminder);
  check({ 'নাপা লেখো': 'write', 'সকাল ৮টা': 'fill:Time=সকাল ৮টা', 'নাপা, রাত ৯টায়': 'fill:Reminder=নাপা&Time=নাপা, রাত ৯টায়', 'হয়ে গেছে, এটা রেখে দাও': 'tap:Save', 'ঠিক আছে, এবার সেভ করে দাও': 'tap:Save',
    'I am done, save the reminder': 'tap:Save', 'save it': 'tap:Save' }, form);
  const journal = on('/my-health/journal/new', [named('Save note')], [box('Title'), box('Note', 'textarea')]);
  assert.equal(understand('লেখো, কাল সকালে ডাক্তার দেখাতে হবে', journal).kind, 'write', 'what is dictated is not a wish to see the doctors');
  const doctors = on('/teleconsultation', [named('Dr. Nabil Hasan', 'link', true)], [box('Find doctors', 'search')]);
  assert.equal(what(understand('ডাক্তার নাবিল হাসানের প্রোফাইল ওপেন করো', doctors), doctors), 'tap:Dr. Nabil Hasan', 'a search box is not written in by a sentence that only has a word of its label');
});

test('a time inside a sentence; "একটা" is not always one o\'clock', () => {
  assert.deepEqual(timeIn('সকাল আটটায় আমাকে নাপা খাওয়ার কথা মনে করিয়ে দিও'), { value: '08:00', rest: 'আমাকে নাপা খাওয়ার কথা মনে করিয়ে দিও' });
  assert.equal(timeIn('sokal 8 tay napa khawar reminder dao').value, '08:00');
  assert.equal(timeIn('Napa at 9 pm').value, '21:00');
  assert.equal(timeIn('নাইন পি এম').value, '21:00');
  assert.equal(timeIn('একটা নতুন রিমাইন্ডার দিতে চাই'), null);
  assert.equal(timeIn('দুপুর একটায় ওষুধ').value, '13:00');
  check({ 'সকাল আটটায় আমাকে নাপা খাওয়ার কথা মনে করিয়ে দিও': 'remind:নাপা@08:00', 'Remind me to take Napa tablet at 8 in the morning': 'remind:Napa tablet@08:00', 'set reminder Napa 8 am': 'remind:Napa@08:00',
    'একটা নতুন রিমাইন্ডার দিতে চাই': '→/reminders+add' });
});

test('what a person wants, without the name of the button', () => {
  assert.deepEqual(intentsSaid('হয়ে গেছে, এটা রেখে দাও'), ['save', 'done']);
  const reminders = on('/reminders', [named('রিমাইন্ডার যোগ করুন')]);
  check({ 'একটা নতুন রিমাইন্ডার দিতে চাই': 'tap:রিমাইন্ডার যোগ করুন', 'নতুন একটা রিমাইন্ডার অ্যাড করো': 'tap:রিমাইন্ডার যোগ করুন' }, reminders);
  const settings = on('/settings', [named('ইতিহাস মুছুন'), named('এই ডিভাইসের তথ্য মুছুন'), named('ভাষা', 'link', true)]);
  check({ 'আমার ইতিহাসটা মুছে ফেলো': 'tap:ইতিহাস মুছুন', 'হিস্ট্রি ডিলিট করে দাও': 'tap:ইতিহাস মুছুন' }, settings);
  const place = on('/nearby/x', [named('কল', 'button', false, { disabled: true }), named('দিকনির্দেশনা', 'link', false, { byHand: true }), named('সেবা সংরক্ষণ')]);
  check({ 'এই ক্লিনিকটা সেভ করে রাখো': 'tap:সেবা সংরক্ষণ', 'এই জায়গাটা রেখে দাও, পরে লাগবে': 'tap:সেবা সংরক্ষণ', 'ওখানে কীভাবে যাবো': 'tap:দিকনির্দেশনা', 'কল করো': 'hospital-call' }, place);
  const doctor = on('/teleconsultation/1', [named('অ্যাপয়েন্টমেন্ট নিন'), named('ডাক্তার সংরক্ষণ')]);
  check({ 'এই ডাক্তারের কাছে সিরিয়াল দিতে চাই': 'tap:অ্যাপয়েন্টমেন্ট নিন', 'এই ডাক্তারের একটা অ্যাপয়েন্টমেন্ট বুক করো': 'tap:অ্যাপয়েন্টমেন্ট নিন' }, doctor);
  const login = on('/login', [named('সাইন ইন'), named('অ্যাকাউন্ট খুলুন')], [box('ইমেইল', 'email'), box('পাসওয়ার্ড', 'password')]);
  check({ 'আমার তো অ্যাকাউন্ট নাই, একটা খুলবো': 'tap:অ্যাকাউন্ট খুলুন', 'নতুন অ্যাকাউন্ট ক্রিয়েট করবো': 'tap:অ্যাকাউন্ট খুলুন' }, login);
  const firstAid = on('/first-aid', [named('অতিরিক্ত রক্তক্ষরণ', 'link', true), named('প্রাথমিক চিকিৎসার প্রস্তুতি', 'link', true)]);
  check({ 'প্রস্তুতির তালিকা দেখাও': 'tap:প্রাথমিক চিকিৎসার প্রস্তুতি', 'প্রস্তুতির চেকলিস্টটা ওপেন করো': 'tap:প্রাথমিক চিকিৎসার প্রস্তুতি' }, firstAid);
  const profile = on('/profile', [named('আমার স্বাস্থ্য', 'link', true), named('স্বাস্থ্য নথি', 'link', true)]);
  check({ 'আমার স্বাস্থ্য খোলো': 'tap:আমার স্বাস্থ্য' }, profile);
});

test('a line of a list by its place or its name; the map or the list, also with a "not"', () => {
  for (const said of ['২ নম্বরটা খোলো', 'তালিকার দ্বিতীয় জায়গাটা খুলে দেখাও', 'লিস্টের দুই নাম্বারটা ওপেন করো', 'লিস্টের সেকেন্ডটা ওপেন করো', 'Open the second place in the list', 'open the second one', 'ditiyo ta dekhao']) {
    assert.equal(ordinalSaid(said), 1, said);
  }
  assert.equal(ordinalSaid('first aid'), null);
  const list = on('/nearby', [named('Maayer Hasi Satelite Clinic', 'button', true), named('Continental Hospital (formerly United Hospital)', 'button', true)], [box('Search by name', 'search')], '?view=list');
  check({ 'Open Continental Hospital': 'tap:Continental Hospital (formerly United Hospital)', 'open the second one': 'tap:Continental Hospital (formerly United Hospital)',
    'কন্টিনেন্টাল হাসপাতালটা খোলো': 'tap:Continental Hospital (formerly United Hospital)', 'মানচিত্র লাগবে না, তালিকাটা দেখাও': 'view:list', 'ম্যাপ বাদ দাও, লিস্ট আকারে দেখাও': 'view:list',
    'Show the places as a list, not the map': 'view:list', 'ম্যাপ দেখাও': 'view:map', 'কল করো': 'hospital-open' }, list);
  const switches = on('/settings/voice-alerts', [named('Spoken alerts', 'switch'), named('Quiet hours', 'switch')]);
  assert.deepEqual(understand('প্রথমটা চালু করো', switches), { kind: 'switch', index: 0, on: true });
});

test('going back, scrolling, reading and turning the voice off, inside a sentence', () => {
  const page = on('/symptom-checker', [named('Fever', 'link', true)], [box('Search symptoms', 'search')]);
  check({ 'একটু নিচে নামাও, আরো দেখবো': 'scroll:down', 'Scroll down, I want to see more': 'scroll:down', 'স্ক্রল ডাউন করো, বাকি সিম্পটমসগুলো দেখবো': 'scroll:down', 'Go back to the previous screen': 'back',
    'আগের পাতায় ফিরে যাও': 'back', 'আমি চোখে কম দেখি, পাতাটা পড়ে শোনাও': 'read', 'My eyes are weak, please read this page to me': 'read',
    'থামো আর শুনতে হবে না': 'stop', 'ভয়েসটা অফ করে দাও': 'stop', 'এখন আর শোনার দরকার নাই, মাইকটা বন্ধ করে দাও': 'stop', 'turn off the voice': 'stop',
    'তুমি কী কী করতে পারো বলো তো': 'help', 'এটা কীভাবে চালায়': 'help', 'tumi ki ki korte paro': 'help' }, page);
  assert.equal(conditionSaid('কোমরের নিচের দিকে ব্যথা')?.condition.family, 'low_back_pain', '"নিচে" in a complaint is no wish to scroll');
  const guide = on('/first-aid/burns', [named('Previous'), named('Next')]);
  check({ 'প্রিভিয়াস স্টেপটা আবার শোনাও': 'step:prev', 'হয়ে গেছে, নেক্সট স্টেপ বলো': 'step:next', 'go back one step': 'step:prev', 'go back': 'back' }, guide);
  const guidance = on('/symptom-checker', [named('Save to history'), named('Find a doctor')], [], '?id=fever&age=child_s');
  check({ 'এই পেজটা পড়ে শোনাও, ফিভারের জন্য কী লেখা আছে': 'read', 'সেভ টু হিস্ট্রি করে রাখো': 'tap:Save to history', 'এটা হিস্ট্রিতে সেভ করে রাখো': 'tap:Save to history' }, guidance);
});

test('screens asked for by what they are, and the one named as where one comes from', () => {
  const cases = { 'আমি যেগুলো রেখে দিছিলাম সেগুলো দেখাও': '/saved', 'save kora jinish gula dekhao': '/saved', 'শরীরের ছবি দেখাও': '/body-map', 'আগে কী কী খুঁজছিলাম সেটা দেখাও': '/history',
    'আমার প্রেসক্রিপশন আর টেস্টের রিপোর্টগুলো দেখাও': '/documents', 'আমার অ্যাকাউন্টে ঢুকতে চাই': '/login', 'একদম প্রথম পাতাটায় নিয়ে যাও তো': '/', 'সাইন ইন করবো, প্রোফাইল থেকে সাইন ইন এ যাও': '/login',
    'মাই হেলথ থেকে রিমাইন্ডারস দেখাও': '/reminders', 'অ্যাপয়েন্টমেন্টস দেখাও, ডক্টরের সিরিয়াল কবে': '/appointments', 'book an appointment': '/teleconsultation', 'Dhaka Medical': '/nearby' };
  for (const [said, path] of Object.entries(cases)) assert.equal(screenForCommand(said) || screenForCommand(asEnglish(fold(said))), path, said);
  check({ 'শিশু বিশেষজ্ঞ দেখান': 'doctor:child', 'বাবুর জন্য একজন চাইল্ড স্পেশালিস্ট খুঁজে দাও': 'doctor:child', 'cardiologist please': 'doctor:heart', 'ডক্টরস থেকে কার্ডিওলজিস্ট খুঁজে দাও': 'doctor:heart',
    'হাসপাতালে কীভাবে যাবো': 'directions', 'I want to write something in my health diary': '→/my-health/journal', 'app ta banglay kore dao': 'language' });
});

test('an age read off the screen, and English numbers said in Bangla', () => {
  for (const said of ['১৮ প্লাস', 'আঠারোর বেশি', 'eighteen plus', 'over 18', 'এইটিন প্লাস ইয়ার্স সিলেক্ট করো, বয়স থার্টি ফাইভ']) assert.equal(ageIn(said), 'adult', said);
  assert.equal(ageIn('এজ ফাইভ ইয়ার্স, থ্রি টু এইট ইয়ার্স টা দাও'), 'child_s');
  assert.equal(ageIn('pach bosor, 3-8 er ta den'), 'child_s');
  assert.equal(ageIn('char din dhore jor', { bare: false }), '', '"char" before "din" is four days, not an age');
});

test('a later guess of the recogniser is not read aloud, and "thank | thank you" is thanks', () => {
  assert.equal(pickHeard(['I cannot breed', 'I cannot breathe', 'I cannot read'], HOME).action.kind, 'emergency');
  assert.equal(pickHeard(['thank', 'thank you'], HOME).action.kind, 'chat');
  assert.equal(pickHeard(['জানি না কী', 'পড়ে শোনাও'], HOME).action.kind, 'nothing');
});

test('a word of English is not a Bangla word that sounds a little like it', () => {
  const alerts = on('/settings/voice-alerts', [named('Preview alert')], [{ ...box('ভাষা', 'select'), options: [] }]);
  assert.notEqual(understand('ভয়েস অ্যালার্ট খোলো', alerts).kind, 'fill');
  assert.equal(controlSaid('মুছে দাও', [named('ইতিহাস মুছুন')])?.index, 0, 'two forms of one verb');
});

/* ---------- where a wrong reading could do harm ---------- */
test('pain in the chest, an injury, something swallowed, a pregnancy: no page is opened, also not that of what else was named', () => {
  for (const said of ['বুকে ব্যথা আর বমি', 'বুকে ব্যথা আর শ্বাসকষ্ট', 'chest pain and vomiting', 'buke betha ar bomi', 'মাথায় আঘাত লেগেছে, ব্যথা করছে', 'পড়ে গিয়ে কোমরে ব্যথা পেয়েছি', 'accident hoye matha betha',
    'I fell and my back hurts', 'বিষ খেয়ে ফেলেছে', 'ঘুমের ওষুধ বেশি খেয়ে ফেলেছে', 'আমি গর্ভবতী, জ্বর এসেছে', 'পেটের বাচ্চা নড়ছে না']) {
    const action = understand(said, HOME);
    assert.deepEqual([action.kind, action.urgent], ['not-in-veda', true], said);
  }
  assert.equal(what(understand('মাথাটা ফেটে যাচ্ছে ব্যথায়', HOME), HOME), 'headache', 'a way of speaking, no injury');
  assert.equal(what(understand('বুক জ্বালা করছে', HOME), HOME), 'gastritis');
  assert.equal(what(understand('মা হঠাৎ অজ্ঞান হয়ে পড়ে গেছে', HOME), HOME), 'guide:fainting', 'what has a guide opens it');
});

test('"stop the blood" is not "stop the voice"', () => {
  check({ 'রক্ত বন্ধ করো': 'guide:bleeding', 'রক্ত বন্ধ করবো কীভাবে': 'guide:bleeding', 'rokto bondho korbo kivabe': 'guide:bleeding', 'বন্ধ করো': 'stop', 'ভয়েস বন্ধ করো': 'stop' });
  const settings = on('/settings', [named('ভয়েস অ্যালার্ট', 'link', true)]);
  assert.notEqual(understand('ভয়েস অ্যালার্ট অফ লেখাটায় ক্লিক করো', settings).kind, 'stop');
});

test('nothing is deleted, sent or cancelled by an answer that was not a plain yes', () => {
  const asked = (name) => ({ ...on('/x', [named(name)]), asked: 'tap', pending: { names: bothNames(name) } });
  for (const said of ['পরে করো', 'পরে', 'later', 'দাঁড়াও', 'ভুল হয়েছে', 'ইতিহাস মুছো না', 'না', 'ক্যান্সেল করো']) assert.equal(understand(said, asked('ইতিহাস মুছুন')).kind, 'tap-no', said);
  for (const said of ['জ্বর', 'কী', 'আচ্ছা দেখি কী হয়']) assert.notEqual(understand(said, asked('ইতিহাস মুছুন')).kind, 'tap-yes', said);
  // "Cancel visit?" and then "ক্যান্সেল": the visit, or this question? It is asked again.
  for (const said of ['ক্যান্সেল', 'ক্যান্সেল করো', 'cancel']) assert.equal(understand(said, asked('Cancel visit')).kind, 'nothing', said);
  assert.equal(understand('হ্যাঁ ক্যান্সেল করো', asked('Cancel visit')).kind, 'tap-yes');
  assert.equal(understand('না', asked('Cancel visit')).kind, 'tap-no');
});

test('words that are spelled the same in Banglish and in English', () => {
  // "ache" is আছে, "date" a day, "Ace" a medicine: none of them is a complaint by itself.
  for (const said of ['amar pete baccha ache', 'ekhane ki ki ache', 'change the date', 'a bit more']) assert.notEqual(understand(said, HOME).kind, 'condition', said);
  for (const said of ['ekhane ki ki ache', 'change the date', 'a bit more']) assert.notEqual(understand(said, HOME).kind, 'not-in-veda', said);
  check({ 'stomach ache': 'abdominal_pain', 'my back aches': 'low_back_pain', 'I have an ache in my knee': 'knee_joint_pain' });
  for (const said of ['date betha', 'a dog bit me']) assert.equal(understand(said, HOME).kind, 'not-in-veda', said);
});
