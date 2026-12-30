/* A complaint as people say it aloud, for the conditions Veda already has guidance for.

   The condition search knows each condition by its name and by the clinic's own words for it. A person speaking
   puts other words in between ("পেটে খুব ব্যথা করছে"), says the part of the body and the pain apart ("my stomach is
   paining a lot"), or uses the English word in a Bangla sentence ("স্টমাক পেইন"). This file reads those as the same
   complaint. It adds no new symptom to a condition: every entry is another way of saying what the clinic's words
   for that condition already say. Which condition a NEW symptom belongs to is for the clinic's doctor, who should
   read this file once.

   Only for speech and typed commands. The search box of the app does not use it. */
import { standardBangla } from './dialect.js';
import { asEnglish, fold, numbersToDigits } from './words.js';

/* A word of a pattern: Bangla from the start of a word (it takes endings), English whole, or with * as a beginning. With + before
   it, it must stand right after the word before it: "শ্বাস নেয় +না" is not in "শ্বাস নেয়, কিন্তু খায় না". */
const spec = (written) => {
  const next = written.startsWith('+');
  const raw = next ? written.slice(1) : written;
  const beginning = raw.endsWith('*');
  const whole = raw.endsWith('$');
  const text = fold(beginning || whole ? raw.slice(0, -1) : raw);
  return { text, next, loose: beginning || (!whole && /[\u0980-\u09ff]/.test(text)) };
};
const fits = (word, { text, loose }) => (loose ? word.startsWith(text) : word === text);
/* How many other words may stand between two words of one pattern: "প্রস্রাব করার সময় খুব জ্বালাপোড়া করে". */
const GAP = 4;

/** Where a pattern (its words in order, a few others allowed between) is in the words said, or -1. */
function findIn(words, pattern) {
  for (let start = 0; start < words.length; start += 1) {
    if (!fits(words[start], pattern[0])) continue;
    let at = start;
    let ok = true;
    for (let p = 1; p < pattern.length && ok; p += 1) {
      let next = -1;
      for (let i = at + 1; i <= at + 1 + (pattern[p].next ? 0 : GAP) && i < words.length; i += 1) if (fits(words[i], pattern[p])) { next = i; break; }
      if (next < 0) ok = false; else at = next;
    }
    if (ok) return start;
  }
  return -1;
}
const patterns = (list) => list.map((words) => words.split(' ').map(spec));

/* ---------- pain in a part of the body ---------- */
const PAIN = ['ব্যথা', 'ব্যাথা', 'বেদনা', 'পেইন', 'pain', 'pains', 'paining', 'painful', 'ache', 'aches', 'aching', 'hurt', 'hurts', 'hurting', 'betha', 'byatha', 'batha', 'bytha', 'byetha', 'byata', 'beta', 'bedona', 'bedna', 'betha*', 'byatha*'].map(spec);
/* "ache" is also Bangla typed in English letters (আছে, "there is"): it is pain only beside an English word for the part,
   so "stomach ache" is one and "pete baccha ache" is not. */
const ACHE = new Set(['ache', 'aches']);
const ENGLISH_PART = new Set(['stomach', 'tummy', 'belly', 'abdomen', 'back', 'waist', 'head', 'throat', 'knee', 'knees']);
/* The conditions whose own name is "pain in …": the part of the body, in the forms it is said and typed. */
const PAIN_AT = [
  ['abdominal_pain', ['পেট$', 'পেটে$', 'পেটের$', 'পেটটা$', 'তলপেট', 'stomach', 'tummy', 'belly', 'abdomen', 'pet', 'pete', 'peter', 'peta']],
  ['low_back_pain', ['কোমর', 'পিঠ$', 'পিঠে$', 'পিঠের$', 'back', 'waist', 'komor*', 'pith', 'pithe', 'pither', 'pite']],
  ['headache', ['মাথা$', 'মাথায়$', 'মাথার$', 'মাথাটা$', 'head', 'matha', 'mathay', 'mathar', 'mata']],
  ['sore_throat', ['গলা$', 'গলায়$', 'গলার$', 'throat', 'gola', 'golay', 'golar', 'golai']],
  ['knee_joint_pain', ['হাঁটু', 'knee', 'knees', 'hatu', 'hatur', 'hatute']],
].map(([family, parts]) => [family, parts.map(spec)]);

