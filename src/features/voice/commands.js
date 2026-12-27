/* What a typed or spoken command names: a screen, a call for help, a first-aid guide, a condition, an age.
   Plain data so it can be tested; understand.js puts these together.
   Bangla first, because Veda is for Bangladesh. Each list has Bangla as it is spoken, the English words people mix
   into Bangla as the recogniser writes them ("ডক্টর", "ক্লিনিক"), Bangla typed in English letters ("daktar"), and English. */
import { firstAidGuides } from '../../data/firstAidGuides.js';
import { AGE_GROUPS, aliasesOf, findExactCondition, nameMatches, norm, searchable, searchConditions } from '../conditions/conditionSearch.js';
import { fold, hears, numbersToDigits, terms } from './words.js';

/* ---------- screens ---------- */
/* Checked in order, so more specific phrases come first. `weak`: a word that names a screen only when nothing else
   was meant ("ওষুধ" opens the reminders, but "জ্বরের ওষুধ" is about the fever). */
const ROUTES = [
  ['/follow-ups', ['follow up', 'follow ups', 'followup', 'ফলো আপ', 'ফলোআপ']],
  ['/reminders', ['reminder', 'reminders', 'রিমাইন্ডার', 'রিমাইন্ড']],
  // "আজ" alone is the Today screen; inside a sentence it is only a word ("আজ সকাল থেকে জ্বর").
  ['/my-health/today', ['^today', '^আজ', '^আজকে', 'care task', 'care tasks', 'আজকের কাজ', 'আজকের তালিকা', 'ajker kaj', 'ajker kaaj', 'aajker kaj']],
  ['/family', ['family', 'পরিবার', 'ফ্যামিলি', 'poribar', 'paribar']],
  ['/report', ['health report', 'report', 'স্বাস্থ্য রিপোর্ট', 'রিপোর্ট']],
  ['/documents', ['document', 'documents', 'নথি', 'ডকুমেন্ট', 'কাগজপত্র']],
  ['/my-health/journal', ['journal', 'diary', 'ডায়েরি', 'ডাইরি', 'জার্নাল']],
  ['/first-aid', ['first aid', 'firstaid', 'প্রাথমিক চিকিৎসা', 'ফার্স্ট এইড', 'ফাস্ট এইড', 'prathomik chikitsha', 'prathomik chikitsa', 'prathomik chikissha']],
  ['/nearby', ['nearby', 'hospital', 'hospitals', 'clinic', 'হাসপাতাল', 'হসপিটাল', 'ক্লিনিক', 'মেডিকেল', 'কাছাকাছি', 'haspatal', 'hashpatal', 'hospatal', 'kachakachi']],
  ['/teleconsultation', ['book', 'booking', 'বুক কর', 'বুকিং', 'book koro', 'buk koro']],
  ['/appointments', ['appointment', 'appointments', 'অ্যাপয়েন্টমেন্ট', 'এপয়েন্টমেন্ট', 'অ্যাপয়েনমেন্ট']],
  ['/teleconsultation', ['doctor', 'doctors', 'ডাক্তার', 'ডাক্তর', 'ডক্টর', 'ডাক্টার', 'চিকিৎসক', 'টেলিকনসালটেশন', 'teleconsultation', 'daktar', 'dakter', 'daktor']],
  // "শরীর" alone is not the body map: "শরীর খারাপ লাগছে" is a complaint. "ব-দ্বীপ" is how the recogniser has written "বডি ম্যাপ".
  ['/body-map', ['body map', 'bodymap', 'body area', 'বডি ম্যাপ', 'বডিম্যাপ', 'শরীরের ম্যাপ', 'শরীরের অংশ', 'ব দ্বীপ', 'বদ্বীপ']],
  ['/history', ['history', 'ইতিহাস', 'হিস্ট্রি', 'itihash', 'itihas']],
  ['/profile/language', ['language', 'ভাষা', 'ল্যাঙ্গুয়েজ', 'bhasha', 'vasha']],
  ['/settings/voice-alerts', ['voice alert', 'voice alerts', 'ভয়েস অ্যালার্ট']],
  ['/settings', ['setting', 'settings', 'সেটিংস', 'সেটিং']],
  ['/chamber', ['chamber', 'চেম্বার']],
  ['/my-health', ['my health', 'dashboard', 'আমার স্বাস্থ্য', 'ড্যাশবোর্ড', 'ড্যাসবোর্ড', 'amar shastho', 'amar sastho', 'amar shasthyo']],
  ['/profile', ['profile', 'প্রোফাইল', 'প্রফাইল']],
  ['/login', ['login', 'log in', 'sign in', 'sign up', 'register', 'লগইন', 'লগ ইন', 'সাইন ইন', 'সাইন আপ', 'রেজিস্টার']],
  // "হোম" as a whole word: "হোমিওপ্যাথি" is not the home screen.
  ['/', ['home', 'main page', 'হোম$', 'হোমে$', 'হোমপেজ', 'মূল পৃষ্ঠা', 'মূল পাতা']],
  ['/symptom-checker', ['symptom', 'symptoms', 'লক্ষণ', 'উপসর্গ', 'সিম্পটম', 'lokkhon', 'lokkhon check']],
  ['/reminders', ['ওষুধ', 'ঔষধ', 'অষুধ', 'oshudh', 'osudh'], { weak: true }],
].map(([path, words, { weak = false } = {}]) => ({ path, at: terms(words), weak }));

