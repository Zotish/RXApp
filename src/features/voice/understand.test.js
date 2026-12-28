/* What a person meant, for speech and typing alike. The Bangla here is written the way Chrome's recogniser wrote it
   in the voice test of 27 December 2026 (for example "রক্ত পরছে" for "রক্ত পড়ছে", "খিচুনি" without its chandrabindu). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionKey } from '../conditions/conditionSearch.js';
import { bothNames } from './controls.js';
import { REPLY_KEYS, reply } from './replies.js';
import { SUGGESTION_PLACES, suggestionsFor } from './suggestions.js';
import { areaSaid, destinationFor, pickHeard, placeOf, understand } from './understand.js';

const AT_MENU = { path: '/voice', search: '' };
/** What understand made of the words, in a few letters: "→/nearby", "fever", "guide:burns", "call". */
const short = (action) => {
  if (action.kind === 'screen') return `→${action.path}`;
  if (action.kind === 'condition') return conditionKey(action.condition) + (action.age ? `@${action.age}` : '');
  if (action.kind === 'guide') return `guide:${action.id}`;
  if (action.kind === 'emergency') return 'call';
  if (action.kind === 'age') return `age:${action.age}`;
  if (action.kind === 'doctor-kind') return `doctor:${action.id}`;
  if (action.kind === 'hospital-division') return `division:${action.division}`;
  if (action.kind === 'hospital-place') return `place:${action.words}`;
  if (action.kind === 'body-area') return `area:${action.area}`;
  if (action.kind === 'step') return `step:${action.action}`;
  if (action.kind === 'language') return `language:${action.language}`;
  if (action.kind === 'chat') return `chat:${action.about}`;
  return action.kind;
};
const check = (cases, where = AT_MENU) => { for (const [said, means] of Object.entries(cases)) assert.equal(short(understand(said, where)), means, said); };

test('each screen is its own conversation', () => {
  assert.equal(placeOf({ path: '/symptom-checker', search: '' }), 'symptoms');
  assert.equal(placeOf({ path: '/symptom-checker', search: '?id=fever' }), 'age');
  assert.equal(placeOf({ path: '/symptom-checker', search: '?id=fever&age=adult' }), 'guidance');
  assert.equal(placeOf({ path: '/first-aid/burns' }), 'guide');
  assert.equal(placeOf({ path: '/first-aid/library' }), 'menu');
  assert.equal(placeOf({ path: '/nearby/bd-1' }), 'hospital');
  assert.equal(placeOf({ path: '/family' }), 'menu');
});

test('spoken Bangla: screens', () => check({
  'হাসপাতাল': '→/nearby', 'হসপিটাল কোথায়': '→/nearby', 'ক্লিনিক': '→/nearby', 'কাছের হাসপাতাল কোথায়': 'hospital-near',
  'ডাক্তার': '→/teleconsultation', 'আমি ডাক্তার দেখাতে চাই': '→/teleconsultation', 'ডক্টর দেখাবো': '→/teleconsultation', 'বুক করো': '→/teleconsultation',
  'আমার অ্যাপয়েন্টমেন্ট দেখাও': '→/appointments', 'প্রাথমিক চিকিৎসা': '→/first-aid', 'লক্ষণ পরীক্ষা': '→/symptom-checker', 'বডি ম্যাপ': '→/body-map',
  'ওষুধের রিমাইন্ডার দাও': '→/reminders', 'আজকের কাজ': '→/my-health/today', 'পরিবার': '→/family', 'রিপোর্ট দেখাও': '→/report', 'সেটিং': '→/settings',
  'ডকুমেন্ট': '→/documents', 'হোমে যাও': '→/', 'শিশু ডাক্তার': 'doctor:child', 'ঢাকার হাসপাতাল': 'division:dhaka', 'ঢাকা মেডিকেল': 'place:ঢাকা মেডিকেল',
  'মিরপুরের হাসপাতাল কোথায়': 'place:মিরপুরের',
}));