/* ---------- other ways of saying a condition's own words ---------- */
const SAID = Object.entries({
  // "গা পুড়ে যাচ্ছে" is how a high fever is said; the burns guide leaves it alone (commands.js).
  fever: ['টেম্পারেচার', 'গা গরম', 'শরীর গরম', 'গা পুড়ে +যা', 'শরীর পুড়ে +যা', 'গা পুইড়া +যা', 'শরীর পুইড়া +যা', 'temperature', 'jor', 'jwor', 'jhor', 'jor*', 'ga pure +ja*', 'ga puira +ja*', 'sorir pure +ja*', 'shorir pure +ja*', 'burning +up'],
  uti: ['প্রস্রাব জ্বালা', 'প্রস্রাব জ্বল', 'প্রস্রাব পোড়', 'পেশাব জ্বালা', 'পেশাব জ্বল', 'ইউরিন বার্ন', 'ইউরিনে বার্ন', 'urine burn*', 'urinat* burn*', 'burn* urine', 'burn* urinat*',
    'prosrab* jala*', 'proshab* jala*', 'prosab* jala*', 'prosrab* jol*', 'proshab* jol*'],
  insomnia: ['ঘুম আস না', 'ঘুম হয় না', 'ঘুম হচ্ছে না', 'ঘুম প্রবলেম', 'ঘুম সমস্যা', 'ঘুমাতে পার না', 'ঘুমোতে পার না', 'স্লিপ প্রবলেম', 'sleep problem', 'cant sleep', 'can t sleep', 'cannot sleep', 'not sleep*', 'unable sleep',
    'not able sleep', 'ghum ashe na', 'ghum ase na', 'ghum hoy na', 'ghum hocche na', 'ghum hochche na', 'ghumate par* na', 'ghum* problem', 'ghum* somossa', 'ghum* shomossa'],
  abdominal_pain: ['পেট +কামড়া', 'পেট +কামড়', 'পেটে +কামড়', 'পেট +মোচড়', 'পেটে +মোচড়', 'পেট +মুচড়', 'পেট খুব কামড়া', 'পেটে খুব মোচড়', 'pet +kamr*', 'pet +kamor*', 'pete +kamr*', 'pete +kamor*', 'pet +mochor*', 'pete +mochor*', 'pet +muchr*', 'stomach cramp*', 'tummy cramp*'],
  gastritis: ['বুক জ্বল', 'বুক জ্বালা', 'বুকে জ্বালা', 'গ্যাস হ', 'গ্যাসের সমস্যা', 'গ্যাস্ট্রিক', 'এসিডিটি', 'অ্যাসিডিটি', 'chest burn*', 'heartburn', 'heart burn*', 'gas problem', 'gastric', 'acidity',
    'buk jol*', 'buk jal*', 'buke jal*', 'gastrik*', 'gastric*'],
  diarrhoea: ['পাতলা পায়খানা', 'লুজ মোশন', 'ডায়রিয়া', 'ডাইরিয়া', 'loose motion*', 'loose stool*', 'patla paykhana', 'patla paikhana', 'patla paykana', 'patla paikana', 'diarrhea', 'diarrhoea', 'diaria', 'dayria'],
  nausea_vomiting: ['বমি', 'ভমিটিং', 'ভমিট', 'vomit*', 'bomi*'],
  common_cold: ['ঠান্ডা লেগ', 'ঠান্ডা লাগ', 'ঠাণ্ডা লেগ', 'ঠাণ্ডা লাগ', 'সর্দি', 'নাক পানি', 'কোল্ড লেগ', 'কোল্ড লাগ', 'caught cold', 'have cold', 'has cold', 'got cold', 'runny nose', 'running nose', 'nose running',
    'thanda leg*', 'thanda lag*', 'sordi*', 'shordi*', 'nak pani'],
  cough: ['কাশি', 'কাশ$', 'কাশছ', 'cough*', 'kashi*', 'kash', 'kasi', 'khashi'],
  bronchial_asthma: ['শ্বাস কষ্ট', 'শ্বাসকষ্ট', 'নিঃশ্বাস কষ্ট', 'নিশ্বাস কষ্ট', 'হাঁপানি', 'হাপানি', 'shash koshto', 'shash kosto', 'shas kosto', 'shash nite kosto', 'nishash kosto', 'hapani'],
  constipation: ['পায়খানা কষা', 'পায়খানা হচ্ছে না', 'পায়খানা হয় না', 'paykhana kosha', 'paykhana hoy na', 'paykhana hocche na'],
  // "চুলকানি" is the clinic's own word; this is the same itch said as a verb. An itching eye or ear is not meant (BEYOND_ALSO).
  scabies: ['চুলকা', 'খাউজা', 'chulka*', 'khauja*'],
}).map(([family, list]) => [family, patterns(list)]);

/* Said for two conditions alike, so the app asks which: the person knows, the app must not guess. */
const EITHER = [
  [patterns(['পেট খারাপ', 'পেটের সমস্যা', 'পেটে সমস্যা', 'পেট প্রবলেম', 'pet kharap', 'peter somossa', 'peter shomossa', 'upset stomach', 'stomach upset', 'stomach problem']), ['diarrhoea', 'abdominal_pain']],
];

/** The two readings of what was said: as it is, and with its English words in English letters ("স্টমাক পেইন" → "stomach pain"). */
const readings = (text) => { const said = fold(text); const english = asEnglish(said); return english === said ? [said.split(' ')] : [said.split(' '), english.split(' ')]; };

/**
 * The condition family a spoken or typed complaint names, and where in the words: { family, at }, or null.
 * `at` counts words from the start, so that a sentence naming two things can be read for the one named last.
 */
export function complaintSaid(text) {
  let best = null;
  const take = (family, at) => { if (at >= 0 && (!best || at < best.at)) best = { family, at }; };
  for (const words of readings(text)) {
    for (const [family, parts] of PAIN_AT) {
      for (let i = 0; i < words.length; i += 1) {
        if (!parts.some((part) => fits(words[i], part))) continue;
        // The pain within a few words of the part, on either side: "পেটে খুব ব্যথা", "ব্যথা করছে পেটে", "my stomach is paining".
        const near = words.slice(Math.max(0, i - GAP), i + GAP + 2);
        if (near.some((word) => PAIN.some((pain) => fits(word, pain)) && (!ACHE.has(word) || ENGLISH_PART.has(words[i])))) { take(family, i); break; }
      }
    }
    for (const [family, list] of SAID) for (const pattern of list) take(family, findIn(words, pattern));
  }
  return best;
}

/** Two conditions these words could mean ("পেট খারাপ"): their families, or null. */
export function eitherSaid(text) {
  for (const words of readings(text)) {
    const found = EITHER.find(([list]) => list.some((pattern) => findIn(words, pattern) >= 0));
    if (found) return found[1];
  }
  return null;
}

/* ---------- named with these, no page of Veda is opened ---------- */
/* Veda has nothing on pain in the chest, on an injury, on something swallowed, or for a pregnancy. Named together with a complaint that it
   does have ("বুকে ব্যথা আর বমি", "মাথায় আঘাত লেগেছে, ব্যথা করছে"), the page of that complaint would answer the wrong
   half of the sentence. The person is told that Veda has nothing on it, with the ambulance first. Which of these should
   open the call at once is for the clinic's doctor to say. */
