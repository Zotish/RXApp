/* A complaint as people say it aloud, for the conditions Veda already has guidance for.

   The condition search knows each condition by its name and by the clinic's own words for it. A person speaking
   puts other words in between ("পেটে খুব ব্যথা করছে"), says the part of the body and the pain apart ("my stomach is
   paining a lot"), or uses the English word in a Bangla sentence ("স্টমাক পেইন"). This file reads those as the same
   complaint. It adds no new symptom to a condition: every entry is another way of saying what the clinic's words
   for that condition already say. Which condition a NEW symptom belongs to is for the clinic's doctor, who should
   read this file once.

   Only for speech and typed commands. The search box of the app does not use it. */
import { asEnglish, fold } from './words.js';

/* A word of a pattern: Bangla from the start of a word (it takes endings), English whole, or with * as a beginning. */
const spec = (raw) => { const beginning = raw.endsWith('*'); const whole = raw.endsWith('$'); const text = fold(beginning || whole ? raw.slice(0, -1) : raw); return { text, loose: beginning || (!whole && /[\u0980-\u09ff]/.test(text)) }; };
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
      for (let i = at + 1; i <= at + 1 + GAP && i < words.length; i += 1) if (fits(words[i], pattern[p])) { next = i; break; }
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
  fever: ['টেম্পারেচার', 'গা গরম', 'temperature', 'jor', 'jwor', 'jhor', 'jor*'],
  uti: ['প্রস্রাব জ্বালা', 'প্রস্রাব জ্বল', 'প্রস্রাব পোড়', 'পেশাব জ্বালা', 'পেশাব জ্বল', 'ইউরিন বার্ন', 'ইউরিনে বার্ন', 'urine burn*', 'urinat* burn*', 'burn* urine', 'burn* urinat*',
    'prosrab* jala*', 'proshab* jala*', 'prosab* jala*', 'prosrab* jol*', 'proshab* jol*'],
  insomnia: ['ঘুম আস না', 'ঘুম হয় না', 'ঘুম হচ্ছে না', 'ঘুম প্রবলেম', 'ঘুম সমস্যা', 'ঘুমাতে পার না', 'ঘুমোতে পার না', 'স্লিপ প্রবলেম', 'sleep problem', 'cant sleep', 'can t sleep', 'cannot sleep', 'not sleep*', 'unable sleep',
    'not able sleep', 'ghum ashe na', 'ghum ase na', 'ghum hoy na', 'ghum hocche na', 'ghum hochche na', 'ghumate par* na', 'ghum* problem', 'ghum* somossa', 'ghum* shomossa'],
  gastritis: ['বুক জ্বল', 'বুক জ্বালা', 'বুকে জ্বালা', 'গ্যাস হ', 'গ্যাসের সমস্যা', 'গ্যাস্ট্রিক', 'এসিডিটি', 'অ্যাসিডিটি', 'chest burn*', 'heartburn', 'heart burn*', 'gas problem', 'gastric', 'acidity',
    'buk jol*', 'buk jal*', 'buke jal*', 'gastrik*', 'gastric*'],
  diarrhoea: ['পাতলা পায়খানা', 'লুজ মোশন', 'ডায়রিয়া', 'ডাইরিয়া', 'loose motion*', 'loose stool*', 'patla paykhana', 'patla paikhana', 'patla paykana', 'patla paikana', 'diarrhea', 'diarrhoea', 'diaria', 'dayria'],
  nausea_vomiting: ['বমি', 'ভমিটিং', 'ভমিট', 'vomit*', 'bomi*'],
  common_cold: ['ঠান্ডা লেগ', 'ঠান্ডা লাগ', 'ঠাণ্ডা লেগ', 'ঠাণ্ডা লাগ', 'সর্দি', 'নাক পানি', 'কোল্ড লেগ', 'কোল্ড লাগ', 'caught cold', 'have cold', 'has cold', 'got cold', 'runny nose', 'running nose', 'nose running',
    'thanda leg*', 'thanda lag*', 'sordi*', 'shordi*', 'nak pani'],
  cough: ['কাশি', 'কাশ$', 'কাশছ', 'cough*', 'kashi*', 'kash', 'kasi', 'khashi'],
  bronchial_asthma: ['শ্বাস কষ্ট', 'শ্বাসকষ্ট', 'নিঃশ্বাস কষ্ট', 'নিশ্বাস কষ্ট', 'হাঁপানি', 'হাপানি', 'shash koshto', 'shash kosto', 'shas kosto', 'shash nite kosto', 'nishash kosto', 'hapani'],
  constipation: ['পায়খানা কষা', 'পায়খানা হচ্ছে না', 'পায়খানা হয় না', 'paykhana kosha', 'paykhana hoy na', 'paykhana hocche na'],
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
  'আঘাত', 'চোট', 'অ্যাক্সিডেন্ট', 'এক্সিডেন্ট', 'দুর্ঘটনা', 'মাথা ফেটে গেছে', 'পড়ে ব্যথা', 'পড়ে গেছে', 'পড়ে গিয়ে', 'পড়ে গেছি', 'accident*', 'injur*', 'head hit', 'hit head', 'i fell', 'he fell', 'she fell', 'fell down', 'fell from', 'aghat', 'agat',
  'pore giye', 'pore geche', 'pore gese', 'pore gechi',
  'গর্ভ', 'প্রেগন্যান্ট', 'প্রেগনেন্ট', 'পেটের বাচ্চা', 'pregnan*', 'gorbhoboti', 'gorvoboti', 'peter baccha',
  'বিষ খা', 'বিষ খে', 'বেশি খেয়ে ফেল', 'ওভারডোজ', 'overdose', 'too many tablet*', 'too many pill*', 'poison*', 'swallowed', 'bish khe*', 'beshi kheye',
]);
export const isBeyondVeda = (text) => readings(text).some((words) => BEYOND.some((pattern) => findIn(words, pattern) >= 0));