test('spoken Bangla: a complaint opens its condition, not a screen that shares a word with it', () => check({
  'জ্বর': 'fever', 'আমার জ্বর হয়েছে': 'fever', 'আমার ফিভার হয়েছে': 'fever', 'আজ সকাল থেকে জ্বর': 'fever', 'আমার মাথা ব্যথা করছে': 'headache',
  'আমার পেটে ব্যথা করছে': 'abdominal_pain', 'বুক জ্বালা করছে': 'gastritis', 'মাথা ঘুরছে': 'vertigo', 'ঘুম আসে না': 'insomnia', 'টেনশন হচ্ছে': 'anxiety_depression',
  'প্রস্রাবে জ্বালাপোড়া': 'uti', 'সর্দি কাশি': 'common_cold', 'ডায়রিয়া হয়েছে': 'diarrhoea', 'জ্বরের ওষুধ': 'fever',
}));

test('a condition and an age said together open the guidance at once', () => check({
  'আমার ৫ বছরের ছেলের জ্বর': 'fever@child_s', 'আমার বাচ্চার জ্বর': 'fever@which-child', 'দুই বছরের বাচ্চার কাশি': 'cough@infant', 'my child has fever': 'fever@which-child',
  'জ্বর 103': 'fever', '৩ দিন ধরে জ্বর': 'fever',
}));

test('the thing named last is what is wanted', () => check({
  'জ্বর হয়েছে, ডাক্তার দেখাবো': '→/teleconsultation', 'ডাক্তার বলেছে ডেঙ্গু': 'dengue_fever', 'হাসপাতাল থেকে এসেছি, এখন জ্বর': 'fever',
}));

test('spoken Bangla: an emergency and an injury are understood wherever they are said', () => {
  const cases = {
    'অ্যাম্বুলেন্স ডাকো': 'call', 'ইমারজেন্সি': 'call', 'জরুরি': 'call', '999 এ কল করো': 'call', '৯৯৯': 'call', 'নয় নয় নয় এ কল করো': 'call', 'বাঁচাও': 'call', 'স্ট্রোক করেছে': 'call', 'হার্ট অ্যাটাক': 'call',
    'সাপে কামড় দিয়েছে': 'guide:snake_bite', 'হাত পুড়ে গেছে': 'guide:burns', 'রক্ত পরছে': 'guide:bleeding', 'অজ্ঞান হয়ে গেছে': 'guide:fainting',
    'গলায় খাবার আটকে গেছে': 'guide:choking', 'খিচুনি হচ্ছে': 'guide:seizure', 'কারেন্টে শক খেয়েছে': 'guide:electric_shock', 'পানিতে ডুবে গেছে': 'guide:drowning',
    'হাড় ভেঙে গেছে': 'guide:fracture', 'হিট স্ট্রোক': 'guide:heatstroke',
  };
  for (const path of ['/voice', '/', '/nearby', '/teleconsultation', '/family']) check(cases, { path, search: '' });
  check({ 'অ্যাম্বুলেন্স ডাকো': 'call', 'সাপে কামড় দিয়েছে': 'guide:snake_bite' }, { path: '/symptom-checker', search: '?id=fever' });
});

test('typed Banglish is understood like spoken Bangla', () => check({
  jor: 'fever', 'amar jor hoyeche': 'fever', 'matha betha': 'headache', 'pet betha': 'abdominal_pain', 'patla paykhana': 'diarrhoea', 'gastriker somossa': 'gastritis',
  'matha ghurche': 'vertigo', daktar: '→/teleconsultation', 'daktar dekhabo': '→/teleconsultation', haspatal: '→/nearby', 'kacher hospital': 'hospital-near',
  joruri: 'call', bachao: 'call', 'ambulance dako': 'call', 'prathomik chikitsha': '→/first-aid', 'shap kamor diyeche': 'guide:snake_bite', 'pure geche': 'guide:burns',
  'rokto porche': 'guide:bleeding', 'oggan hoye geche': 'guide:fainting', 'har bhenge geche': 'guide:fracture', oshudh: 'which-complaint', poribar: '→/family',
  'ajker kaj': '→/my-health/today', itihash: '→/history', lokkhon: '→/symptom-checker', 'book koro': '→/teleconsultation',
}));