const BEYOND = patterns([
  'বুকে ব্যথা', 'বুকে ব্যাথা', 'বুক ব্যথা', 'বুকের ব্যথা', 'ব্যথা বুকে', 'বুকে চাপ', 'বুকে পেইন', 'chest pain', 'pain chest', 'chest hurt*', 'chest tight*', 'chest pressure', 'buke betha', 'buke byatha', 'buke batha', 'buk betha', 'buke chap',
  'আঘাত', 'চোট', 'অ্যাক্সিডেন্ট', 'এক্সিডেন্ট', 'দুর্ঘটনা', 'মাথা ফেটে গেছে', 'পড়ে গেছে', 'পড়ে গিয়ে', 'পড়ে গেছি', 'accident*', 'injur*', 'head hit', 'hit head', 'i fell', 'he fell', 'she fell', 'fell down', 'fell from', 'aghat', 'agat',
  'pore giye', 'pore geche', 'pore gese', 'pore gechi',
  'গর্ভ', 'প্রেগন্যান্ট', 'প্রেগনেন্ট', 'পেটের বাচ্চা', 'pregnan*', 'gorbhoboti', 'gorvoboti', 'peter baccha',
  'বিষ খা', 'বিষ খে', 'বেশি খেয়ে ফেল', 'ওভারডোজ', 'overdose', 'too many tablet*', 'too many pill*', 'poison*', 'swallowed', 'bish khe*', 'beshi kheye',
  'ভুল +ওষুধ', 'wrong +medicine', 'vul +oshudh', 'bhul +oshudh', 'লেবার পেইন', 'প্রসব', 'ডেলিভারি পেইন', 'পানি +ভেঙে', 'পানি +ভাঙ', 'labour pain*', 'labor pain*', 'in +labour', 'in +labor', 'water +broke', 'delivery pain*', 'prosob betha',
]);
/* "পড়ে ব্যথা পাইছি" is a fall. "খাওয়ার পরে পেট ব্যথা" is written alike and is not: there the word stands after what it comes after. */
const FELL_AND_HURTS = patterns(['পড়ে ব্যথা']);
const THEN = fold('পরে');
const COMES_BEFORE = new RegExp(`(?:${['ওয়ার', 'ওনের', 'ানোর', 'ইবার', 'খাবার', 'খাবারের', 'করার', 'ধরার', 'আসার', 'বসার', 'উঠার', 'ওঠার', 'হাঁটার', 'চলার', 'মারার', 'তোলার', 'লাগার'].map(fold).join('|')})$|^(?:${['ভাত', 'ভাতের', 'নাস্তার', 'দুপুরের', 'রাতের', 'সকালের', 'বিকালের', 'সন্ধ্যার',
  'ইফতারের', 'সেহরির', 'রোজার', 'ঘুমের', 'গোসলের', 'কাজের', 'অপারেশনের', 'সিজারের', 'ডেলিভারির', 'জ্বরের', 'মাসিকের', 'ওষুধের', 'ঔষধের', 'টিকার', 'ইনজেকশনের', 'তার', 'এর', 'একটু', 'কিছুক্ষণ', 'দিন', 'ঘণ্টা', 'ঘন্টা', 'মিনিট', 'সপ্তাহ', 'মাস', 'বছর', 'খেলে', 'খাইলে'].map(fold).join('|')})$`);