/** "Family medicine" is a specialty, not the family screen. */
const asCommand = (text) => fold(text).replace(/\bfamily medicine\b/g, ' ').replace(/\s+/g, ' ').trim();

/** The screen a command names and where in the words it does, or null. Does not look at conditions. */
export function screenIn(text) {
  const said = asCommand(text);
  for (const route of ROUTES) {
    const at = route.at(said);
    if (at >= 0) return { path: route.path, at, weak: route.weak };
  }
  return null;
}

/** The screen a command asks for, or null. */
export const screenForCommand = (text) => screenIn(text)?.path || null;

/* ---------- a call for help ---------- */
/* Opens the "Call 999" button at once. The service is ambulance, fire and police, so a fire and a call for the police
   belong here too. A heart attack and a stroke have no guide in Veda: the one thing to do is to call.
   The clinic's doctor should read this list once. */
const EMERGENCY = hears([
  '999$', 'nine nine nine', 'triple nine', 'নয় নয় নয়', 'নাইন নাইন নাইন', 'ট্রিপল নাইন', 'ambulance', 'ambulence', 'ambulans', 'emergency', 'heart attack', 'stroke', 'not breathing', 'fire service', 'police',
  'অ্যাম্বুলেন্স', 'এম্বুলেন্স', 'এ্যাম্বুলেন্স', 'আম্বুলেন্স', 'ইমারজেন্সি', 'ইমার্জেন্সি', 'এমারজেন্সি', 'জরুরি',
  'বাঁচাও', 'বাঁচান', 'হার্ট অ্যাটাক', 'হার্ট এটাক', 'হার্টঅ্যাটাক', 'স্ট্রোক', 'শ্বাস নিচ্ছে না', 'নিঃশ্বাস নিচ্ছে না', 'আগুন লেগেছে', 'আগুন ধরেছে',
  'ফায়ার সার্ভিস', 'পুলিশ', 'joruri', 'jaruri', 'bachao', 'bacao',
]);
/** On a first-aid screen "call" can only mean the emergency number. */
const CALL = hears(['call', 'phone', 'কল', 'ফোন']);
const HEAT_STROKE = /heat ?stroke|hit stroke|হিট ?স্ট্রোক/g;

/** Words that mean a call for help, not a screen: "ambulance", "999", "emergency". `firstAid`: said on a first-aid screen. */
export function isEmergency(text, { firstAid = false } = {}) {
  const said = fold(text).replace(HEAT_STROKE, ' '); // heat stroke has its own guide
  return EMERGENCY(said) || (firstAid && CALL(said));
}

/* ---------- first aid ---------- */
/* Other words for a first-aid guide. `loose` ones are single everyday words ("রক্ত", "গরম"): they count only on the
   first-aid screen, where the person was asked what happened. Elsewhere "রক্ত পরীক্ষা" is a blood test. */