test('English', () => check({
  fever: 'fever', 'I have a headache': 'headache', "can't sleep": 'insomnia', 'snake bite': 'guide:snake_bite', burn: 'guide:burns', bleeding: 'guide:bleeding',
  choking: 'guide:choking', 'call an ambulance': 'call', emergency: 'call', 999: 'call', 'book a doctor': '→/teleconsultation', 'find a hospital': '→/nearby',
  'nearby hospital': 'hospital-near', 'my appointments': '→/appointments', home: '→/', today: '→/my-health/today',
}));

test('stopping, repeating and help', () => {
  for (const said of ['ভয়েস বন্ধ করো', 'বন্ধ করো', 'বন্ধ করুন', 'থামো', 'থাম', 'চুপ করো', 'stop', 'be quiet']) assert.equal(understand(said, AT_MENU).kind, 'stop', said);
  for (const said of ['আবার বলো', 'আবার বল', 'আবার', 'repeat']) assert.equal(understand(said, AT_MENU).kind, 'repeat', said);
  for (const said of ['সাহায্য', 'আমার সাহায্য দরকার', 'help']) assert.equal(understand(said, AT_MENU).kind, 'help', said);
  assert.equal(understand('মেনু', AT_MENU).kind, 'menu');
  assert.notEqual(understand('নাক বন্ধ', AT_MENU).kind, 'stop', 'a blocked nose');
  assert.notEqual(understand('শ্বাস বন্ধ করে দিয়েছে মনে হচ্ছে খুব কষ্ট', AT_MENU).kind, 'stop', 'a long sentence is not a wish to turn voice off');
});

test('a stray word does not open anything', () => {
  check({ 'না': 'chat:ok', 'হ্যাঁ': 'chat:ok', 'ঠিক আছে': 'chat:ok', 'হ্যালো': 'chat:greeting', 'আসসালামু আলাইকুম': 'chat:greeting', 'ধন্যবাদ': 'chat:thanks', 'শরীর খারাপ লাগছে': 'chat:unwell' });
  check({ 'হোমিওপ্যাথি': 'nothing', 'টেলিভিশন চলছে': 'nothing', 'Amar Jawan': 'nothing', qwertyuiop: 'nothing' });
  check({ 'আচ্ছা দেখি': 'chat:ok' });
  assert.equal(understand('', AT_MENU).kind, 'nothing');
});

test('the age question: an age, a temperature, a doctor, another condition', () => {
  const asked = { path: '/symptom-checker', search: '?id=fever' };
  check({ '5 বছর': 'age:child_s', 'দুই বছর': 'age:infant', 'সাত বছরের বাচ্চা': 'age:child_s', 'শিশু': 'age:which-child', 'বড় মানুষ': 'age:adult', 40: 'age:adult' }, asked);
  check({ 'জ্বর 103': 'temperature', 103: 'temperature', 'তাপমাত্রা 102': 'temperature' }, asked);
  check({ 'শিশু বিশেষজ্ঞ ডাক্তার': 'doctor:child', 'ডাক্তার দেখাবো': '→/teleconsultation', 'কাশি': 'cough', 'অ্যাম্বুলেন্স': 'call' }, asked);
  check({ 'রিমাইন্ডার দাও': 'reminder', 'ওষুধ': 'reminder', '১০ বছর': 'age:child', 'কাছের হাসপাতাল': 'hospital-near' }, { path: '/symptom-checker', search: '?id=fever&age=child_s' });
});

test('first aid: one word is enough on its screen, and the steps of a guide', () => {
  check({ 'রক্ত': 'guide:bleeding', 'সাপ': 'guide:snake_bite', 'গরম': 'guide:heatstroke', 'কল করো': 'call', 'আটকে গেছে': 'guide:choking' }, { path: '/first-aid', search: '' });
  // "পরেরটা" and "আগের ঘা" are what the recogniser made of "পরের ধাপ" and "আগের ধাপ".
  check({ 'পরের ধাপ': 'step:next', 'পরেরটা': 'step:next', next: 'step:next', 'আগের ধাপ': 'step:prev', 'আগের ঘা': 'step:prev', 'কল করো': 'call', '999 এ কল করো': 'call' }, { path: '/first-aid/burns', search: '' });
});