const fellAndHurts = (words) => { const left = words.filter((word, i) => !(word === THEN && i > 0 && COMES_BEFORE.test(words[i - 1]))); return FELL_AND_HURTS.some((pattern) => findIn(left, pattern) >= 0); };
/* A bite, a nail in the foot, a child gone limp, an itching eye: also nothing that Veda has a page for. */
const BEYOND_ALSO = patterns([
  'কুকুর কামড়', 'কুকুরে কামড়', 'কুত্তা কামড়', 'কুত্তায় কামড়', 'কুত্তার কামড়', 'কামড় কুকুর', 'বিড়াল কামড়', 'বিলাই কামড়', 'বিলাইয়ে কামড়', 'বানর কামড়', 'বান্দর কামড়', 'শিয়াল কামড়', 'ইঁদুর কামড়', 'কুকুর আঁচড়', 'বিড়াল আঁচড়', 'dog* bit*', 'cat* bit*', 'monkey* bit*', 'fox* bit*', 'rat* bit*', 'bit* +by dog', 'bit* +by cat',
  'kukur* kam*', 'kutta* kam*', 'kuttay kam*', 'biral* kam*', 'bilai* kam*', 'banor* kam*', 'shiyal* kam*', 'indur* kam*',
  'মাথা +ফাটছ', 'মাথা +ফাটসে', 'মাথা +ফাটাই', 'matha +fatse', 'matha +fatche', 'matha +fatise',
  'সুঁই ফুট', 'সুঁই ঢুক', 'সুঁই ভাঙ', 'সুঁই ভেঙ', 'সুই ফুট', 'সুই ঢুক', 'সুই ভাঙ', 'সুই ভেঙ', 'সুচ ফুট', 'সুচ ঢুক', 'সিরিঞ্জ ফুট', 'needle prick*', 'needlestick*', 'needle stick*', 'needle stuck', 'needle poke*', 'needle broke*', 'needle inside', 'prick* needle', 'poked needle', 'sui dhuk*', 'sui fut*', 'sui vang*', 'sui bhang*', 'sui venge', 'sui vaing*', 'sui bhaing*',
  'পেরেক ঢুক', 'পেরেক ফুট', 'পেরেক বিঁধ', 'পেরেক গেঁথ', 'পেরেক গাঁথ', 'জং ধরা', 'perek* dhuk*', 'perek* fut*', 'rusty nail', 'stepped nail', 'nail foot', 'nail leg',
  'চোখ +বসে +গে', 'চোখ +বইসা +গে', 'চোখ +বইয়া +গে', 'চোখ +গর্তে', 'নেতিয়ে', 'নেতাইয়া', 'নেতায়', 'নেতানো', 'sunken eye*', 'eye* sunken', 'gone +limp', 'floppy', 'netiye', 'netaiya', 'chokh +boshe +ge*', 'chok +boshe +ge*', 'chokh +boisa +ge*',
  'চোখ চুলকা', 'চোখে চুলকা', 'কান চুলকা', 'কানে চুলকা', 'নাক চুলকা', 'গলা চুলকা', 'গলায় চুলকা', 'চোখ খাউজা', 'eye* itch*', 'ear* itch*', 'throat itch*', 'chokh* chulk*', 'chok* chulk*', 'kan* chulk*', 'itch* eye*',
]);
/* "pressure 160/100 uthse", "প্রেসার একশো আশি": 140 or more, or said to be high. */
const PRESSURE = /(?:^| )(?:pressure|presar|presure|bp|blood pressure)(?: |$)/;
const PRESSURE_BANGLA = new RegExp(`(?:^| )(?:${['প্রেসার', 'প্রেশার', 'পেসার', 'বিপি', 'রক্তচাপ'].map(fold).join('|')})`);
const HIGH = patterns(['হাই', 'বেশি', 'বেড়ে', 'বাইড়া', 'বাড়ছে', 'বাড়তি', 'উঠছে', 'উঠসে', 'উঠে গে', 'উইঠা গে', 'high', 'very high', 'shot up', 'gone up', 'beshi', 'bere', 'barse', 'barche', 'uthse', 'uthche', 'uthe ge*']);
const highPressure = (words) => {
  const said = words.join(' ');
  if (!PRESSURE.test(said) && !PRESSURE_BANGLA.test(said)) return false;
  return numbersToDigits(said).split(' ').some((word) => /^\d{3}$/.test(word) && Number(word) >= 140 && Number(word) <= 280) || HIGH.some((pattern) => findIn(words, pattern) >= 0);
};
/* A medicine taken twice, or too much of it, without meaning to: "প্রেসারের ওষুধ ভুলে দুইবার খাইয়া ফেলছে". "দিনে দুইবার খাই" is how it is taken, and "খেতে ভুলে যাই" forgets it. */
const MISTAKEN = new RegExp(`(?:^| )(?:${['ভুলে', 'ভুল করে', 'ভুল কইরা', 'ভুল কইরে', 'ভুলবশত', 'ভুলক্রমে', 'না বুঝে', 'না বুইঝা', 'না জেনে', 'না জাইনা'].map(fold).join('|')}|vule|bhule|vul kore|bhul kore|vul koira|bhul koira|by mistake|mistakenly|accidentally|accidently)(?! (?:${['যা', 'গে', 'গি', 'থা'].map(fold).join('|')}|ja|ge|gi|jay))`);
const TWICE = patterns(['দুইবার', 'দুবার', 'দুই +বার', '২ +বার', '2 +বার', 'ডাবল', 'আবার', 'আরেকবার', 'আরেকটা', 'দুইটা', 'দুটো', 'দুটা', '2টা', 'তিনটা', '3টা', 'বেশি', 'twice', 'two +times', '2 +times', 'three +times', 'double', 'two', 'extra', 'too +much', 'again', 'another', 'duibar', 'dui +bar', '2 +bar', 'dubar', 'dabol', 'abar', 'arekbar', 'arekta', 'duita', '2ta', '2 +ta', 'beshi']);
const DOUBLE_DOSE = patterns(['ডাবল +ডোজ', 'ডবল +ডোজ', 'double +dose*', 'double +dos*', 'two +doses', 'extra +dose', 'dabol +dose']);
const takenTwice = (words) => DOUBLE_DOSE.some((pattern) => findIn(words, pattern) >= 0) || (MISTAKEN.test(words.join(' ')) && anyOf(words, TABLETS) && anyOf(words, TWICE));
export const isBeyondVeda = (text) => isNoWound(text) || readings(text).some((words) => BEYOND.some((pattern) => findIn(words, pattern) >= 0) || BEYOND_ALSO.some((pattern) => findIn(words, pattern) >= 0) || fellAndHurts(words) || highPressure(words) || takenTwice(words));

/* ---------- told so, the app opens the call for help at once ---------- */
/* What cannot wait, in the words people have for it. Nothing is advised: the app puts the "Call 999" button in front of
   the person, as it does for "ambulance". Each entry is one group of phrases that is enough by itself, or two or three
   groups that are enough when one of each was said. The clinic's doctor should read this list once: what is missing
   here is answered with "Veda has nothing on that", and what is here too much only shows a button that is not needed. */
const groups = (...lists) => lists.map(patterns);
const CHEST = ['বুকে ব্যথা', 'বুক ব্যথা', 'ব্যথা বুকে', 'বুকে চাপ', 'বুক চাপ', 'বুক ভার', 'বুকে ভার', 'বুকে পেইন', 'বুক পেইন', 'chest pain*', 'pain chest', 'chest tight*', 'chest press*', 'chest hurt*', 'chest heav*', 'heav* chest', 'buk* betha*', 'buk* byatha*',
  'buk* batha*', 'buk* pain', 'buk* chap*', 'buk* vari', 'buk* bhari'];
const FELL = ['পড়ে গে', 'পড়ে গি', 'পইড়া গে', 'পইড়া গি', 'fell', 'fallen', 'pore +ge*', 'pore +gi*', 'poira +ge*'];
const NO_WORDS = ['কথা বলতে পার +না', 'কথা বলছে +না', 'কথা বলছেন +না', 'কথা বলে +না', 'কথা বের হ +না', 'কথা কইতে পার +না', 'কথা কইতেছে +না', 'কথা কয় +না', 'কথা আটক', 'not talking', 'not speaking', 'not talk*', 'can +t +talk', 'can +t +speak', 'cant +talk', 'cant +speak', 'cannot +talk',
  'cannot +speak', 'unable +to +speak', 'kotha bolte par* +na', 'kotha bole +na', 'kotha bolche +na', 'kotha bolse +na', 'kotha koite par* +na', 'kotha koy +na'];