/* ---------- a complaint Veda has nothing for ---------- */
/* Words that make a sentence a health complaint. When no condition, guide or screen was meant, the app then says
   that Veda has nothing on it and where to turn, instead of "I didn't get that", which only makes people repeat it. */
const HEALTH = patterns(['ব্যথা', 'ব্যাথা', 'বেদনা', 'পেইন', 'রোগ', 'অসুখ', 'অসুস্থ', 'জ্বালা', 'জ্বল', 'ফুলে', 'ফোলা', 'রক্ত', 'কামড়', 'বিষ', 'প্রেসার', 'প্রেশার', 'ডায়াবেটিস', 'সুগার', 'দাঁত', 'চোখ', 'কান$', 'কানে$',
  'চুলকা', 'ঘা$', 'ইনফেকশন', 'অ্যালার্জি', 'এলার্জি', 'শ্বাস', 'হার্ট', 'কিডনি', 'লিভার', 'গর্ভ', 'প্রেগন্যান্ট', 'মাসিক', 'দুর্বল', 'কাঁপ', 'ঘাম', 'ব্রণ', 'আঘাত', 'মচক', 'ফোসকা', 'পক্স', 'টিউমার', 'ক্যান্সার',
  'pain', 'hurts', 'hurting', 'disease', 'infection', 'allergy', 'pressure', 'diabetes', 'sugar', 'tooth', 'toothache', 'teeth', 'eye', 'eyes', 'ear', 'bite', 'bit me', 'bit my', 'bit him', 'bit her', 'bitten', 'poison*', 'swollen', 'swelling',
  'bleeding', 'breathe', 'breathing', 'pregnan*', 'period', 'weak', 'weakness', 'rash', 'injury', 'injured', 'sprain*', 'wound', 'itch*', 'dizzy',
  'betha', 'byatha', 'batha', 'rog', 'oshukh', 'osukh', 'jala', 'kamor', 'bish', 'pressure', 'presar', 'dat betha', 'date betha', 'dat byatha', 'date byatha', 'dater', 'chokh', 'chok', 'shash', 'allergy', 'elarji', 'durbol']);
/** Whether these words are about being unwell, whatever with. */
export const isAComplaint = (text) => readings(text).some((words) => HEALTH.some((pattern) => findIn(words, pattern) >= 0));