test('hospitals: near me, a division, a name, the map and the list', () => {
  const there = { path: '/nearby', search: '' };
  check({ 'আমার লোকেশন': 'hospital-near', 'আমার কাছে': 'hospital-near', 'ঢাকা': 'division:dhaka', 'ঢাকার হাসপাতাল': 'division:dhaka', 'সিলেটে': 'division:sylhet', Chittagong: 'division:chattogram',
    'মিরপুর': 'place:মিরপুর', 'ঢাকা মেডিকেল': 'place:ঢাকা মেডিকেল', 'বাংলাদেশ মেডিকেল': 'place:বাংলাদেশ মেডিকেল', 'ম্যাপ দেখাও': 'hospital-view', 'তালিকা দেখাও': 'hospital-view', 'কল করো': 'hospital-open',
    'অ্যাম্বুলেন্স ডাকো': 'call', 'হাসপাতাল': 'here', 'ডাক্তার': '→/teleconsultation' }, there);
  assert.equal(understand('ঢাকা মেডিকেল', there).sure, true, 'a hospital was plainly asked for');
  assert.equal(understand('মিরপুর', there).sure, false, 'only a name Veda knows is searched');
  assert.equal(understand('কল করো', { path: '/nearby/bd-1', search: '' }).kind, 'hospital-call');
});

test('doctors: a kind, a name, booking', () => {
  const there = { path: '/teleconsultation', search: '' };
  check({ 'শিশু': 'doctor:child', 'হৃদ রোগ': 'doctor:heart', 'হৃদরোগ': 'doctor:heart', 'মেডিসিন': 'doctor:medicine', 'শিশু বিশেষজ্ঞ': 'doctor:child', 'সব ডাক্তার': 'doctor:',
    'বুক করো': 'book', 'বুক করুন': 'book', 'Book now': 'book', 'ডাক্তার ইভা': 'doctor-name', 'ইভা রহমান': 'doctor-name', 'জ্বর': 'fever' }, there);
});

test('the body map: every area by the words for its parts, and going on', () => {
  const there = { path: '/body-map', search: '' };
  check({ 'পেট': 'area:stomach', 'মাথা': 'area:head', 'হাঁটু': 'area:limbs', 'চোখ': 'area:head', 'কোমর': 'area:back', 'গলা': 'area:neck', 'ত্বক': 'area:skin', 'বুক': 'area:chest', 'পা': 'area:limbs',
    'দেখাও': 'body-continue', 'এগিয়ে যান': 'body-continue' }, there);
  assert.equal(areaSaid('পানি'), null);
});

test('a language is chosen by a command or as the answer, not by a word that only contains it', () => {
  check({ 'ভাষা পরিবর্তন করো': 'ask-language', 'change language': 'ask-language', 'ইংরেজি': 'language:en', 'ইংরেজিতে কথা বলো': 'language:en', 'বাংলায় বলো': 'language:bn', English: 'language:en' });
  check({ 'ইংরেজি': 'language:en', 'ইংলিশ': 'language:en', 'বাংলা': 'language:bn', English: 'language:en' }, { ...AT_MENU, asked: 'language' });
  assert.equal(short(understand('বাংলাদেশ মেডিকেল', { path: '/nearby', search: '' })), 'place:বাংলাদেশ মেডিকেল');
});

test('logging out needs a clear yes', () => {
  const asked = { ...AT_MENU, asked: 'logout' };
  assert.equal(understand('লগ আউট', AT_MENU).kind, 'logout');
  for (const said of ['জি না', 'না', 'লগ আউট করো না', 'না থাক', 'না ঠিক আছে', 'no']) assert.equal(understand(said, asked).kind, 'logout-no', said);
  for (const said of ['হ্যাঁ', 'জি', 'হ্যাঁ করো', 'yes']) assert.equal(understand(said, asked).kind, 'logout-yes', said);
  assert.equal(understand('হাসপাতাল', asked).kind, 'screen', 'another command is not an answer');
});