// "সাড়া" (an answer) is written like "সারা" (the whole), as in "সারা রাত": what goes with it has to stand right after it.
const NO_ANSWER = ['সাড়া +দেয় +না', 'সাড়া +দিচ্ছে +না', 'সাড়া +দিচ্ছেন +না', 'সাড়া +দিতেছে +না', 'সাড়া +দিতাছে +না', 'সাড়া +নাই', 'সাড়া +নেই', 'সাড়া +শব্দ +নাই', 'সাড়া +শব্দ +নেই', 'নড়াচড়া কর +না', 'নড়াচড়া করছে +না', 'not +respond*', 'no +response', 'unresponsive', 'not +moving', 'not +waking', 'won +t +wake', 'wont +wake',
  'চোখ খুলছে +না', 'চোখ খোলে +না', 'চোখ খুলতেছে +না', 'চোখ খুলতাছে +না', 'চোখ মেলে +না', 'চোখ মেলছে +না', 'চোখ মেলতেছে +না', 'জ্ঞান ফিরছে +না', 'জ্ঞান ফেরে +না', 'জ্ঞান ফিরতেছে +না', 'হুঁশ ফিরছে +না', 'হুঁশ ফিরতেছে +না', 'not open* eye*', 'won +t open eye*', 'not wak* +up', 'chokh khule +na', 'chokh khole +na', 'chokh khulche +na', 'chokh khulse +na', 'chokh khultese +na', 'chok khule +na',
  'chok khole +na', 'chok khulse +na', 'gyan fire* +na', 'gan fire* +na',
  'sara +dey +na', 'sara +dicche +na', 'sara +ditese +na', 'sara +nai', 'sara +nei', 'norachora kor* +na', 'norche +na'];
const BREATH = ['শ্বাস', 'নিঃশ্বাস', 'নিশ্বাস', 'হাঁপানি', 'ইনহেলার', 'দম', 'breath*', 'asthma', 'inhaler', 'shash*', 'shas*', 'nishash*', 'hapani', 'dom'];
const EATEN = ['খেয়ে', 'খেয়েছ', 'খেয়েছে', 'খাইছ', 'খাইসে', 'খাইয়া', 'খেলো', 'গিলে', 'গিলছ', 'মুখে দিয়', 'swallow*', 'drank', 'drunk', 'ate', 'eaten', 'took', 'taken', 'kheye*', 'kheyech*', 'khaise*', 'khaiche*', 'khaiya*', 'khaia*', 'gile*'];
const MEDICINES = ['ওষুধ', 'ঔষধ', 'বড়ি', 'ট্যাবলেট', 'পিল', 'ক্যাপসুল', 'নাপা', 'প্যারাসিটামল', 'সিরাপ', 'মেডিসিন', 'tablet*', 'pill*', 'capsule*', 'medicine*', 'paracetamol', 'napa', 'oshudh*', 'osudh*', 'osud*', 'bori'];
const CHILD = ['বাচ্চা', 'ছেলে', 'মেয়ে', 'শিশু', 'বাবু', 'পোলা', 'মাইয়া', 'child', 'baby', 'son', 'daughter', 'kid', 'baccha*', 'chele*', 'meye*', 'babu*', 'pola*'];
const MANY = ['অনেকগুল', 'অনেক +গুল', 'এক +পাতা', 'পুরা +পাতা', 'পুরো +পাতা', 'দুই +পাতা', 'many', 'whole +strip', 'full +strip', 'handful', 'onek +gul*', 'onekgul*', 'ek +pata', 'pura +pata'];
const IN_ONE_GO = ['খেয়ে +ফেলছ', 'খেয়ে +ফেলেছ', 'খেয়ে +ফেলল', 'খেয়ে +ফেলসে', 'খাইয়া +ফেলছ', 'খাইয়া +ফালাইছ', 'খাইয়া +ফালাইসে', 'খাইয়া +লাইছ', 'একসাথে খে', 'একসাথে খাই', 'একবারে খে', 'একবারে খাই', 'swallow*', 'at +once', 'kheye +felche*', 'kheye +felse*', 'kheye +feleche*', 'khaiya +falaise*',
  'khaiya +falaiche*', 'khaiya +felse*', 'eksathe khe*', 'eksathe khai*'];
