/* Which map entries count as a hospital or clinic for Nearby, and how their names are tidied (no React, no data).
   The script that builds the country list and the live map search both use these rules, so the two never disagree. */
import { markOf } from './kinds.js';

const BANGLA = /[\u0980-\u09ff]/;
const LATIN_WORD = /[A-Za-z]{2}/;

/** Letters and digits only, in lower case: "Square Hospitals Ltd." and "square hospitals ltd" are the same name. */
export const plainName = (name) => String(name || '').normalize('NFC').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/* Mappers tag many things as a clinic or hospital that a sick person should not be sent to. */
const NOT_FOR_PEOPLE = /veterinar|animal|livestock|\bpet\b|\bvet\b|প্রাণী|প্রাণি|পশু|ভেটেরিনারি|ভেটেরিনারী/i;
const NOT_GENERAL_CARE = new RegExp([
  'hijama', 'cupping', 'hom(?:e|i|oe|ie)o', 'unani', 'herbal', 'ayurved', 'হোমিও', 'হিজামা', 'ইউনানী', 'ইউনানি', 'আয়ুর্বেদ', // other systems of medicine
  'beauty', 'parlou?r', 'slimming', 'cosmetic', 'laser skin', 'hair ?(care|transplant|zone|studio|removal)', '\\ba?esthetics?\\b', 'হেয়ার ?(কেয়ার|ট্রান্সপ্ল)', 'এসথেটিক', 'এস্থেটিক', 'এয়েসথেটিক', // looks, not illness
  'dent[ae]l', 'dantal', 'dentist', 'ডেন্টাল', 'দাঁতের', 'দন্ত', 'physio', 'ফিজিও', // their own kind of practice
  'pharmacy', 'pharma\\b', 'ফার্মেসি', 'ফার্মেসী', 'medicine? corner', 'medical hall', 'মেডিকেল হল', 'drug house', 'optic', 'blood bank', // shops and stores
  'information cent', 'supply chain', 'head office', // offices
  '\\bjail\\b', 'prison', 'কারাগার', // a jail's own hospital is not open to the public
].join('|').normalize('NFC'), 'i');
/* One room, ward or building of a hospital that has its own entry. Some of these words are also part of real names
   ("5 No Ward Community Clinic", "City Hospital, Block E"), so those only count when nothing says it is a place of care. */
const ALWAYS_A_PART = /\b(opd|icu|ccu|nicu|bldg|buding|main gate|gate no)\b/i;
const OFTEN_A_PART = /\b(ward|block|department|dept|outdoor|indoor|building|extension|cabin|canteen|morgue|hostel|dormitory)\b/i;
const PLACE_OF_CARE = /hospital|clinic|cent(re|er)|complex|health|হাসপাতাল|হসপিটাল|ক্লিনিক|কেন্দ্র|স্বাস্থ্য/i;