test('a later guess of the recogniser may be a command, an answer or first aid, never a disease', () => {
  assert.equal(pickHeard(['নগাও', 'লগ আউট'], AT_MENU).action.kind, 'logout');
  assert.equal(pickHeard(['মেঘ দেখাও', 'ম্যাপ দেখাও'], { path: '/nearby', search: '' }).action.kind, 'hospital-view');
  assert.equal(short(pickHeard(['বাজা', 'বাচ্চা'], { path: '/symptom-checker', search: '?id=fever' }).action), 'age:which-child');
  assert.equal(pickHeard(['থাম', 'থামো'], AT_MENU).action.kind, 'stop');
  // What the recogniser made of "হাত পুড়ে গেছে" in the test.
  assert.equal(short(pickHeard(['নাগপুরের যাছে', 'হাত পুড়ে যাচ্ছে', 'নাগপুরের যাচ্ছে'], AT_MENU).action), 'guide:burns');
  assert.equal(pickHeard(['অ্যাম্বুলেন্স নাটক দেখি', 'অ্যাম্বুলেন্স ডাকো'], AT_MENU).action.kind, 'emergency');
  assert.equal(pickHeard(['ব্রণ হয়েছে', 'বমি হয়েছে'], AT_MENU).action.kind, 'not-in-veda', 'a later guess does not pick a condition');
  assert.equal(pickHeard(['জ্বর', 'ঘর'], AT_MENU).text, 'জ্বর', 'the first guess, when it means something');
});

test('an age that may be a child\'s or an adult\'s is asked about, not taken', () => {
  const asked = { path: '/symptom-checker', search: '?id=fever' };
  // The recogniser wrote exactly this for "সাত বছর" (7) and for "ষাট বছর" (60).
  assert.deepEqual(pickHeard(['সাত বছর', '7 বছর', '60 বছর'], asked).action, { kind: 'age-unclear', child: 'child_s' });
  assert.deepEqual(pickHeard(['60 বছর', 'সাত বছর'], asked).action, { kind: 'age-unclear', child: 'child_s' });
  assert.deepEqual(pickHeard(['fifteen years', 'fifty years'], asked).action, { kind: 'age-unclear', child: 'teen' });
  assert.equal(short(pickHeard(['5 বছর', 'পাঁচ বছর', '10 বছর'], asked).action), 'age:child_s', 'two children\'s ages: the first guess stands, and the app says it back');
  assert.equal(short(pickHeard(['দুই বছর', '2 বছর'], asked).action), 'age:infant');
  const which = { ...asked, asked: 'age' };
  assert.equal(short(understand('বড় মানুষ', which)), 'age:adult');
  assert.equal(understand('শিশু', which).kind, 'age-child');
  assert.equal(understand('বাচ্চা', which).kind, 'age-child');
  assert.equal(short(understand('৭ বছর', which)), 'age:child_s', 'said again with its number');
});

test('a typed command leads where it led before, and to more', () => {
  assert.equal(destinationFor('haspatal'), '/nearby');
  assert.equal(destinationFor('প্রস্রাবে জ্বালাপোড়া'), `/symptom-checker?q=${encodeURIComponent('প্রস্রাবে ইনফেকশন (ইউটিআই)')}`, 'not the burns guide');
  assert.equal(destinationFor('shap kamor diyeche'), '/first-aid/snake_bite');
  assert.equal(destinationFor('শিশু ডাক্তার'), '/teleconsultation?type=child');
});

test('everything the voice bar offers is understood, in both languages', () => {
  for (const [place, path] of Object.entries(SUGGESTION_PLACES)) {
    for (const language of ['bn', 'en']) {
      for (const words of suggestionsFor({ pathname: path, search: '' }, language)) {
        assert.notEqual(understand(words, { path, search: '' }).kind, 'nothing', `${place} (${language}): "${words}"`);
      }
    }
  }
  for (const language of ['bn', 'en']) {
    for (const words of suggestionsFor({ pathname: '/symptom-checker', search: '' }, language)) assert.equal(understand(words, AT_MENU).kind, 'condition', words);
    for (const words of suggestionsFor({ pathname: '/symptom-checker', search: '?id=fever' }, language)) assert.equal(understand(words, { path: '/symptom-checker', search: '?id=fever' }).kind, 'age', words);
  }
});