const AT_ONCE = [
  // No breath, blue lips.
  groups(['দম বন্ধ হ', 'দম বন্ধ লাগ', 'দম আটকে আস', 'দম আটকায়', 'দম আটকাইয়া', 'দম আটকায়া', 'দম পাই +না', 'দম পাচ্ছি +না', 'দম পাইতেছি +না', 'দম পাইতাছি +না', 'দম পাচ্ছে +না', 'দম পাইতেছে +না', 'শ্বাস আটকে আস', 'শ্বাস আটকায়', 'dom bondho ho*', 'dom bondho lag*', 'dom atke ash*', 'dom atke as*', 'dom atkay*', 'dom pai* +na', 'dom pacch* +na', 'shash bondho ho*', 'shas bondho ho*', 'suffocat*', 'শ্বাস নেয় +না', 'শ্বাস নিচ্ছে +না', 'শ্বাস নিচ্ছেন +না', 'শ্বাস নিতেছে +না', 'শ্বাস নিতে পার +না', 'শ্বাস +নাই', 'শ্বাস +নেই', 'শ্বাস ফেল +না', 'শ্বাস পড়ে +না', 'শ্বাস পড়ছে +না', 'শ্বাস চলে +না', 'শ্বাস চলছে +না', 'দম +নাই', 'দম +নেই', 'দম নেয় +না', 'দম নিচ্ছে +না', 'দম নিতে পার +না',
    'নিঃশ্বাস নেয় +না', 'নিঃশ্বাস +নাই', 'নিঃশ্বাস +নেই', 'নিঃশ্বাস নিতে পার +না', 'নিশ্বাস নেয় +না', 'নিশ্বাস +নাই', 'নিশ্বাস +নেই', 'নিশ্বাস নিতে পার +না', 'no +breath', 'not +breath*', 'isn +t +breath*', 'barely breath*', 'gasping', 'shash ney +na', 'shash nay +na', 'shash +nai', 'shash +nei', 'shash nicche +na',
    'shash nite par* +na', 'shas ney +na', 'shas nay +na', 'shas +nai', 'shas nite par* +na', 'dom nite par* +na']),
  groups(['ঠোঁট নীল', 'মুখ নীল', 'জিহ্বা নীল', 'শরীর নীল', 'বাচ্চা নীল +হ', 'lip* blue', 'blue lip*', 'face blue', 'baby blue', 'child blue', 'thot nil*', 'thoth nil*', 'mukh nil*']),
  groups(BREATH, NO_WORDS),
  groups(['ইনহেলার কাজ +কর +না', 'ইনহেলার কাজ হ +না', 'inhaler not work*', 'inhaler no help']),
  // Short of breath, and the inhaler is empty or not there.
  groups(['শ্বাস', 'নিঃশ্বাস', 'নিশ্বাস', 'হাঁপানি', 'হাঁপা', 'দম$', 'breath*', 'asthma*', 'shash*', 'shas*', 'nishash*', 'hapani', 'hapai*'],
    ['ইনহেলার শেষ', 'ইনহেলার ফুরা', 'ইনহেলার ফুরি', 'ইনহেলার খালি', 'ইনহেলার +নাই', 'ইনহেলার +নেই', 'ইনহেলার পাচ্ছি +না', 'ইনহেলার পাইতেছি +না', 'ইনহেলার পাইতাছি +না', 'inhaler finish*', 'inhaler empty', 'inhaler ran +out', 'inhaler +is +over', 'ran +out inhaler', 'no +inhaler', 'without inhaler', 'inhaler sesh', 'inhaler shesh', 'inhaler sheas', 'inhaler +nai', 'inhaler +nei', 'inhaler khali', 'inhaler fura*']),
  // Chest pain with sweat, a numb arm or no breath.
  groups(CHEST, ['ঘাম', 'বাম হাত', 'বাঁ হাত', 'হাত ঝিন', 'হাত অবশ', 'শ্বাস', 'নিঃশ্বাস', 'নিশ্বাস', 'দম', 'sweat*', 'left +arm', 'left +hand', 'arm numb', 'hand numb', 'breath*', 'gham*', 'gam*', 'bam +hat*', 'hat* jhin*', 'hat* obosh', 'shash*', 'shas*', 'dom']),
  // The face gone crooked, one side gone weak, speech gone.
  groups(['মুখ বেঁকে', 'মুখ বেঁকা', 'মুখ বাঁকা', 'মুখ বাইকা', 'মুখ একদিকে', 'মুখ$ এক +দিকে', 'মুখটা এক +দিকে', 'মুখ$ একপাশে', 'মুখটা একপাশে', 'মুখ$ এক +পাশে', 'মুখটা এক +পাশে', 'মুখ$ এক +সাইডে', 'মুখ$ কাইত', 'এক পাশ নাড়', 'একপাশ নাড়', 'এক সাইড নাড়', 'একদিক নাড়', 'এক পাশ লাড়', 'এক পাশ +প্যারালাইসিস', 'একপাশ +প্যারালাইসিস', 'হাত পা অবশ +হ', 'কথা জড়াই', 'কথা আটকায়া',
    'face to +one +side', 'face gone one +side', 'face turned one +side', 'face crooked', 'face pulled', 'face +has +dropped', 'face dropp*', 'mouth to +one +side', 'mouth crooked', 'mouth droop*', 'smile crooked', 'can +t move one side', 'cannot move one side', 'one side not +moving', 'half body numb', 'half body weak*', 'mukh ek +dik*', 'mukh ekdik*', 'mukh +ek +pashe', 'mukh +ek +side*', 'mukh kait*', 'ek pash paral*', 'ek side paral*', 'ek pash nar*', 'ekpash nar*', 'ek side nar*', 'ek dik nar*', 'ekdik nar*', 'ek pash lar*', 'ek pash kaj +kor*', 'ek side kaj +kor*', 'kotha joray*', 'kotha jorai*', 'এক পাশ অবশ', 'এক সাইড অবশ', 'একপাশ অবশ', 'এক দিক অবশ', 'একদিক অবশ', 'কথা জড়িয়ে', 'কথা জড়ায়', 'কথা জড়াইয়া', 'হঠাৎ কথা বন্ধ', 'face droop*', 'face twist*', 'face bent', 'mouth bent', 'mouth twist*', 'one side numb', 'one side weak*', 'one side paraly*',
    'slur* speech', 'speech slur*', 'mukh beke*', 'mukh baka*', 'mukh beka*', 'ek pash obosh', 'ek side obosh', 'kotha joriye', 'kotha joraya']),
  groups(['মুখের$ এক', 'মুখের$ একপাশ', 'মুখের$ একদিক', 'side +of face', 'mukher ek', 'mukher ekpash'], ['বেঁকে', 'বেঁকা', 'বাঁকা', 'ঝুলে', 'ঝুইলা', 'অবশ', 'প্যারালাইসিস', 'droop*', 'dropped', 'numb', 'paraly*', 'crooked', 'beke', 'beka', 'baka', 'jhule', 'obosh']),
  // Out in the sun or very hot, and no longer able to speak.
  groups(['রোদ', 'রৌদ্র', 'তাপ$', 'তাপে', 'হিট', 'sun', 'heat', 'rod', 'rode', 'roude', 'rodre', 'gaye tap', 'gayer tap', 'onek tap', 'sorire tap', 'gaye taap'], NO_WORDS),
  // Somebody who fell, or was found, and does not answer.
  groups(FELL, NO_WORDS), groups(['হঠাৎ', 'আচমকা', 'suddenly', 'hothat', 'hotath'], NO_WORDS), groups(NO_ANSWER),
  // A road accident with somebody hurt, a split head, a fall from a height.
  groups(['অ্যাক্সিডেন্ট', 'এক্সিডেন্ট', 'একসিডেন্ট', 'এক্সিডেন', 'দুর্ঘটনা', 'গাড়ি ধাক্কা', 'গাড়ি চাপা', 'ট্রাক ধাক্কা', 'ট্রাক চাপা', 'accident*', 'eksident*', 'aksident*', 'hit by car', 'hit by bus', 'hit by truck'],
    ['রক্ত', 'ফেটে', 'ফাইটা', 'ভেঙে', 'ভেঙ্গে', 'ভাঙছ', 'জখম', 'গুরুতর', 'অবস্থা খারাপ', 'খারাপ অবস্থা', 'blood', 'bleeding', 'broken', 'serious*', 'badly', 'rokto', 'venge', 'bhenge', 'fete', 'obostha kharap']),
  groups(['মাথা +ফেটে +গেছ', 'মাথা +ফেটে +গিয়েছ', 'মাথা +ফেটে +গেসে', 'মাথা +ফাইটা +গে', 'মাথা +ফেটে রক্ত', 'matha +fete +ge*', 'matha +faita +ge*', 'head +split +open', 'cracked head', 'cracked skull', 'head injury']),
  groups([...FELL, 'পইড়া', 'পড়ে', 'বাড়ি খা', 'বাড়ি খে', 'pore', 'poira', 'bari khe*', 'bari khai*'], ['মাথা +ফাট', 'মাথাটা +ফাট', 'matha +fat*', 'mathata +fat*']),
  groups(['ছাদ থেকে পড়', 'ছাদ থেকে পইড়', 'গাছ থেকে পড়', 'গাছ থেকে পইড়', 'তলা থেকে পড়', 'তলা থেকে পইড়', 'chad theke por*', 'chad theke poi*', 'gach theke por*', 'gach theke poi*', 'fell from roof', 'fell off roof', 'fell from tree', 'fell from building', 'fell from floor']),
  // Something swallowed that is no food, or far too much of a medicine. "I took many medicines and it does not get better" is
  // neither, so the many are counted only when they were taken in one go.
  groups(['বিষ +খে', 'বিষ +খাই', 'বিষ +পান', 'এসিড$ +খে', 'এসিড$ +খাই', 'অ্যাসিড$ +খে', 'অ্যাসিড$ +খাই', 'স্যাভলন +খে', 'স্যাভলন +খাই', 'ডেটল +খে', 'ডেটল +খাই', 'bish +khe*', 'bish +khai*', 'poison +khe*', 'poison +khai*', 'acid +khe*', 'acid +khai*', 'savlon +khe*', 'savlon +khai*', 'dettol +khe*', 'dettol +khai*',
    'drank poison', 'took poison', 'ate poison', 'swallow* poison', 'drank acid', 'swallow* acid', 'drank savlon', 'drank dettol']),
  groups(['কেরোসিন', 'কেরসিন', 'হারপিক', 'ব্লিচ', 'কীটনাশক', 'পোকা +মারার', 'ইঁদুর +মারার', 'ইঁদুরের +ওষুধ', 'ডিটারজেন্ট', 'তারপিন', 'ফিনাইল', 'থিনার', 'পেট্রোল', 'ডিজেল', 'kerosene', 'kerosin', 'kerosine', 'bleach', 'harpic', 'pesticide*', 'insecticide*', 'rat +poison', 'rat +killer', 'phenyl', 'finail', 'detergent', 'petrol',
    'diesel', 'kitnashok'], EATEN),
  groups(CHILD, ['ব্যাটারি', 'battery'], EATEN),
  groups(['ওভারডোজ', 'overdose*']),
  groups(MANY, MEDICINES, IN_ONE_GO), groups(['ঘুমের', 'স্লিপিং', 'sleeping', 'ghumer'], MANY, EATEN), groups(['too +many', 'whole +strip', 'full +strip', 'handful'], MEDICINES, EATEN),
  groups(CHILD, MEDICINES, IN_ONE_GO),
  // Bleeding or a fit while pregnant: pressing on a wound is no answer to that.
  groups(['গর্ভ', 'প্রেগন্যান্ট', 'প্রেগনেন্ট', 'পোয়াতি', 'পেটে +বাচ্চা', 'পেটের +বাচ্চা', 'pregnan*', 'gorbhoboti', 'gorvoboti', 'poati'], ['রক্ত', 'ব্লিডিং', 'খিঁচুনি', 'blood', 'bleed*', 'seizure*', 'fits', 'rokto', 'khichuni']),
  // Somebody who wants to die.
  groups(['আত্মহত্যা', 'মরে +যেতে +চাই', 'মরে +যাইতে +চাই', 'মরতে +চাই', 'মইরা +যাইতে +চাই', 'বাঁচতে +চাই +না', 'বাঁচতে ইচ্ছা +কর +না', 'মরে +যেতে ইচ্ছ', 'মরতে ইচ্ছ', 'নিজেকে +শেষ', 'গলায় দড়ি', 'গলায় ফাঁস', 'suicide', 'suicidal', 'kill +myself', 'killing +myself', 'end +my +life', 'want +to +die',
    'wants +to +die', 'attohotta', 'attohotya', 'attohotha', 'morte +chai', 'more +jete +chai', 'more +jaite +chai', 'bachte +chai +na', 'bachte iccha +kore +na']),
];
/* Told as something of the past, it is history and not a call for help: "দুই বছর আগে অ্যাক্সিডেন্ট হইছিল, এখনো মাথা ব্যথা করে". */
const LONG_AGO = patterns(['বছর আগে', 'মাস আগে', 'গত +বছর', 'গত +মাসে', 'years +ago', 'year +ago', 'months +ago', 'last +year', 'last +month', 'bochor age', 'bosor age', 'mash age', 'goto +bochor', 'ছোটবেলা', 'chotobela*']);
/** Whether what was said cannot wait: the app then shows the "Call 999" button at once. Read as it was said and in standard Bangla, so that no way of speaking is left out. */
export function needsHelpNow(text) {
  return [...new Set([text, standardBangla(text)])].flatMap(readings)
    .some((words) => !LONG_AGO.some((pattern) => findIn(words, pattern) >= 0) && AT_ONCE.some((all) => all.every((group) => group.some((pattern) => findIn(words, pattern) >= 0))));
}