const GUIDE_WORDS = {
  choking: {
    said: ['choke', 'choked', 'choking', 'শ্বাসরোধ', 'গলায়…আটকে', 'গলাতে…আটকে', 'শ্বাসনালী…আটকে', 'golay atke', 'golay atkeche', 'golai atke', 'gola atke'],
    loose: ['দম বন্ধ', 'দম আটকে', 'আটকে গেছে', 'atke geche'],
  },
  bleeding: {
    said: ['bleeding', 'bleed', 'bleeds', 'রক্তপাত', 'রক্তক্ষরণ', 'রক্ত পড়ছে', 'রক্ত পড়তেছে', 'রক্ত পড়া', 'রক্ত বের', 'রক্ত ঝর', 'রক্ত বন্ধ হচ্ছে না',
      'কেটে গেছে', 'কেটে গিয়েছে', 'কেটে গেল', 'কেটে রক্ত', 'rokto porche', 'rokto porse', 'rokto pore', 'rokto ber', 'roktopat', 'kete geche', 'kete gese', 'kete gelo'],
    loose: ['রক্ত', 'কাটা', 'blood', 'cut', 'rokto'],
  },
  drowning: {
    said: ['drown', 'drowned', 'drowning', 'পানিতে ডুব', 'পানিতে ডোবা', 'ডুবে গেছে', 'ডুবে গিয়েছে', 'ডুবে যাচ্ছে', 'panite dube', 'panite dub', 'dube geche', 'dube gese'],
    loose: ['ডুবে', 'ডোবা', 'dube'],
  },
  electric_shock: {
    said: ['electrocuted', 'electric shock', 'electric current', 'কারেন্ট লেগেছে', 'কারেন্ট ধরেছে', 'কারেন্টে$', 'কারেন্ট শক', 'কারেন্টের শক', 'শক খেয়েছে', 'শক লেগেছে',
      'ইলেকট্রিক শক', 'বৈদ্যুতিক শক', 'বিদ্যুৎস্পৃষ্ট', 'বিদ্যুতের শক', 'current legeche', 'current lagse', 'current e shock', 'karent legeche', 'shock kheyeche', 'shok kheyeche'],
    loose: ['কারেন্ট', 'বিদ্যুৎ', 'বিদ্যুত', 'শক', 'shock', 'current', 'electric'],
  },
  snake_bite: {
    // "সাপ" in its own forms only: "সাপ্তাহিক" is weekly.
    said: ['snake', 'snakes', 'snakebite', 'সাপ$', 'সাপে$', 'সাপের$', 'সাপটা$', 'shap…kam*', 'shape…kam*', 'shaper…kam*', 'sap…kam*', 'sape…kam*', 'shap…ket*', 'shape…ket*', 'shape…kat*'],
    loose: ['কামড়', 'bite', 'shap', 'shape', 'sap'],
  },
  heatstroke: { said: ['heatstroke', 'heat stroke', 'হিট স্ট্রোক', 'হিটস্ট্রোক', 'hit stroke'], loose: ['গরম', 'heat'] },
  seizure: { said: ['seizure', 'seizures', 'fits', 'convulsion', 'convulsions', 'খিঁচুনি', 'মৃগী', 'khichuni', 'kichuni', 'khicuni', 'mrigi'], loose: ['fit'] },
  burns: {
    said: ['burn', 'burns', 'burnt', 'burned', 'scald', 'scalded', 'পোড়া', 'পুড়ে', 'পুড়ছে', 'ঝলসে', 'pure geche', 'pure gese', 'pure gelo', 'pure gache', 'agune pure', 'agune pora'],
    loose: ['আগুন', 'pora', 'agun'],
  },
  fracture: {
    said: ['fracture', 'fractured', 'broken bone', 'broken arm', 'broken leg', 'হাড়$…ভেঙ', 'হাড়$…ভাঙ', 'হাড়ের$…ভেঙ', 'হাত$…ভেঙ', 'হাতের$…ভেঙ', 'পা$…ভেঙ', 'পায়ের$…ভেঙ',
      'har bhenge', 'har venge', 'haar bhenge', 'har bhanga', 'hat bhenge', 'pa bhenge'],
    loose: ['হাড়$', 'ভাঙা', 'ভেঙে', 'ভেঙ্গে', 'broken', 'bhenge', 'venge'],
  },
  fainting: {
    said: ['faint', 'fainted', 'fainting', 'unconscious', 'passed out', 'অজ্ঞান', 'জ্ঞান হারি', 'জ্ঞান নেই', 'বেহুঁশ', 'oggan', 'ogyan', 'ogan', 'behush'],
    loose: [],
  },
};
const GUIDES = firstAidGuides.map((guide) => {
  const { said = [], loose = [] } = GUIDE_WORDS[guide.id] || {};
  return { guide, said: hears([guide.title, guide.translations.bn.title, ...said]), loose: hears(loose) };
});
/* "প্রস্রাবে জ্বালা পোড়া" is a burning feeling, not a burn. */
const NOT_A_BURN = new RegExp(fold('জ্বালা পোড়া'), 'g');