test('every line the app says exists in both languages, and the questions are short', () => {
  for (const key of REPLY_KEYS) for (const language of ['bn', 'en']) assert.ok(reply(key, language).length > 3, `${key} (${language})`);
  assert.equal(reply('age', 'bn', { name: 'জ্বর' }), 'জ্বর। রোগীর বয়স কত?');
  // The microphone is off while the app talks: about ten letters a second, so these stay under five seconds.
  for (const key of ['menu', 'symptoms', 'firstAid', 'doctors', 'body', 'nothing', 'noAge']) assert.ok(reply(key, 'bn').length <= 50, `${key}: ${reply(key, 'bn').length} letters`);
});

/* ---------- anything on a screen, together with what Veda knows ---------- */
const named = (name, kind = 'button', row = false) => ({ names: bothNames(name), kind, row });
const on = (path, controls = [], fields = [], sheet = false) => ({ path, search: '', screen: { controls, fields, lines: controls.filter((c) => c.row), sheet } });
const TABS = ['Home', 'First aid', 'Nearby', 'Doctors', 'Profile'].map((name) => named(name, 'link'));

test('what is on the screen is tapped by its name, before the name of another screen', () => {
  const reminders = on('/reminders', [named('Add reminder'), ...TABS]);
  assert.equal(understand('রিমাইন্ডার যোগ করুন', reminders).kind, 'tap', 'the button in front of the person, not the screen they are already on');
  assert.equal(understand('অ্যাড রিমাইন্ডার', reminders).index, 0);
  assert.equal(short(understand('হাসপাতাল', reminders)), '→/nearby', 'nothing here is called that: the screen is opened');
  assert.equal(short(understand('মাই হেলথ', reminders)), '→/my-health', 'an English screen name read aloud in Bangla');
  assert.equal(understand('প্রোফাইল', reminders).kind, 'tap');
});

test('what Veda knows still comes first: a complaint, an injury, a call for help', () => {
  const home = on('/', [named('Fever', 'link', true), named('Save'), named('Nearby hospitals', 'link'), ...TABS]);
  assert.equal(short(understand('আমার জ্বর হয়েছে', home)), 'fever');
  assert.equal(short(understand('সাপে কামড় দিয়েছে', home)), 'guide:snake_bite');
  assert.equal(short(understand('অ্যাম্বুলেন্স ডাকো', home)), 'call');
  assert.equal(short(understand('বুক জ্বালা করছে', home)), 'gastritis', '"বুক" is the chest here, not "book"');
  const ageStep = { ...on('/symptom-checker', [named('3–8 years', 'check', true), named('Continue')]), search: '?id=fever' };
  assert.equal(short(understand('৫ বছর', ageStep)), 'age:child_s', 'the age opens the guidance at once, without a tap on its line and another on Continue');
});

test('a box is written in: named with its value, named alone, or by "write …"', () => {
  const form = on('/reminders/new', [named('Save'), ...TABS], [{ names: bothNames('Reminder'), type: 'text' }, { names: bothNames('Time'), type: 'time' }, { names: bothNames('Note'), type: 'textarea' }]);
  assert.deepEqual(understand('রিমাইন্ডার নাপা', form), { kind: 'fill', index: 0, value: 'নাপা' });
  assert.deepEqual(understand('সময় সকাল ৮টা', form), { kind: 'fill', index: 1, value: 'সকাল ৮টা' });
  assert.deepEqual(understand('নোট জ্বর হয়েছিল তিন দিন', form), { kind: 'fill', index: 2, value: 'জ্বর হয়েছিল তিন দিন' }, 'a note about a fever is a note');
  assert.deepEqual(understand('নোট', form), { kind: 'focus', index: 2 });
  assert.deepEqual(understand('লেখো সাথে বমিও হচ্ছে', form), { kind: 'write', value: 'সাথে বমিও হচ্ছে' });
  assert.deepEqual(understand('জ্বর আর কাশি তিন দিন ধরে', { ...form, asked: 'write' }), { kind: 'write', value: 'জ্বর আর কাশি তিন দিন ধরে' }, 'the answer to "what goes into this box?"');
  assert.equal(understand('না', { ...form, asked: 'write' }).kind, 'write-no');
  assert.equal(understand('সেভ করো', form).kind, 'tap');
  const journal = on('/my-health/journal/new', [named('Save note')], [{ names: bothNames('Note'), type: 'textarea' }]);
  assert.equal(understand('নোট', journal).kind, 'focus', 'the whole name of a box, not part of the name of a button');
  assert.equal(understand('নোট সংরক্ষণ', journal).kind, 'tap');
});