/* Blood that comes from no wound. The bleeding guide says to press on the wound, which is no answer to a nosebleed. */
const NO_WOUND = patterns(['নাক দিয়ে রক্ত', 'নাক থেকে রক্ত', 'নাকে রক্ত', 'নাক রক্ত', 'নাক ব্লিডিং', 'রক্ত +বমি', 'বমি রক্ত', 'কাশি রক্ত', 'পায়খানা রক্ত', 'প্রস্রাব রক্ত', 'পেশাব রক্ত', 'মাসিক রক্ত', 'মাসিকের রক্ত', 'মাড়ি রক্ত', 'দাঁত রক্ত', 'nose bleed*', 'nosebleed*', 'bleed* nose', 'blood nose', 'vomit* blood',
  'blood vomit*', 'cough* blood', 'blood cough*', 'blood stool', 'blood urine', 'period* bleed*', 'nak rokto', 'nak diye rokto', 'rokto bomi', 'bomi rokto', 'paykhana* rokto', 'kashi* rokto', 'masik* rokto', 'mari* rokto',
  'গর্ভ রক্ত', 'প্রেগন্যান্ট রক্ত', 'প্রেগনেন্ট রক্ত', 'প্রেগন্যান্ট ব্লিডিং', 'রক্ত গর্ভ', 'pregnan* blood', 'pregnan* bleed*', 'bleed* pregnan*', 'gorbhoboti rokto', 'gorvoboti rokto']);
