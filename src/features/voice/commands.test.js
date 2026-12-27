import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenFor } from '../../ui/screens.js';
import { AGE_GROUPS } from '../conditions/conditionSearch.js';
import { clinicCondition } from '../content/clinicShape.js';
import { ageIn, conditionIn, conditionNamed, conditionSaid, guideNamed, isEmergency, isTemperature, screenForCommand } from './commands.js';
import { destinationFor } from './understand.js';

test('commands open the right screen in both languages', () => {
  const cases = {
    home: '/', 'Go home': '/', 'হোম': '/',
    'first aid': '/first-aid', 'ফার্স্ট এইড': '/first-aid',
    'find a hospital': '/nearby', 'হাসপাতাল': '/nearby',
    doctors: '/teleconsultation', 'ডাক্তার': '/teleconsultation',
    today: '/my-health/today', 'আজ': '/my-health/today',
    'my appointments': '/appointments', 'book an appointment': '/teleconsultation', 'follow-ups': '/follow-ups', 'ফলো-আপ': '/follow-ups',
    family: '/family', 'health documents': '/documents', 'health report': '/report',
    profile: '/profile', 'body map': '/body-map', 'check symptoms': '/symptom-checker',
  };
  for (const [said, path] of Object.entries(cases)) assert.equal(screenForCommand(said), path, said);
});

test('every command leads to a screen that exists', () => {
  for (const said of ['reminder', 'journal', 'history', 'language', 'voice alert', 'settings', 'chamber', 'my health']) {
    const path = screenForCommand(said);
    assert.ok(path, said);
    assert.notEqual(screenFor(path).id, 'home', `${said} → ${path}`);
  }
});

test('a condition is searched, and an emergency opens its guide', () => {
  assert.equal(destinationFor('Fever'), '/symptom-checker?q=Fever');
  assert.equal(destinationFor('জ্বর'), `/symptom-checker?q=${encodeURIComponent('জ্বর')}`);
  assert.equal(destinationFor('snake bite'), '/first-aid/snake_bite');
});

test('a word that fits several conditions shows them all', () => {
  assert.equal(conditionNamed('pain'), null);
  assert.equal(destinationFor('pain'), '/symptom-checker?q=pain');
  assert.equal(conditionNamed('fever').name, 'Fever');
});

test('a sentence opens the condition it names first', () => {
  assert.equal(conditionIn('I have fever and cough').name, 'Fever');
  assert.equal(conditionIn('cough, and then a fever').name, 'Cough');
  assert.equal(conditionIn('আমার জ্বর ও কাশি').name, 'Fever');
  assert.equal(conditionIn('কাশি আর জ্বরের সমস্যা').name, 'Cough');
  assert.equal(conditionIn('a routine question'), null, '"uti" inside another word is not a match');
  assert.equal(conditionIn('chest pain'), null);
});

test('an age is understood by years, months or name, and never guessed', () => {
  for (const group of AGE_GROUPS) for (const label of [group.en, group.bn]) assert.equal(ageIn(label), group.id, label);
  const cases = {
    '5 years old': 'child_s', '৫ বছর': 'child_s', '9': 'child', '13 years': 'child', '16 years': 'teen', '40': 'adult', '৬৫ বছর': 'adult',
    '8 months': 'infant', '২ বছর': 'infant', '18 months': 'infant', '3 months old': 'newborn', '৬ মাস': 'newborn', 'নবজাতক': 'newborn',
    adult: 'adult', 'প্রাপ্তবয়স্ক': 'adult', teenager: 'teen', child: 'which-child', 'শিশু': 'which-child',
    'call 999': '', 'fever for 3 days': '', '৩ দিন ধরে জ্বর': '', 'set reminder': '',
  };
  for (const [said, age] of Object.entries(cases)) assert.equal(ageIn(said), age, said);
});

test('"family medicine" is a specialty, not the family screen', () => {
  assert.equal(screenForCommand('family medicine'), null);
  assert.equal(screenForCommand('my family'), '/family');
});

test('nonsense is not guessed at', () => {
  assert.equal(destinationFor('qwertyuiop'), null);
  assert.equal(destinationFor('   '), null);
  assert.equal(destinationFor(null), null);
});

test('a call for help is told apart from everything else', () => {
  for (const said of ['ambulance', 'call an ambulance', '999', 'Call 999', 'emergency', 'জরুরি', '৯৯৯', 'অ্যাম্বুলেন্স ডাকুন']) assert.equal(isEmergency(said), true, said);
  for (const said of ['fever', 'first aid', 'hospital', '', null]) assert.equal(isEmergency(said), false, String(said));
});