test('a switch, a line of a list, and what a hand does to any screen', () => {
  const settings = on('/settings/voice-alerts', [named('Quiet hours', 'switch'), named('Clear history'), named('Fever', 'link', true), named('Cough', 'link', true)]);
  assert.deepEqual(understand('নীরব সময় বন্ধ করো', settings), { kind: 'switch', index: 0, on: false }, 'not "turn the voice off"');
  assert.equal(understand('বন্ধ করো', settings).kind, 'stop');
  assert.deepEqual(understand('দ্বিতীয়টা খোলো', settings), { kind: 'tap', index: 3, exact: true });
  assert.equal(understand('পাঁচ নম্বর', settings).kind, 'no-line');
  const anywhere = on('/family');
  assert.equal(understand('ফিরে যাও', anywhere).kind, 'back');
  assert.equal(understand('go back', anywhere).kind, 'back');
  assert.deepEqual(understand('নিচে যাও', anywhere), { kind: 'scroll', to: 'down' });
  assert.deepEqual(understand('একদম উপরে', anywhere), { kind: 'scroll', to: 'top' });
  assert.deepEqual(understand('পড়ে শোনাও', anywhere), { kind: 'read', more: false });
  assert.deepEqual(understand('আরও পড়ো', anywhere), { kind: 'read', more: true });
  assert.notEqual(understand('পেটের নিচে ব্যথা করছে খুব বেশি', anywhere).kind, 'scroll', 'a sentence is not a wish to scroll');
  assert.notEqual(understand('কোমরের নিচের দিকে ব্যথা', anywhere).kind, 'scroll');
  assert.equal(understand('go back', { path: '/first-aid/burns', search: '', screen: anywhere.screen }).kind, 'back', '"back" leaves a guide');
  assert.equal(short(understand('আগের ধাপ', { path: '/first-aid/burns', search: '' })), 'step:prev');
});

test('an open sheet comes first, and "বন্ধ করো" closes it', () => {
  const sheet = on('/teleconsultation', [named('Close'), named('All', 'button', true), named('Cardiology', 'button', true)], [], true);
  assert.equal(understand('হৃদরোগ', sheet).kind, 'tap', 'the line of the sheet, not a new search behind it');
  assert.equal(understand('বন্ধ করো', sheet).kind, 'close');
  assert.equal(understand('ভয়েস বন্ধ করো', sheet).kind, 'stop');
  assert.equal(understand('থামো', sheet).kind, 'stop');
  assert.equal(short(understand('অ্যাম্বুলেন্স ডাকো', sheet)), 'call');
});

test('a tap that is asked about waits for a clear yes', () => {
  const asked = { ...on('/settings', [named('Clear history')]), asked: 'tap' };
  assert.equal(understand('হ্যাঁ', asked).kind, 'tap-yes');
  for (const said of ['না', 'জি না', 'না থাক']) assert.equal(understand(said, asked).kind, 'tap-no', said);
  assert.equal(pickHeard(['ক্লিয়ার হিস্টরি দেখি তো', 'ক্লিয়ার হিস্ট্রি'], on('/settings', [named('Clear history')])).action.kind, 'tap', 'a later guess that is a whole name');
});