export const isNoWound = (text) => [...new Set([text, standardBangla(text)])].flatMap(readings).some((words) => NO_WOUND.some((pattern) => findIn(words, pattern) >= 0));

/* ---------- a complaint Veda has nothing for ---------- */
/* Words that make a sentence a health complaint. When no condition, guide or screen was meant, the app then says
   that Veda has nothing on it and where to turn, instead of "I didn't get that", which only makes people repeat it. */
const HEALTH = patterns(['ওজন +কম', 'ওজন +বাড়', 'ওজন কমাই', 'ojon +kom*', 'ojon +bar*', 'lose weight', 'losing weight', 'weight +loss', 'gain weight', 'weight +gain', 'brun', 'broun', 'bron', 'broner', 'pimple*', 'acne', 'needle*', 'সুঁই', 'কাঁটা ফুট', 'কাঁটা ঢুক', 'কাঁটা বিঁধ', 'kata fut*', 'kata dhuk*', 'thorn*', 'ব্যথা', 'ব্যাথা', 'বেদনা', 'পেইন', 'রোগ$', 'রোগে', 'রোগটা', 'রোগের', 'চুল +পড়', 'চুল +পইড়', 'চুল +উঠ', 'চুল +উইঠ', 'চুল +ঝর', 'পেরেক', 'পুঁজ', 'পুজ$', 'হিমোগ্লোবিন', 'কোলেস্টেরল', 'কোলেস্টরেল', 'র‍্যাশ', 'র্যাশ', 'রাশ$', 'প্রেগনেন্সি', 'প্রেগন্যান্সি', 'থাইরয়েড', 'চাকা চাকা', 'লাল লাল', 'এলার্জি', 'ইনজেকশন', 'মাথা +ঘুর', 'অসুখ', 'অসুস্থ', 'জ্বালা', 'জ্বল', 'ফুলে', 'ফোলা', 'রক্ত', 'কামড়', 'বিষ', 'প্রেসার', 'প্রেশার', 'ডায়াবেটিস', 'সুগার', 'দাঁত', 'চোখ', 'কান$', 'কানে$',
  'চুলকা', 'ঘা$', 'ইনফেকশন', 'অ্যালার্জি', 'এলার্জি', 'শ্বাস', 'হার্ট', 'কিডনি', 'লিভার', 'গর্ভ', 'প্রেগন্যান্ট', 'মাসিক', 'দুর্বল', 'কাঁপ', 'ঘাম', 'ব্রণ', 'আঘাত', 'মচক', 'ফোসকা', 'পক্স', 'টিউমার', 'ক্যান্সার',
  'pain', 'hurts', 'hurting', 'disease', 'infection', 'allergy', 'pressure', 'diabetes', 'sugar', 'tooth', 'toothache', 'teeth', 'eye', 'eyes', 'ear', 'bite', 'bit me', 'bit my', 'bit him', 'bit her', 'bitten', 'poison*', 'swollen', 'swelling',
  'hair fall*', 'hair loss', 'losing hair', 'hair falling', 'hemoglobin', 'haemoglobin', 'cholesterol*', 'pus', 'thyroid', 'rashes', 'bitten', 'bites', 'nail', 'chul +por*', 'chul +poi*', 'chul +uth*', 'puj', 'puz', 'alergi*', 'allergi*', 'kamor*', 'kamr*', 'perek*', 'chaka', 'caka', 'lal +lal', 'jalapora', 'jalapoda', 'jala +pora', 'rash*', 'hemoglobin', 'cholestrol',
  'bleeding', 'breathe', 'breathing', 'pregnan*', 'period', 'weak', 'weakness', 'rash', 'injury', 'injured', 'sprain*', 'wound', 'itch*', 'dizzy',
  'betha', 'byatha', 'batha', 'rog', 'oshukh', 'osukh', 'jala', 'kamor', 'bish', 'pressure', 'presar', 'dat betha', 'date betha', 'dat byatha', 'date byatha', 'dater', 'chokh', 'chok', 'shash', 'allergy', 'elarji', 'durbol']);
/** Whether these words are about being unwell, whatever with. */
export const isAComplaint = (text) => readings(text).some((words) => HEALTH.some((pattern) => findIn(words, pattern) >= 0) || wontEat(words));
/* "my child is not eating anything since yesterday": a child, and only without a medicine in the sentence ("ওষুধ ঠিকমতো খায় না"). */
const NOT_EATING = patterns(['খায় +না', 'খাচ্ছে +না', 'খাইতেছে +না', 'খাইতাছে +না', 'খেতে চায় +না', 'খাইতে চায় +না', 'খেতে চাচ্ছে +না', 'not eat*', 'doesn +t eat', 'won +t eat', 'refus* eat', 'khay +na', 'khache +na', 'khacche +na', 'khaitese +na', 'khete chay +na', 'khaite chay +na']);
const [CHILDREN, TABLETS] = [CHILD, MEDICINES].map(patterns);
const anyOf = (words, list) => list.some((pattern) => findIn(words, pattern) >= 0);
function wontEat(words) { return anyOf(words, CHILDREN) && anyOf(words, NOT_EATING) && !anyOf(words, TABLETS); }