/** Mapped as a clinic by mistake, unless its name says it is one after all ("School Health Clinic"). */
const SOMETHING_ELSE = /\b(school|madrasah?|mosque|masjid|office|guest house|hotel|restaurant|shop|store|market)\b|^road\b|^(\S+ ){1,2}road( ?\(.*)?$|বিদ্যালয়|মসজিদ|মাদ্রাসা/i;
/* Named after a hospital or an upazila, and something else: "… Medical College Hospital Model Govt. Primary School", the office here
   of a hospital abroad. A nursing college is a school too, unless it is a hospital's: "… Memorial Hospital and Nursing Institute". */
const NAMED_AFTER_ONE = new RegExp('\\b(primary|high|secondary) school$|\\breferral office\\b|\\bhospital office\\b|\\boffice complex$'
  + '|(প্রাথমিক|মাধ্যমিক|উচ্চ) ?বিদ্যালয়$'.normalize('NFC'), 'i');
const NURSING_SCHOOL = /\bnursing (college|institute)( (and|&) institute)?$/i;
const A_HOSPITALS = /hospital|clinic/i;
/** A few letters typed to fill the name box: "tyu", "ghdgn". Short names in capitals are real ("BRAC", "CRP"). */
const TYPED_ANYTHING = /^[a-z]{1,5}$/;

/* One doctor's own consulting room ("Dr. Md. Rezaul Karim", "Dr Nighat Rahman Chamber"): no place to walk into when ill.
   A hospital named after a doctor ("Dr. M R Khan Shishu Hospital") says what it is, and stays. */
const A_DOCTORS_NAME = /^(prof|pro|dr|doctor)\b|^(ডাঃ|ডা\.|ডা |ডাক্তার|অধ্যাপক)/i;
const A_DOCTORS_ROOM = /ch[ae]mber|চেম্বার/i;
const SAYS_WHAT_IT_IS = /medical college|nursing|maternity|institute|foundation|diagnos|মেডিকেল কলেজ|নার্সিং/i;

/* A name that only says what kind of place it is ("Hospital", "ক্লিনিক", "Health centre") names no place. */
const ONLY_A_KIND = new RegExp('^(the )?(hospitals?|clinics?|health ?care|health cent(re|er)|diabetics?|হাসপাতাল|হসপিটাল|ক্লিনিক|স্বাস্থ্য কেন্দ্র|ডায়াবেটিস)$'.normalize('NFC'), 'i');

/* A person's name and nothing else ("Md Khayrul Islam"): somebody put themself on the map, or onto a page. The
   registry's rows are not asked this: a village clinic is often named after a person, and its row may give only that
   name ("Mst. Rahima Khatun"), which the script that builds the list then completes. */
const A_PERSONS_NAME = /^(?:(?:md|mst|mohammad|mohammed|muhammad|mosammat)\b\.?|মোঃ|মোছাঃ|মোসাঃ)\s/i;
export const isPersonsName = (name) => {
  const said = String(name || '').normalize('NFC').trim();
  return A_PERSONS_NAME.test(said) && !PLACE_OF_CARE.test(said) && !SAYS_WHAT_IT_IS.test(said);
};

/** Should a place with this name be listed? Nameless places are not: nobody could ask for them or check them. */
export function isCarePlace(name) {
  const said = String(name || '').normalize('NFC').trim();
  if (said.length < 3 || TYPED_ANYTHING.test(said) || ONLY_A_KIND.test(said)) return false;
  if (NOT_FOR_PEOPLE.test(said) || NOT_GENERAL_CARE.test(said) || ALWAYS_A_PART.test(said) || NAMED_AFTER_ONE.test(said)) return false;
  if (NURSING_SCHOOL.test(said) && !A_HOSPITALS.test(said)) return false;
  if (A_DOCTORS_ROOM.test(said) || (A_DOCTORS_NAME.test(said) && !PLACE_OF_CARE.test(said) && !SAYS_WHAT_IT_IS.test(said))) return false;
  return PLACE_OF_CARE.test(said) || !(OFTEN_A_PART.test(said) || SOMETHING_ELSE.test(said));
}

const LONG_NAME = 48;
/** What kind of place it is, written after the name by whoever copied it from a listing: "Alif General Hospital, Hospital". */
const KIND_ONLY = /^((government|general|private|children'?s|eye|specialized|medical|public) )?(hospital|clinic|medical clinic|medical laboratory|medical cent(re|er)|diagnostic cent(re|er)|health consultant|doctor|hospital department|os)$/i;
/** After the comma, more about what the place is: "Square Hospitals Limited, Diagnostic & Consultation Center, Gulshan", "…, Anowara Branch". */
const SAYS_MORE = new RegExp('\\b(diagnostics?|consultation|consultancy|patholog(y|ical)|laborator(y|ies)|branch|unit)\\b|ডায়াগন|কনসালটেশন|প্যাথলজি|শাখা|ইউনিট'.normalize('NFC'), 'i');
/**
 * Some names carry the address too: "South Point Hospital, Agrabad Access Rd, Chotopool, Chattogram".
 * A name that is long, or has two commas or more, is cut at its first comma (the second, when the first part is only
 * a few letters, as in "ICDDR, B …"), and what follows is handed back as `rest`. A short name with one comma is left
 * alone: "Sadar Hospital, Natore" needs its town. A comma inside brackets cuts nothing, and a part that says what the place is stays.
 */
export function tidyName(name) {
  const parts = String(name || '').replace(/\s+/g, ' ').split(/,(?![^()]*\))/).map((p) => p.trim()).filter(Boolean);
  const named = parts.filter((part, i) => i === 0 || !KIND_ONLY.test(part));
  const full = named.join(', ');
  if (named.length < 2 || (full.length <= LONG_NAME && named.length < 3)) return { name: full, rest: '' };
  let take = named[0].length < 8 && named.length > 2 ? 2 : 1;
  if (take < named.length && SAYS_MORE.test(named[take].normalize('NFC'))) take += 1;
  return { name: named.slice(0, take).join(', ').replace(/, \(/g, ' ('), rest: named.slice(take).join(', ') };
}

// Two letters make a word. In Bangla a vowel sign may stand between them: "হোম" is হ, a sign, ম.
const NAME_WORDS = (part) => part.split(' ').filter((w) => /\p{L}\p{M}*\p{L}/u.test(w)).length;
/**
 * "ABC Eye Hospital এবিসি চক্ষু হাসপাতাল" and "Mukti Clinic(মুক্তি ক্লিনিক)" hold one name twice. Gives each script its
 * own name when both halves are real names (two words or more); otherwise the name stays whole under the script it
 * starts in.
 */
export function splitScripts(name) {
  const full = String(name || '').replace(/\s+/g, ' ').trim();
  if (!BANGLA.test(full)) return { latin: full, bangla: '' };
  if (!LATIN_WORD.test(full)) return { latin: '', bangla: full };
  const banglaFirst = full.search(BANGLA) < full.search(/[A-Za-z]/);
  const turn = full.search(banglaFirst ? /[A-Za-z]/ : BANGLA);
  // Brackets, dashes and slashes between the two halves belong to neither name.
  const edge = /^[\s()[\]/|,;:–-]+|[\s()[\]/|,;:–-]+$/g;
  const [a, b] = [full.slice(0, turn).replace(edge, ''), full.slice(turn).replace(edge, '')];
  const oneScript = (part, bangla) => (bangla ? !LATIN_WORD.test(part) : !BANGLA.test(part));
  if (NAME_WORDS(a) >= 2 && NAME_WORDS(b) >= 2 && oneScript(a, banglaFirst) && oneScript(b, !banglaFirst)) {
    return banglaFirst ? { latin: b, bangla: a } : { latin: a, bangla: b };
  }
  return banglaFirst ? { latin: '', bangla: full } : { latin: full, bangla: '' };
}

/* The kinds of place Nearby lists. A row of the data files holds the kind's place in this list. */
export const KINDS = ['hospital', 'clinic', 'health-centre', 'community-clinic', 'diagnostic'];

const SAYS_ITS_KIND = [
  ['community-clinic', /community (clinic|health ?care)|কমিউনিটি ক্লিনিক/i],
  ['hospital', /upazill?a health complex|উপজেলা স্বাস্থ্য কমপ্লেক্স/i],
  ['health-centre', /union (health|sub)|sub[- ]?cent(re|er)|welfare cent(re|er)|dispensary|উপ-?স্বাস্থ্য কেন্দ্র|ইউনিয়ন স্বাস্থ্য|কল্যাণ কেন্দ্র/i],
  // The rooms for tests and doctors' visits that Square Hospitals Ltd. has in other parts of town, without beds. ("… (Pvt) Hospital
  // Diagnostic & Consultation Center" of one house is a hospital.)
  ['diagnostic', /(hospitals( \(?(ltd|limited|pvt)\.?\)?)+|square hospitals?),? (consult\w+ (and|&) diagnos\w+|diagnos\w+ (and|&) consult\w+) +cent(re|er)/i],
  ['hospital', /hospitals?\b(?! (road|rd|more|mor|gate|para|market|lane))|হাসপাতাল|হসপিটাল/i],
  // "ক্লিনিক্যাল" is "clinical", as in "Clinical Laboratory": a laboratory, not a clinic.
  ['clinic', /\b(poly)?clinic\b|nursing home|ক্লিনিক(?!্যাল)|নার্সিং হোম/i],
  ['diagnostic', /diagnos|patholog|laborator|imaging|ডায়াগন|ডায়গন|প্যাথলজি|ল্যাবরেটর/i],
];
/**
 * The kind of a place. Its own name says it best: "… Community Clinic" is no ordinary clinic, "… Upazila Health
 * Complex" is a hospital, "… Diagnostic Centre" is where tests are done. A name that says nothing leaves it to `tagged`,
 * the kind the map or the registry gave it.
 */
export function kindOf(name, tagged = 'hospital') {
  return statedKind(name) || (KINDS.includes(tagged) ? tagged : 'hospital');
}
/** The kind a name says outright, or null when it says none ("Green Health Limited"). */
export function statedKind(name) {
  const said = String(name || '');
  return SAYS_ITS_KIND.find(([, words]) => words.test(said))?.[0] || null;
}

/* Names typed in capitals or without any ("SUNRISE HOSPITAL", "al-amin nursing home") are written as names. Short
   words in capitals are left as they are, because most are initials ("BRB", "ENT", "UH & FWC"); these few are words. */
const SHORT_WORDS = new Set(['lab', 'pvt', 'ltd', 'new', 'al', 'eye', 'the', 'maa', 'dr', 'aid', 'ma', 'ibn', 'ray', 'ali', 'one', 'nur', 'md', 'mim', 'day', 'sun',
  'mid', 'hi', 'max', 'jam', 'ara', 'zam', 'joy', 'alo', 'dan', 'eva', 'ash', 'sea', 'das', 'taj', 'din', 'red', 'no', 'mou', 'eco', 'bio', 'rex', 'co', 'st', 'ad',
  'bin', 'abu', 'haq', 'sky', 'bay', 'raj', 'old']);
const JOINING_WORDS = new Set(['and', 'of', 'for', 'to', 'at', 'in', 'on']);
const INITIALS = new Set(['brac', 'lamb', 'birdem', 'icddr', 'nitor', 'bsmmu', 'nicvd', 'nikdu', 'nins', 'nidch', 'icmh', 'unicef', 'usaid']); // longer ones that have vowels
const LONG_WITH_NOTE = 60;
/**
 * A name as it should be shown: spaces and stray punctuation put right, capitals as in a name, and a long note in
 * brackets after a long name left off ("… General Hospital(An Enterprise of the Diabetic Association of …").
 */
export function properName(name) {
  let said = String(name || '').normalize('NFC').replace(/\s+/g, ' ').replace(/ ([,.)])/g, '$1').replace(/\( /g, '(').replace(/,(?=[^\s\d])/g, ', ')
    .replace(/^[^\p{L}\p{N}(]+/u, '').trim();
  if (said.length > LONG_WITH_NOTE) {
    const note = said.slice(12).search(/[({]| - /);
    if (note >= 0) said = said.slice(0, 12 + note);
  }
  said = said.replace(/[\s,;:&–।-]+$/u, '').replace(/([\p{L}\p{M}]{5,})\.$/u, '$1');
  const [capitals, small] = [(said.match(/[A-Z]/g) || []).length, (said.match(/[a-z]/g) || []).length];
  if ((capitals < 4 || small > 0) && (small < 4 || capitals > 0)) return said;
  const shouted = capitals > 0;
  return said.replace(/[A-Za-z]+(?:'[A-Za-z]+)?/g, (word, at) => {
    const lower = word.toLowerCase();
    if (JOINING_WORDS.has(lower)) return at === 0 ? lower[0].toUpperCase() + lower.slice(1) : lower;
    if (shouted && !SHORT_WORDS.has(lower) && (word.length <= 3 || !/[aeiouy]/.test(lower) || INITIALS.has(lower))) return word;
    return lower[0].toUpperCase() + lower.slice(1);
  });
}

/* What a hospital's own name says when it is for one kind of illness, or one kind of patient, and nobody else: the eyes, the teeth, leprosy,
   addiction, childbirth … ("Kushtia" is a district and "kushtho" is leprosy.) */
const FOR_SOME = /lepros|kush?th[oa]|কুষ্ঠ|\beyes?\b|ch[ao]kk?hu|চক্ষু|(?:^|\s)আই (?:হস|হাস|ইন|কেয়ার)|ophthal|mental|psychiatr|manos[hi]+k|manushik|মানসিক|সাইকিয়া|dental|ডেন্টাল|cancer|ক্যান্সার|ক্যানসার|addict|madok|মাদক|rehab|\bhair\b|\bskin\b|laser|লেজার|cosmetic|fertil|ফার্টিলি|\bivf\b|physio|hearing|\be\.?n\.?t\b|নাক|kidney|কিডন|dialysis|ডায়ালাইসিস|veterin|পশু|\btb\b|tubercul|যক্ষ|টিবি|বক্ষব্যাধি|chest dis|infectious|সংক্রামক|homo?eo|হোমিও|ayur[vb]ed|আয়ুর্বেদ|unani|ইউনানী|ইউনানি|\bpiles\b|পাইলস|maternity|matt?ri\s?s[ae]|মাতৃ\s?(?:সদন|সেবা|মঙ্গল)|shis?h?u\b|শিশু|\bchild/i;
/* … and what says that the others are taken too: "Cancer and General Hospital", "Modern Hospital & Kidney Centre", a medical college, an accident hospital. */
const FOR_ALL = /general|জেনারেল|medical college|মেডিকেল কলেজ|মেডিক্যাল কলেজ|multi|মাল্টি|trauma|ট্রমা|ortho?paedic|orthopedic|অর্থোপেডিক|পঙ্গু/i;
const AND_MORE = /^(.*?)(?:hospital|clinic|হাসপাতাল|হসপিটাল|ক্লিনিক)\S*\s*(?:&|and|এন্ড|এবং|ও)\s/i;
const takesAll = (name) => FOR_ALL.test(name) || !FOR_SOME.test(AND_MORE.exec(name)?.[1] ?? name);
/** Whether it is no answer to "the nearest hospital", asked by anybody with anything. */
export function onlyForSome({ name = '', name_bn: bangla = '' }) {
  const names = [name, bangla].map((one) => String(one || '').normalize('NFC')).filter(Boolean);
  return names.some((one) => FOR_SOME.test(one)) && !names.some(takesAll);
}
/* A place that says it is a hospital. Some are only called one by the map: "Health Building", "Health Fair Bangladesh". */
const SAYS_SO = /hospital|hospit|medical|has?h?patal|হাসপাতাল|হসপিটাল|হস্পিটাল|মেডিকেল|মেডিক্যাল|মেডিকাল|health complex|স্বাস্থ্য কমপ্লেক্স|trauma|ট্রমা/i;
/** Whether it may be named to anybody who asks for the nearest one: open to all, and what is listed as a hospital is one by its own name. */
export const takesAnybody = (place) => !onlyForSome(place) && (markOf(place.type) !== 'hospital' || SAYS_SO.test(`${place.name || ''} ${place.name_bn || ''}`.normalize('NFC')));