/**
 * The first-aid guide these words ask for, or null. `loose`: said on the first-aid screen, where a single everyday
 * word is enough. `added`: the guides the clinic put in, which are named by their titles.
 */
export function guideNamed(text, { loose = false, added = [] } = {}) {
  const said = fold(text).replace(NOT_A_BURN, ' ').replace(/\s+/g, ' ').trim();
  if (!said) return null;
  const own = GUIDES.find((g) => g.said(said)) || (loose ? GUIDES.find((g) => g.loose(said)) : null);
  if (own) return own.guide;
  return added.find((g) => hears([g.title, g.translations?.bn?.title].filter(Boolean))(said)) || null;
}

/* ---------- conditions ---------- */
/** The one condition these words mean, or null when several fit ("pain"). `database`: where to look, Veda's own by default. */
export function conditionNamed(words, database) {
  const matches = searchConditions(words, { limit: 2, database });
  return findExactCondition(words, database) || (matches.length === 1 ? matches[0] : null);
}

const plainWords = (text) => text.replace(/[^\p{L}\p{M}\d]+/gu, ' ').replace(/\s+/g, ' ').trim();
/* A short Bangla word is only itself with one of these endings: "বমি", "বমির", "দাদের", but not "দাদার" (a grandfather's). */
const SHORT_ENDINGS = new Set(['', 'ে', 'ের', 'র', 'টা', 'ও', 'ই', 'তে', 'য়'].map((ending) => ending.normalize('NFC')));

/** The condition named first in a sentence and where, or null: its name or another word for it, from the start of a word. */
function mentioned(sentence, database) {
  const words = ` ${plainWords(norm(sentence))} `;
  let best = null;
  for (const condition of searchable(database)) {
    const names = [condition.name, condition.translations?.bn?.name, ...aliasesOf(condition)]
      .map((name) => plainWords(norm(name).replaceAll('_', ' '))).filter((name) => name.length > 2);
    for (const name of names) {
      // Whole words in English; Bangla adds endings to a word ("জ্বরের").
      let at = words.indexOf(/[a-z]/.test(name) ? ` ${name} ` : ` ${name}`);
      if (at >= 0 && name.length <= 3 && !/[a-z]/.test(name) && !SHORT_ENDINGS.has(words.slice(at + 1 + name.length).split(' ')[0])) at = -1;
      if (at >= 0 && (!best || at < best.at || (at === best.at && name.length > best.length))) best = { condition, at, length: name.length };
    }
  }
  return best;
}

/** The condition named first in a sentence: "I have fever and cough" → Fever. */
export function conditionIn(sentence, database) {
  return conditionNamed(sentence, database) || mentioned(sentence, database)?.condition || null;
}

/**
 * For speech: the condition a person named and where in their words, or null. Its name, or another word for it, alone
 * or inside a sentence. Unlike a typed search it does not guess from the start of a word: "না" is not "নাক দিয়ে পানি".
 */
export function conditionSaid(text, database) {
  const exact = findExactCondition(text, database);
  if (exact) return { condition: exact, at: 0 };
  const named = plainWords(norm(text)).length >= 3 ? nameMatches(text, database) : [];
  if (named.length === 1) return { condition: named[0], at: 0 };
  const found = mentioned(text, database);
  return found ? { condition: found.condition, at: found.at } : null;
}

