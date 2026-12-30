/* What can hurt somebody when it is misunderstood: an age (doses depend on it), a fever taken for a burn, and what
   cannot wait. The sentences are from the test of 29 December 2026, written by people who did not know the app, and
   others like them; beside each kind stand the everyday sentences that must not be taken for it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ageIn, guideNamed } from './commands.js';
import { isBeyondVeda, needsHelpNow } from './complaints.js';
import { NOTHING_ON_SCREEN } from './screen.js';
import { understand } from './understand.js';

const HOME = { path: '/', search: '', screen: NOTHING_ON_SCREEN };

test('how long something has lasted is never the age of the person', () => {
  const inASentence = {
    'আমার পাঁচ বছর ধরে গ্যাস্ট্রিক': '', 'গত ৫ বছর গ্যাস্ট্রিক': '', 'পাঁচ বছর হইছে গ্যাস্ট্রিক': '', 'পাঁচ বছরের গ্যাস্ট্রিক আমার': '', 'gastric for 5 years': '', 'amar 5 bochor dhore gastric': '',
    'for the last 2 years I have back pain': '', '১০ বছর বয়স থেকে হাঁপানি': '', 'দুই মাস ধরে কাশি': '', 'তিন মাসের কাশি': '', 'দুই বছর আগে টিবি হইছিল এখন কাশি': '',
    // The child is still a child, of an age that has to be asked: not a baby of three days.
    'তিন দিন ধরে বাচ্চার জ্বর': 'which-child', 'বাচ্চার তিন দিনের জ্বর': 'which-child', 'দুই তিন দিন ধরে মেয়ের বমি': 'which-child', 'আমার মেয়ের সাত দিন হলো জ্বর': 'which-child', 'my son has fever for 3 days': 'which-child', 'fever since 4 days my daughter': 'which-child',
  };
  for (const [said, age] of Object.entries(inASentence)) assert.equal(ageIn(said, { bare: false }), age, said);
});

test('an age is still an age, also beside how long it has lasted', () => {
  const inASentence = {
    'আমার ৫ বছরের ছেলের জ্বর': 'child_s', 'আমার ছেলের বয়স ৫ বছর, ৩ দিন ধরে জ্বর': 'child_s', 'ছেলের বয়স পাঁচ বছর হইছে জ্বর': 'child_s', 'amar cheler boyosh 5 bochor jor': 'child_s', '10 years boy fever': 'child',
    'medicine for 5 year old': 'child_s', 'fever syrup for my 8 years old son': 'child_s', '১০ বছরের মেয়ের পেটে ব্যথা': 'child', 'তিন মাসের বাচ্চার কাশি': 'newborn', '১৫ দিনের বাচ্চার জ্বর': 'newborn', 'my baby is 3 days old fever': 'newborn',
  };
  for (const [said, age] of Object.entries(inASentence)) assert.equal(ageIn(said, { bare: false }), age, said);
  // Answers to "how old is the patient?".
  const answers = { '৭০ পার': 'adult', 'আমার তো সত্তর পার হইছে আমারটা কোনটা': 'adult', 'বয়স নয়ের মতো হবে': 'child', 'দশের মতো': 'child', '৫ বছর হইছে': 'child_s', '১৫ দিন': 'newborn', 'পাঁচ বছর ধরে': '', 'বিশের কম': '' };
  for (const [said, age] of Object.entries(answers)) assert.equal(ageIn(said), age, said);
  assert.deepEqual(understand('বয়স চাইর বছর', { path: '/symptom-checker', search: '?id=fever' }), { kind: 'age', age: 'child_s' });
});

test('a body burning with fever is a fever; a burn is still a burn', () => {
  const fevers = ['জ্বরে গা পুড়ে যাচ্ছে', 'গা পুড়ে যাচ্ছে', 'আপা আমার ছোট পোলাডার কাল রাইত থেইকা জ্বর গা পুইড়া যাইতেছে সিরাপ খাওয়াইলে একটু কমে আবার আসে এখন কি করমু', 'jore ga pure jacche', 'my son is burning up with fever', 'he is burning with fever'];
  for (const said of fevers) {
    const action = understand(said, HOME);
    assert.equal(action.kind === 'condition' && action.condition.family, 'fever', said);
  }
  for (const said of ['হাত পুড়ে গেছে', 'হাত পুইড়া গেছে', 'গরম পানিতে শরীর পুড়ে গেছে', 'গা পুড়ে গেছে আগুনে', 'আগুনে গা পুড়ে যাচ্ছে', 'মাথা পুড়ে গেছে গরম তেলে', 'হাত পুড়ে গেছে জ্বরও আছে', 'hat pure geche', 'I burned my hand']) {
    assert.deepEqual(understand(said, HOME), { kind: 'guide', id: 'burns' }, said);
  }
});

test('what cannot wait opens the call for help, in anybody\'s words', () => {
  const now = [
    'আম্মার শ্বাসকষ্ট হইতেছে অনেকক্ষণ ধইরা কথা কইতে পারে না ঠোঁট নীল হইয়া গেছে কি করমু', 'বাচ্চাটা শ্বাস নেয় না', 'bacchar thot nil hoye gese', 'inhaler is not working',
    'ভাই বুকের মধ্যে কেমন চাপ দিয়া ধরছে আর ঘাম ছুটতেছে হাতও ঝিনঝিন করে কি হইল বুঝতেছি না', 'বুকে ব্যথা আর শ্বাসকষ্ট', 'buke betha ar onek gham hocche', 'chest pain and sweating',
    'আব্বার মুখ একদিকে বেঁকে গেছে হাত নাড়াতে পারে না', 'আব্বা হঠাৎ কথা বলতে পারছে না', 'my father in law fell down in the bathroom he is not talking what should I do please tell me fast', 'উনি ডাকলে সাড়া দিচ্ছে না',
    'bike accident hoise ekjoner matha fete gese', 'ছাদ থেকে পইড়া গেছে', 'বাচ্চায় কেরোসিন খাইয়া ফালাইছে', 'বিষ খেয়ে ফেলেছে', 'বাচ্চা ওষুধ খেয়ে ফেলেছে', 'আমার ফ্রেন্ড অনেকগুলা স্লিপিং পিল খেয়ে ফেলছে প্লিজ হেল্প', 'গর্ভবতী মায়ের রক্ত যাচ্ছে', 'আমি আর বাঁচতে চাই না',
  ];
  for (const path of ['/', '/voice', '/nearby', '/settings', '/symptom-checker']) for (const said of now) assert.equal(understand(said, { path, search: '', screen: NOTHING_ON_SCREEN }).kind, 'emergency', `${said} (${path})`);
  // Pulled out of a pond: the guide says what to do this minute, and to call.
  for (const said of ['বাচ্চা পুকুরে পইড়া গেছিল এহনি তুলছি শ্বাস নেয় না', 'baccha pukure pore gese', 'my son fell into the pond']) assert.deepEqual(understand(said, HOME), { kind: 'guide', id: 'drowning' }, said);
});

test('everyday sentences that only sound like it open no call', () => {
  for (const said of ['বুকে ব্যথা', 'আজকের সব ওষুধ খেয়েছি', 'অনেকগুলা ওষুধ খাইছি কমে না', 'I took many medicines but no improvement', 'বাচ্চা সিরাপ খেয়ে বমি করে দিছে', 'মাথা ব্যথায় ফেটে যাচ্ছে', 'দুই বছর আগে অ্যাক্সিডেন্ট হইছিল এখনো মাথা ব্যথা করে', 'শ্বাস নিতে কষ্ট হচ্ছে', 'গ্যাস্ট্রিকে এসিডিটি হয় ওষুধ খাইছি',
    'পেটে বিষ করে ভাত খাইছি', 'amar phone er battery kheye fele', 'বাচ্চা কিছু খায় না কথা শোনে না', 'পড়ে গেছি হাঁটুতে ব্যথা', 'মাইয়াডার কানে ব্যথা সারা রাইত কানছে আমারেও ঘুমাইতে দেয় নাই', 'শ্বাস নেয় ঠিকমতো, কিন্তু খায় না', 'ঘুমের ওষুধ খাইছি']) assert.equal(needsHelpNow(said), false, said);
  assert.equal(guideNamed('আমার ফোন পানিতে পড়ে গেছে'), null);
});

test('blood that comes from no wound does not open the guide that says to press on the wound', () => {
  for (const said of ['নাক দিয়ে রক্ত পড়ছে', 'হঠাৎ নাক দিয়ে ব্লিডিং হচ্ছে থামতেছে না কি করব', 'nak diye rokto porche', 'my nose is bleeding', 'রক্ত বমি করছে']) {
    const action = understand(said, HOME);
    assert.deepEqual([action.kind, action.urgent], ['not-in-veda', true], said);
    assert.ok(isBeyondVeda(said), said);
  }
  assert.deepEqual(understand('হাত কেটে রক্ত পড়ছে', HOME), { kind: 'guide', id: 'bleeding' });
});

/* An iPhone with iOS older than 16.4 stops at the first "(?<=" or "(?<!" it reads, and then the whole app stays blank. */
test('no file of the app uses an expression that older iPhones cannot read', () => {
  const src = new URL('../../', import.meta.url);
  const files = fs.readdirSync(src, { recursive: true }).map((f) => String(f).split('\\').join('/')).filter((f) => /\.jsx?$/.test(f) && !/\.test\.js$/.test(f) && !f.startsWith('data/hospitals/'));
  assert.ok(files.length > 80);
  for (const file of files) assert.doesNotMatch(fs.readFileSync(new URL(file, src), 'utf8'), /\(\?<[=!]/, file);
});