test('an injury opens its first-aid guide, not a condition that sounds alike', () => {
  const cases = { burn: 'burns', 'I burnt my hand': 'burns', 'পুড়ে গেছে': 'burns', snake: 'snake_bite', 'সাপে কামড়েছে': 'snake_bite', bleeding: 'bleeding', 'he fainted': 'fainting', fracture: 'fracture', 'electric shock': 'electric_shock' };
  for (const [said, id] of Object.entries(cases)) assert.equal(guideNamed(said)?.id, id, said);
  assert.equal(destinationFor('burn'), '/first-aid/burns');
  assert.equal(guideNamed('heartburn'), null);
  assert.equal(destinationFor('heartburn'), '/symptom-checker?q=Gastritis%20%2F%20Acidity');
  assert.equal(guideNamed('stroke'), null, 'a stroke is not heat stroke');
});

test('a whole sentence, or Bangla in English letters, still finds the condition', () => {
  assert.equal(destinationFor('I have a fever'), '/symptom-checker?q=Fever');
  assert.equal(destinationFor('আমার জ্বর হয়েছে'), `/symptom-checker?q=${encodeURIComponent('জ্বর')}`);
  assert.equal(destinationFor('amar jor hoyeche'), '/symptom-checker?q=Fever');
  assert.equal(destinationFor('pet betha'), '/symptom-checker?q=Abdominal%20Pain');
  assert.equal(destinationFor('my dad is fine'), null);
});

test('a condition the clinic added is named in a typed command like one of Veda\'s own', () => {
  const added = [clinicCondition({ id: 'chikungunya', name: 'Chikungunya', name_bn: 'চিকুনগুনিয়া', match_symptoms: ['joint pain with fever'] })];
  assert.equal(destinationFor('chikungunya'), null, 'Veda itself has no such condition');
  assert.equal(destinationFor('chikungunya', { added }), '/symptom-checker?q=Chikungunya');
  assert.equal(destinationFor('চিকুনগুনিয়া', { added }), `/symptom-checker?q=${encodeURIComponent('চিকুনগুনিয়া')}`);
  assert.equal(destinationFor('Fever', { added }), '/symptom-checker?q=Fever');
  assert.equal(destinationFor('first aid', { added }), '/first-aid');
  assert.equal(destinationFor('zzzz', { added }), null);
});

/* ---------- Bangla as it is spoken, as the recogniser writes it, and as it is typed in English letters ---------- */

test('screens are named in Bangla, in English words written in Bangla letters, and in Banglish', () => {
  const cases = {
    'ক্লিনিক': '/nearby', 'হসপিটাল কোথায়': '/nearby', 'ঢাকা মেডিকেল': '/nearby', haspatal: '/nearby',
    'ডক্টর দেখাবো': '/teleconsultation', daktar: '/teleconsultation', 'বুক করো': '/teleconsultation', 'book koro': '/teleconsultation',
    'রিপোর্ট দেখাও': '/report', 'সেটিং': '/settings', 'ডকুমেন্ট': '/documents', poribar: '/family', itihash: '/history', bhasha: '/profile/language',
    'ajker kaj': '/my-health/today', 'prathomik chikitsha': '/first-aid', lokkhon: '/symptom-checker', 'amar shastho': '/my-health', oshudh: '/reminders',
    'ব-দ্বীপ': '/body-map', 'হোমে যাও': '/',
  };
  for (const [said, path] of Object.entries(cases)) assert.equal(screenForCommand(said), path, said);
});

test('a word inside a sentence is not a screen', () => {
  assert.equal(screenForCommand('আজ সকাল থেকে জ্বর'), null, '"আজ" alone is the Today screen');
  assert.equal(screenForCommand('হোমিওপ্যাথি'), null, 'not "হোম"');
  assert.equal(screenForCommand('শরীর খারাপ লাগছে'), null, 'not the body map');
  assert.equal(screenForCommand('আমার পেটে ব্যথা করছে'), null);
});

test('a call for help is heard in every form, and heat stroke is not a stroke', () => {
  for (const said of ['অ্যাম্বুলেন্স ডাকো', 'ইমারজেন্সি', 'জরুরী', '999 এ কল করো', 'বাঁচাও', 'স্ট্রোক করেছে', 'হার্ট অ্যাটাক', 'আগুন লেগেছে', 'joruri', 'bachao', 'ambulance Daku']) assert.equal(isEmergency(said), true, said);
  for (const said of ['হিট স্ট্রোক', 'heat stroke', 'heatstroke', 'কল করো', 'জ্বর']) assert.equal(isEmergency(said), false, said);
  assert.equal(isEmergency('কল করো', { firstAid: true }), true, 'on a first-aid screen "call" is the emergency number');
});