/* ---------- ages ---------- */
const AGE_LABELS = new Map(AGE_GROUPS.flatMap((group) => [[norm(group.en), group.id], [norm(group.bn), group.id]]));
const YEARS = 'years?|yrs?|yo|বছর|বছরের|বৎসর|bochor|bochhor|bosor|bochorer';
const MONTHS = 'months?|মাস|মাসের|mash|masher';
const WITH_UNIT = new RegExp(`(?:^| )(\\d+(?:\\.\\d+)?) ?(${YEARS}|${MONTHS})(?= |$)`);
/* Bangla letters in a pattern are written the way `norm` writes them, or "য়" would not be found. */
const AFTER_CUE = new RegExp(String.raw`(?:^| )(?:বয়স|বয়েস|age|aged|boyosh|boyos)(?: [^\d ]+){0,2} (\d+(?:\.\d+)?)(?= |$)`.normalize('NFC'));
const LAST_NUMBER = /(?:^| )(\d+(?:\.\d+)?)$/;
const DAYS_OLD = /(?:^| )\d+ ?(?:days?|weeks?|দিন|দিনের|সপ্তাহ|সপ্তাহের)(?= |$)/;
const A_BABY = hears(['baby', 'infant', 'newborn', 'old', 'age', 'বয়স', 'বাচ্চা', 'শিশু', 'বেবি', 'নবজাতক']);
const TEMPERATURE_WORD = hears(['temperature', 'temp', 'fever', 'degree', 'degrees', 'fahrenheit', 'celsius', 'জ্বর', 'তাপমাত্রা', 'তাপ', 'ডিগ্রি', 'টেম্পারেচার', 'ফারেনহাইট', 'jor']);
const AGE_WORDS = [
  [hears(['newborn', 'নবজাতক']), 'newborn'],
  [hears(['teen', 'teens', 'teenager', 'কিশোর']), 'teen'],
  [hears(['adult', 'adults', 'grown', 'senior', 'elder', 'elderly', 'প্রাপ্তবয়স্ক', 'বয়স্ক', 'বড় মানুষ', 'বড়দের', 'বড়রা', '^বড়', 'বৃদ্ধ', 'boro manush']), 'adult'],
  // A baby may be under 7 months, for whom Veda has nothing, so the months are asked.
  [hears(['baby', 'babies', 'infant', 'toddler', 'বেবি', 'কোলের']), 'which-baby'],
  [hears(['child', 'children', 'kid', 'kids', 'son', 'daughter', 'শিশু', 'বাচ্চা', 'ছেলে', 'মেয়ে', 'baccha', 'bacha']), 'which-child'],
];
const groupOf = (months) => {
  if (months > 120 * 12) return '';
  if (months < 7) return 'newborn';
  return [[3, 'infant'], [9, 'child_s'], [14, 'child'], [18, 'teen']].find(([years]) => months < years * 12)?.[1] || 'adult';
};
const numbered = (text) => numbersToDigits(fold(text));

/** Whether a body temperature was said: "জ্বর 103", "102.5", or a bare number no age can be. */
export function isTemperature(text) {
  const said = numbered(text);
  const number = Number(said.match(/\d+(?:\.\d+)?/)?.[0]);
  if (!Number.isFinite(number)) return false;
  return (number >= 95 && number <= 110) || (TEMPERATURE_WORD(said) && number >= 35 && !WITH_UNIT.test(said));
}

/**
 * The age said, as an id from AGE_GROUPS, or ''. Doses depend on it, so nothing is guessed:
 * "child" alone gives 'which-child', "baby" 'which-baby', and a baby under 7 months 'newborn' (Veda has no guidance
 * for them). A number is an age when it has a unit ("৫ বছর", "দুই বছর", "10 মাস"), follows the word for age
 * ("বয়স ৫"), or is the last thing said and can be an age: "জ্বর 103" and "102.5" are a temperature.
 * `bare: false` leaves that last kind out, for a sentence that was not an answer to "how old?".
 */
export function ageIn(text, { bare = true } = {}) {
  const label = AGE_LABELS.get(norm(text));
  if (label) return label;
  const said = numbered(text);
  const unit = said.match(WITH_UNIT);
  // Two numbers in a row are not one age ("3 8 years"): better to ask again than to take the second.
  if (unit && /\d$/.test(said.slice(0, unit.index))) return '';
  if (unit) return groupOf(Number(unit[1]) * (new RegExp(`^(${MONTHS})$`).test(unit[2]) ? 1 : 12));
  const cue = said.match(AFTER_CUE);
  if (cue) return groupOf(Number(cue[1]) * 12);
  if (DAYS_OLD.test(said) && A_BABY(said)) return 'newborn';
  const last = said.match(LAST_NUMBER);
  if (bare && last && !last[1].includes('.') && Number(last[1]) < 95 && !TEMPERATURE_WORD(said)) return groupOf(Number(last[1]) * 12);
  return AGE_WORDS.find(([has]) => has(said))?.[1] || '';
}