test('an injury said the way people say it opens its guide', () => {
  const cases = {
    'সাপে কামড় দিয়েছে': 'snake_bite', 'হাত পুড়ে গেছে': 'burns', 'রক্ত পরছে': 'bleeding', 'কেটে গেছে রক্ত পড়ছে': 'bleeding', 'অজ্ঞান হয়ে গেছে': 'fainting',
    'গলায় খাবার আটকে গেছে': 'choking', 'খিচুনি হচ্ছে': 'seizure', 'কারেন্টে শক খেয়েছে': 'electric_shock', 'পানিতে ডুবে গেছে': 'drowning', 'হাড় ভেঙে গেছে': 'fracture',
    'হিট স্ট্রোক': 'heatstroke', 'shap kamor diyeche': 'snake_bite', 'shape kamrese': 'snake_bite', 'hat pure geche': 'burns', 'rokto porche': 'bleeding',
    'kete geche': 'bleeding', 'oggan hoye geche': 'fainting', 'golay atke geche': 'choking', khichuni: 'seizure', 'current legeche': 'electric_shock',
    'panite dube geche': 'drowning', 'har bhenge geche': 'fracture',
  };
  for (const [said, id] of Object.entries(cases)) assert.equal(guideNamed(said)?.id, id, said);
});

test('everyday words that only sound like an injury open nothing', () => {
  for (const said of ['প্রস্রাবে জ্বালাপোড়া', 'প্রস্রাবে জ্বালা পোড়া', 'রক্ত পরীক্ষা', 'সাপ্তাহিক রিপোর্ট', 'কারেন্টের বিল', 'heartburn']) assert.equal(guideNamed(said), null, said);
  assert.equal(guideNamed('রক্ত'), null, 'one everyday word is not enough…');
  assert.equal(guideNamed('রক্ত', { loose: true })?.id, 'bleeding', '…except on the first-aid screen, which asked what happened');
});

test('a condition is found in spoken Bangla, and a stray word names none', () => {
  const cases = {
    'আমার ফিভার হয়েছে': 'Fever', 'আজ সকাল থেকে জ্বর': 'Fever', 'আমার মাথা ব্যথা করছে': 'Headache', 'আমার পেটে ব্যথা করছে': 'Abdominal Pain',
    'বুক জ্বালা করছে': 'Gastritis / Acidity', 'ঘুম আসে না': 'Insomnia', 'মাথা ঘুরছে': 'Vertigo', 'টেনশন হচ্ছে': 'Anxiety & Depression',
    'প্রস্রাবে জ্বালাপোড়া': 'Urinary Tract Infection (UTI)', 'আমার দাদার জ্বর': 'Fever', "I can't sleep at night": 'Insomnia', 'matha ghurche': 'Vertigo',
  };
  for (const [said, name] of Object.entries(cases)) assert.equal(conditionSaid(said)?.condition.name, name, said);
  for (const said of ['না', 'পানি', 'হ্যালো', 'ঠিক আছে', 'পেট', 'pain']) assert.equal(conditionSaid(said), null, said);
  assert.equal(conditionSaid('মুখে ঘা').condition.name, 'Aphthous Ulcer');
  assert.equal(conditionSaid('মুখে ঘাঁ').condition.name, 'Oral Candidiasis (Mouth)', 'the chandrabindu tells these two apart');
});

test('an age said in words is understood, and one number is never taken for another', () => {
  const cases = {
    'দুই বছর': 'infant', 'তিন বছর': 'child_s', 'সাত বছর': 'child_s', 'আট বছর': 'child_s', 'একবছর': 'infant', 'পাঁচ বছর': 'child_s', 'নয় বছর': 'child', 'নয়': 'child',
    'তিন মাস': 'newborn', 'দশ মাস': 'infant', 'দেড় বছর': 'infant', 'আড়াই বছর': 'infant', 'সাড়ে তিন বছর': 'child_s', 'সাত বছরের বাচ্চা': 'child_s',
    'বয়স সাত': 'child_s', 'বড় মানুষ': 'adult', 'সাতাশ বছর': 'adult', 'ষাট বছর': 'adult', 'পনেরো বছর': 'teen', '১০ দিনের বাচ্চা': 'newborn',
    'five years': 'child_s', 'two years old': 'infant', 'ten months': 'infant', 'my son is seven': 'child_s', 'one and a half years': 'infant',
    'a year and a half': 'infant', 'twenty five years': 'adult', 'a baby': 'which-baby', 'বাচ্চা': 'which-child',
  };
  for (const [said, age] of Object.entries(cases)) assert.equal(ageIn(said), age, said);
  assert.equal(ageIn('3 8 years'), '', 'two numbers are not one age');
  assert.equal(ageIn('জ্বর নয়'), '', '"নয়" is also "is not"');
});

test('a temperature is not an age', () => {
  for (const said of ['জ্বর 103', '103', 'তাপমাত্রা 102', 'temperature 102', '102.5', 'জ্বর 102.5', 'জ্বর 38']) {
    assert.equal(ageIn(said), '', said);
    assert.equal(isTemperature(said), true, said);
  }
  assert.equal(ageIn('বাচ্চার জ্বর 103'), 'which-child', 'the child is asked about, the reading is not their age');
  assert.equal(ageIn('জ্বর, বয়স 5'), 'child_s');
  assert.equal(isTemperature('5 বছর'), false);
  assert.equal(ageIn('কাশি 3', { bare: false }), '', 'in a sentence that was not an answer, a bare number is not an age');
});
