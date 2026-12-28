/* What a person meant, given where in the app they are: one plain answer for speech and for a typed command alike,
   so the two never follow different rules. VoiceContext carries the answer out. No React, so it can be tested with
   every phrase anyone has been heard to say.

   Two ways of understanding work together. The first knows what Veda is for: a complaint, an injury, a call for
   help, a hospital, a doctor, an age. The second knows nothing of that and works on every screen alike: whatever is
   on the screen can be named and is tapped, a box can be named and is written in, and a screen can be scrolled,
   read aloud and left (controls.js). So the person is never held to the words the app suggests.

   understand(text, where) → { kind, … }. `where`: { path, search, asked, added, guides, screen }
     path, search   the screen the person is on
     asked          a question the app is waiting on: 'logout', 'language', 'age' (a child or an adult?),
                    'tap' (really tap this?) or 'write' (what goes into this box?)
     added, guides  the conditions and first-aid guides the clinic put in
     screen         what is on the screen now: { controls, fields, lines, sheet } (screen.js) */
import { conditionDatabase } from '../../data/medicalData.js';
import { DIVISIONS } from '../../data/divisions.js';
import { conditionName, findExactCondition, norm, searchConditions } from '../conditions/conditionSearch.js';
import { doctorKindSaid, hasName } from '../doctors/spoken.js';
import { ageIn, alsoNamed, callsForHelp, conditionSaid, guideNamed, isEmergency, isTemperature, screenIn } from './commands.js';
import { eitherSaid, isAComplaint, isBeyondVeda } from './complaints.js';
import { standardBangla } from './dialect.js';
import { controlByItsOwnWord, controlFor, controlSaid, controlWithin, fieldsSaid, inEnglish, intentsSaid, isAround, isSearch, ordinalSaid, switchSaid, timeIn, timeSaid, writeSaid } from './controls.js';
import { asEnglish, fold, hears, plainAnswer, terms, yesNo } from './words.js';

/** Which conversation a screen is: the app asks something different on each. */
export function placeOf({ path = '/', search = '' } = {}) {
  if (path === '/symptom-checker') {
    const params = new URLSearchParams(search);
    return params.get('id') ? (params.get('age') ? 'guidance' : 'age') : 'symptoms';
  }
  if (path === '/first-aid') return 'first-aid';
  if (/^\/first-aid\/[^/]+$/.test(path) && !/\/(library|readiness)$/.test(path)) return 'guide';
  if (path === '/nearby') return 'hospitals';
  if (path.startsWith('/nearby/')) return 'hospital';
  if (path === '/teleconsultation') return 'doctors';
  if (path === '/body-map') return 'body';
  return 'menu';
}

/* ---------- words for the voice itself ---------- */
/* Said alone, or nearly: "শ্বাস বন্ধ করে দিয়েছে" is not a wish to turn the voice off. */
const STOP = hears(['stop', 'be quiet', 'shut up', 'silent', 'silence', 'voice off', 'turn off voice', 'stop voice', 'stop listening', 'disable voice',
  'বন্ধ কর', 'বন্ধ হও', 'ভয়েস বন্ধ', 'ভয়েস অফ', 'থাম$', 'থামো', 'থামুন', 'চুপ', 'সাইলেন্ট', 'স্টপ', 'bondho', 'thamo', 'thamun', 'chup']);
/* Said about the voice itself, so it holds in a sentence of any length: "এখন আর শোনার দরকার নাই, মাইকটা বন্ধ করে দাও". */
const STOP_VOICE = hears(['stop listening', 'stop the voice', 'turn off the voice', 'turn off voice', 'turn the voice off', 'switch off the voice', 'voice off', 'turn off the mic', 'turn off mic', 'mic off', 'mute the mic',
  'ভয়েস…বন্ধ', 'ভয়েসটা…বন্ধ', 'ভয়েস…অফ', 'ভয়েসটা…অফ', 'মাইক…বন্ধ', 'মাইকটা…বন্ধ', 'মাইক…অফ', 'মাইক্রোফোন…বন্ধ', 'শোনা বন্ধ', 'শুনতে হবে না', 'শোনার দরকার নেই', 'শোনার দরকার নাই', 'আর শুনো না', 'আর শুনবে না',
  'voice bondho', 'voice ta bondho', 'mic bondho', 'mic ta bondho', 'shunte hobe na', 'sunte hobe na']);
const VOICE_ALERT = hears(['voice alert', 'voice alerts', 'ভয়েস অ্যালার্ট', 'ভয়েস এলার্ট']);
const REPEAT = hears(['repeat', '^again', 'say again', 'say that again', 'what did you say', 'আবার বল', 'আরেকবার', 'আর একবার', 'কী বললে', 'কি বললে', '^আবার', 'abar bolo', '^abar']);
const HELP = hears(['help', 'what can i say', 'what can you do', 'what do you do', 'what can i do', 'how to use', 'how do i use', 'how does this work', 'হেল্প', 'সাহায্য', 'কী করতে পার', 'কি করতে পার', 'কী কী করতে পার',
  'কি কি করতে পার', 'কী করা যায়', 'কি করা যায়', 'কী কী করা যায়', 'কি কি করা যায়', 'কী বলতে পারি', 'কি বলতে পারি', 'কী বলব', 'কি বলব', 'কীভাবে চালা', 'কিভাবে চালা', 'কীভাবে ব্যবহার', 'কিভাবে ব্যবহার', 'কীভাবে ইউজ',
  'কিভাবে ইউজ', 'কী বলা যায়', 'কি বলা যায়', 'কী কী বলা যায়', 'কি কি বলা যায়', 'কীভাবে বলব', 'কিভাবে বলব', 'কীভাবে কাজ করে', 'কিভাবে কাজ করে', 'ki bola jay', 'ki ki bola jay', 'ki bolbo', 'kivabe bolbo', 'shahajjo', 'sahajjo', 'ki korte paro', 'ki ki korte paro', 'ki kora jay', 'kivabe use', 'kibhabe use', 'kivabe chalabo', 'kibhabe chalabo', 'kivabe chalay']);
const MENU = hears(['menu', 'main menu', 'মেনু', 'মূল মেনু']);
const LOGOUT = hears(['log out', 'logout', 'sign out', 'signout', 'log off', 'লগ আউট', 'লগআউট', 'সাইন আউট', 'লগ অফ']);

const LANGUAGE = hears(['language', 'ভাষা', 'ল্যাঙ্গুয়েজ', 'bhasha', 'vasha']);
const BANGLA = hears(['bangla', 'bengali', 'banglay', 'banglate', 'বাংলা$', 'বাংলায়$', 'বাংলাতে$']);
const ENGLISH = hears(['english', 'ইংরেজি', 'ইংলিশ', 'ইংরাজি', 'ingreji', 'inglish']);
const SPEAK = hears(['speak', 'talk', 'বল', 'কথা', 'bolo', 'kotha']);
/* "app ta banglay kore dao": the app is to be put into a language, without the word "language". */
const THE_APP = hears(['app', 'অ্যাপ', 'অ্যাপটা', 'অ্যাপের', 'screen', 'স্ক্রিন']);
const BANGLA_AT = terms(['bangla', 'bengali', 'banglay', 'banglate', 'বাংলা$', 'বাংলায়$', 'বাংলাতে$']);
const ENGLISH_AT = terms(['english', 'ইংরেজি', 'ইংলিশ', 'ইংরাজি', 'ingreji', 'inglish']);
const CANNOT_AFTER = /^\S*(?: \S+){0,3} (?:না|পারি না|বুঝি না|na|not|cant|can t)(?: |$)/;

/** A language asked for: by its name when the app has just asked, or as a command ("ইংরেজিতে বলো", "change language"). */
function languageSaid(said, asked) {
  let named = ENGLISH(said) === BANGLA(said) ? '' : ENGLISH(said) ? 'en' : 'bn';
  // Both named: the one that is not refused ("বাংলা করে দাও, ইংলিশ পড়তে পারি না"). Still both, and it is no answer.
  if (ENGLISH(said) && BANGLA(said)) {
    const padded = ` ${said} `;
    const refused = { en: CANNOT_AFTER.test(padded.slice(ENGLISH_AT(said) + 1)), bn: CANNOT_AFTER.test(padded.slice(BANGLA_AT(said) + 1)) };
    if (refused.en !== refused.bn) named = refused.en ? 'bn' : 'en';
  }
  if (asked) return named ? { kind: 'language', language: named } : null;
  if (!LANGUAGE(said) && !(named && (SPEAK(said) || THE_APP(said) || said.split(' ').length <= 2))) return null; // "বাংলাদেশ মেডিকেল" is a hospital
  return named ? { kind: 'language', language: named } : { kind: 'ask-language' };
}

/* ---------- words for one screen ---------- */
const REMINDER = hears(['reminder', 'reminders', 'alarm', 'remind', 'রিমাইন্ডার', 'রিমাইন্ড', 'অ্যালার্ম', 'মনে করিয়ে', 'ওষুধ', 'ঔষধ', 'oshudh']);
const NEXT_STEP = hears(['next', 'read', 'start', 'what now', 'পরের', 'পরবর্তী', 'তারপর', 'এরপর', 'এর পর', 'পড়ো', 'পড়ুন', 'শোনাও', 'শুরু', 'porer', 'tarpor', 'erpor', 'er por']);
const PREVIOUS_STEP = hears(['previous', 'prev', 'one step back', 'back one step', 'step back', 'step before', 'আগের', 'পিছনে', 'পেছনে', 'আগের ধাপ', 'ager']); // not "back" alone: that leaves the guide, like the arrow at the top

const MAP_AT = terms(['map', 'ম্যাপ', 'মানচিত্র', 'manchitro']);
const LIST_AT = terms(['list', 'তালিকা', 'লিস্ট', 'talika']);
/* "মানচিত্র লাগবে না, তালিকাটা দেখাও", "ম্যাপ বাদ দাও", "as a list, not the map": the one that is refused. */
const REFUSED_AFTER = /^\S*(?: \S+)? (?:লাগবে না|চাই না|না$|না |নয়|বাদ|দরকার নেই|দরকার নাই|সরাও|lagbe na|na |bad dao)/;
const REFUSED_BEFORE = /(?:not|no|without|instead of|rather than|dont want|don t want)(?: the| a)? $/;
/** 'map' or 'list' when the hospital screen is asked for one of them, or null. Of the two named together, the one that is not refused, or else the later one. */
function viewSaid(said) {
  const padded = ` ${said} `;
  const places = { map: MAP_AT(said), list: LIST_AT(said) };
  const refused = (at) => REFUSED_AFTER.test(padded.slice(at + 1)) || REFUSED_BEFORE.test(padded.slice(0, at + 1));
  const named = Object.keys(places).filter((view) => places[view] >= 0);
  if (!named.length) return null;
  const wanted = named.filter((view) => !refused(places[view]));
  if (wanted.length === 1) return wanted[0];
  if (!wanted.length) return named.length === 1 ? (named[0] === 'map' ? 'list' : 'map') : null;
  return places.map > places.list ? 'map' : 'list';
}
/* On the list of hospitals, with no hospital named: the first one, which is the nearest. */
const OPEN_FIRST = hears(['call', 'phone', 'ring', 'direction', 'directions', 'first one', '^open', '^open it', 'কল', 'ফোন', 'ডিরেকশন', 'রাস্তা', 'প্রথমটা', '^প্রথম', '^খোলো', '^ওপেন করো']);
const CALL_IT = hears(['call', 'phone', 'ring', 'কল', 'ফোন', 'phone dao', 'call koro']);
const NEAR_ME = hears(['my location', 'near me', 'nearest', 'nearby', 'here', 'gps', 'close to me', 'around me', 'closest', 'নিকটবর্তী', 'নিকটে', 'সন্নিকটে', 'আমার কাছে', 'কাছের', 'কাছে…হাসপাতাল', 'কাছে…হসপিটাল', 'কাছে…ক্লিনিক', 'পাশে', 'ধারেকাছে', 'কাছে$', 'কাছাকাছি', 'আশেপাশে', 'নিকটস্থ', 'লোকেশন', 'অবস্থান', 'জিপিএস',
  'এখানে', 'amar kache', 'kacher', 'kachakachi']);
/* Words around a place's name that are not part of it: "মিরপুরের হাসপাতাল কোথায়" asks for "মিরপুরের". */
const AROUND_A_PLACE = new Set(['hospital', 'hospitals', 'clinic', 'clinics', 'a', 'an', 'in', 'at', 'the', 'of', 'to', 'find', 'show', 'me', 'my', 'i', 'where', 'is', 'are', 'area',
  'division', 'city', 'all', 'need', 'want', 'go', 'please', 'good', 'best',
  'হাসপাতাল', 'হাসপাতালে', 'হাসপাতালের', 'হাসপাতালগুলো', 'হসপিটাল', 'হসপিটালে', 'হসপিটালের', 'ক্লিনিক', 'কোথায়', 'দেখাও', 'দেখান', 'খুঁজে', 'খুঁজুন', 'খোঁজো', 'খুঁজছি', 'দাও', 'দিন',
  'এলাকার', 'এলাকা', 'এলাকায়', 'শহর', 'শহরের', 'বিভাগ', 'বিভাগের', 'জেলা', 'জেলার', 'আছে', 'কি', 'কী', 'কোন', 'সব', 'এর', 'আমি', 'আমার', 'আমাকে', 'একটা', 'একটি', 'ভালো',
  'যাব', 'যাবো', 'যেতে', 'চাই', 'নিয়ে', 'যাও', 'চলো', 'লাগবে', 'দরকার', 'haspatal', 'kothay', 'dekhao', 'elakar', 'jabo', 'chai'].map(fold));
for (const word of ['nearby', 'near', 'search', 'list', 'open', 'details', 'detail', 'location', 'phone', 'number', 'and', 'what', 'which', 'how', 'do', 'get', 'can', 'there', 'any', 'this', 'that', 'it', 'for', 'on', 'map', 'give',
  'tell', 'address', 'নিয়ারবাই', 'তে', 'গিয়ে', 'সার্চ', 'করো', 'কর', 'করে', 'লিস্ট', 'তালিকা', 'দাও', 'দিন', 'এরিয়ার', 'এরিয়া', 'এরিয়াতে', 'লোকেশন', 'ফোন', 'নাম্বার', 'নাম্বারটা', 'নম্বর', 'আর', 'টা', 'কই', 'ওপেন', 'খোলো',
  'এই', 'ওই', 'ঠিকানা', 'কোনটা', 'কোনগুলো', 'কোনটি', 'বলো', 'বলুন', 'জানাও', 'খোঁজ', 'খোঁজো', 'ম্যাপ', 'ডিটেইলস', 'আছে', 'ki', 'ase', 'ache', 'a', 'e', 'ta', 'khuje', 'dao', 'den', 'koi', 'kon', 'ar', 'list', 'dekhan', 'dekha',
  'hashpatal', 'hospital', 'ki ki', 'কোনো', 'কোনও', 'খুঁজছি', 'খুঁজব', 'খুঁজবো', 'খুঁজতে', 'চিনি', 'নিকটবর্তী', 'নিকটে', 'সন্নিকটে', 'হাসপাতালসমূহ', 'দয়া', 'অনুগ্রহ', 'অনুগ্রহপূর্বক', 'ভালো', 'বড়', 'সরকারি', 'এখনই',
  'তাড়াতাড়ি', 'urgent', 'now', 'quickly', 'some', 'government', 'sorkari', 'ekhon', 'jete']) AROUND_A_PLACE.add(fold(word));
/* What is left over after those is a name only if it is not a question or an order: "কীভাবে যাবো" is not a hospital. */
const NOT_A_NAME = hears(['কীভাবে', 'কিভাবে', 'কেমনে', 'কখন', 'কেন', 'কত', 'সেভ', 'রাখো', 'রেখে', 'বুক', 'সিরিয়াল', 'how', 'when', 'why', 'save', 'keep', 'book', 'kivabe', 'kibhabe', 'kemne', 'kokhon']);
const NEAR_WORD = new Set(['my', 'near', 'me', 'nearest', 'nearby', 'here', 'gps', 'location', 'আমার', 'কাছে', 'কাছের', 'কাছাকাছি', 'আশেপাশে', 'নিকটস্থ', 'লোকেশন', 'অবস্থান', 'জিপিএস', 'এখানে', 'amar', 'kache', 'kacher',
  'kachakachi'].map(fold));
const DIVISION_ENDINGS = ['', 'র', 'য়', 'তে', 'ে', 'ের'].map(fold);

/** A place asked for on the hospitals screen: near the person, a whole division, or words to look for among the names.
    `sure`: a hospital was plainly asked for ("… মেডিকেল"), so the words are a name even when Veda does not know it yet. */
function hospitalsSaid(text, sure) {
  const said = fold(text);
  // The words are kept as they were said: only the comparison is folded, and a name is searched by its own letters.
  const nearWord = (word) => NEAR_WORD.has(word) || (/[\u0980-\u09ff]/.test(word) && [...NEAR_WORD].some((near) => near.length >= 4 && word.startsWith(near)));
  const words = norm(text).replace(/[^\p{L}\p{M}\d]+/gu, ' ').trim().split(' ').filter((word) => word && !AROUND_A_PLACE.has(fold(word)) && !nearWord(fold(word)) && !isAround(fold(word)));
  // "Near me" only when no place is named with it: "ঢাকা মেডিকেলের লোকেশন" asks for Dhaka Medical.
  if (NEAR_ME(said) && (!words.length || !sure)) return { kind: 'hospital-near' };
  if (!words.length || NOT_A_NAME(fold(words.join(' ')))) return NEAR_ME(said) ? { kind: 'hospital-near' } : null;
  const one = fold(words.join(' '));
  const division = DIVISIONS.find((d) => [d.bn, d.en, ...d.names].some((name) => DIVISION_ENDINGS.some((ending) => one === fold(name) + ending)));
  return division ? { kind: 'hospital-division', division: division.id } : { kind: 'hospital-place', words: words.join(' '), sure };
}

const BOOK = hears(['book', 'booking', 'বুক$', 'বুক কর', 'বুকিং', 'সিরিয়াল', 'book koro', 'buk koro']);
const SHOW_ALL = hears(['all', 'all doctors', 'সব', 'সবাই', 'সব ডাক্তার', 'shob']);

/* The areas of the body map (bodyAreas.js), by the words for the parts inside each. Short Bangla words are whole
   words: "পা" is not in "পানি". */
const AREAS = [
  ['head', ['head', 'face', 'eye', 'eyes', 'ear', 'ears', 'nose', 'mouth', 'tooth', 'teeth', 'মাথা', 'কপাল', 'মুখ$', 'মুখে$', 'মুখের$', 'চোখ', 'কান$', 'কানে$', 'নাক$', 'নাকে$', 'দাঁত', 'জিহ্বা', 'জিভ', 'matha']],
  ['neck', ['neck', 'throat', 'গলা', 'ঘাড়', 'gola']],
  ['chest', ['chest', 'heart', 'lung', 'lungs', 'বুক$', 'বুকে$', 'বুকের$', 'ফুসফুস', 'buk']],
  ['stomach', ['stomach', 'abdomen', 'belly', 'tummy', 'পেট', 'তলপেট', 'নাভি', 'pet', 'pete']],
  ['back', ['back', 'spine', 'waist', 'পিঠ', 'কোমর', 'মেরুদণ্ড', 'pith', 'komor']],
  ['skin', ['skin', 'ত্বক', 'চামড়া', 'চর্ম', 'স্কিন']],
  ['limbs', ['limb', 'limbs', 'arm', 'arms', 'hand', 'hands', 'leg', 'legs', 'foot', 'feet', 'knee', 'knees', 'হাত$', 'হাতে$', 'হাতের$', 'পা$', 'পায়ে$', 'পায়ের$', 'হাঁটু', 'কনুই', 'কাঁধ',
    'গোড়ালি', 'আঙুল', 'hat', 'pa', 'hatu']],
].map(([id, words]) => [id, hears(words)]);
/** The body area these words name (an id from bodyAreas.js), or null. */
export const areaSaid = (text) => { const said = fold(text); return AREAS.find(([, has]) => has(said))?.[0] || null; };
const GO_ON = hears(['continue', 'show', 'go', 'দেখাও', 'দেখান', 'এগিয়ে', 'চলো', 'চলুন', 'dekhao']);

/* ---------- what a hand does to any screen ---------- */
const VOICE = hears(['voice', 'ভয়েস']);
const CLOSE = hears(['close', 'ক্লোজ', 'বন্ধ কর', 'সরাও', 'কেটে দাও']);
/* Said as an order, these hold inside a sentence too ("আমি চোখে কম দেখি, পাতাটা পড়ে শোনাও"). The single words below them
   only when little else was said: "ব্যাক পেইন" is a back pain and "কোমরের নিচে ব্যথা" is no wish to scroll. */
const BACK = hears(['go back', 'take me back', 'back to the previous', 'previous screen', 'previous page', 'ফিরে যাও', 'ফিরে যান', 'ফিরে চলো', 'ফিরে যাব', 'পিছনে যাও', 'পিছনে যান', 'পেছনে যাও', 'পেছনে যান', 'পিছে যাও',
  'আগের পেজ', 'আগের পাতা', 'আগের স্ক্রিন', 'ব্যাক কর', 'ব্যাক যাও', 'ব্যাক এ', 'ব্যাক বাটন', 'ব্যাক দাও', 'fire jao', 'fire jabo', 'pichone jao', 'back jao', 'back koro', 'ager page', 'ager pata']);
/* On a first-aid guide "আগের" is the step before, but not with one of these: "আগের তালিকায় নিয়ে যান" leaves the guide. */
const A_SCREEN = hears(['list', 'page', 'screen', 'তালিকা', 'লিস্ট', 'পাতা', 'পেজ', 'স্ক্রিন', 'জায়গা', 'talika', 'pata']);
const BACK_WORD = hears(['back', 'ব্যাক', 'পিছনে', 'পেছনে']);
const TO_TOP = hears(['top', 'একদম উপরে', 'একদম ওপরে', 'সবার উপরে', 'শুরুতে']);
const TO_BOTTOM = hears(['bottom', 'একদম নিচে', 'একদম নীচে', 'সবার নিচে', 'শেষে']);
const DOWN = hears(['scroll down', 'go down', 'move down', 'নিচে যাও', 'নিচে যান', 'নিচে নামো', 'নিচে নামাও', 'নিচে নাম', 'নিচের দিকে যাও', 'নীচে যাও', 'স্ক্রল ডাউন', 'স্ক্রল কর', 'আরও দেখাও', 'আরো দেখাও', 'niche jao',
  'niche namo', 'niche namao', 'scroll koro']);
const DOWN_WORD = hears(['scroll', 'down', 'নিচে', 'নীচে', 'স্ক্রল', 'niche']);
const UP = hears(['scroll up', 'go up', 'move up', 'উপরে যাও', 'উপরে ওঠো', 'উপরে উঠো', 'উপরে তোলো', 'ওপরে যাও', 'স্ক্রল আপ', 'upore jao']);
const UP_WORD = hears(['up', 'উপরে', 'ওপরে', 'upore']);
const READ = hears(['what is on this', 'what s on this', 'what is written', 'what does it say', 'tell me what is', 'এই পাতায় কী', 'এই পাতায় কি', 'এই পেজে কী', 'এই পেজে কি', 'স্ক্রিনে কী', 'স্ক্রিনে কি', 'কী কী লেখা', 'কি কি লেখা', 'ki lekha', 'ki ki lekha',
  'read this', 'read it', 'read aloud', 'read out', 'read the screen', 'read the page', 'read this page', 'read to me', 'read for me', 'read me', 'পড়ে শোনাও', 'পড়ে শোনান', 'পড়ে শুনাও', 'পড়ে দাও',
  'রিড করে', 'রিড কর', 'কী লেখা আছে', 'কি লেখা আছে', 'pore shonao', 'pore sunao', 'pore dao']);
const READ_WORD = hears(['read', 'পড়ো', 'পড়ুন', 'শোনাও', 'কী লেখা', 'কি লেখা', 'কী আছে', 'কি আছে', 'poro']);
const READ_ON = hears(['more', 'read more', 'read on', 'আরও পড়ো', 'আরো পড়ো', '^আরও', '^আরো', 'তারপর']);
const NOTHING_ON_SCREEN = { controls: [], fields: [], lines: [], sheet: false };

/* ---------- small talk ---------- */
const GREETING = hears(['hello', 'hi', 'hey', 'salam', 'assalamu alaikum', 'হ্যালো', 'হাই$', 'হেলো', 'আসসালামু আলাইকুম', 'সালাম', 'নমস্কার', 'আদাব']);
const THANKS = hears(['thanks', 'thank you', '^thank', 'ধন্যবাদ', 'থ্যাংক ইউ', 'থ্যাংকস', 'dhonnobad']);
const UNWELL = hears(['sick', 'unwell', 'not feeling well', 'feeling bad', 'অসুস্থ', 'শরীর খারাপ', 'শরীর ভালো না', 'ভালো লাগছে না', 'খারাপ লাগছে', 'oshustho', 'osustho', 'osusto', 'oshusto', 'shorir kharap', 'sorir kharap', 'shorir valo na', 'shorir bhalo na', 'valo lagche na', 'bhalo lagche na', 'valo lagse na', 'bhalo lagse na',
  'valo lagtese na', 'kharap lagche', 'kharap lagse']);

/* ---------- a reminder, said in one sentence ---------- */
const REMIND = hears(['remind', 'reminder', 'reminders', 'alarm', 'রিমাইন্ডার', 'রিমাইন্ড', 'অ্যালার্ম', 'মনে করিয়ে', 'মনে করায়', 'mone koriye', 'mone koray']);
/* The words of such a sentence that are not what to be reminded of: "সকাল আটটায় আমাকে নাপা খাওয়ার কথা মনে করিয়ে দিও" is about নাপা. */
const AROUND_A_REMINDER = new Set(['remind', 'reminder', 'reminders', 'alarm', 'me', 'to', 'take', 'set', 'a', 'an', 'the', 'for', 'my', 'add', 'please', 'of', 'about', 'i', 'want', 'need', 'have', 'eat', 'taking', 'and', 'is', 'time',
  'medicine', 'name', 'called', 'it', 'ওষুধ', 'ওষুধের', 'ওষুধটার', 'ওষুধটা', 'নাম', 'হলো', 'হচ্ছে', 'হইলো', 'oshudh', 'oshudher', 'osudher', 'oshuder', 'nam', 'ta', 'holo', 'রিমাইন্ডার', 'রিমাইন্ডারে', 'রিমাইন্ডারটা', 'রিমাইন্ড', 'অ্যালার্ম', 'মনে', 'করিয়ে', 'করায়', 'দিও', 'দাও', 'দিন', 'দিয়ো', 'কথা', 'খাওয়ার', 'খাবার', 'খেতে', 'খাব', 'খাবো', 'হবে', 'আমাকে', 'আমার', 'একটা', 'সেট', 'করে',
  'করো', 'করুন', 'অ্যাড', 'লেখো', 'লিখো', 'টাইপ', 'এ', 'এর', 'আর', 'টাইম', 'সময়', 'জন্য', 'khawar', 'khete', 'khabo', 'hobe', 'mone', 'koriye', 'dio', 'dao', 'den', 'amake', 'ekta', 'set', 'koro', 'e', 'r', 'somoy', 'jonno',
  'likho'].map(fold));
/** What a reminder is for, from the words left when its time is taken out: "নাপা", "Napa tablet". '' when nothing is left. */
const remindedOf = (rest) => rest.split(/\s+/).map((word) => word.replace(/^[,;:।.]+|[,;:।.]+$/g, '')).filter((word) => word && !AROUND_A_REMINDER.has(fold(word)) && !AROUND_A_REMINDER.has(asEnglish(fold(word)))).join(' ')
  .replace(/(?:ের|র)$/, (ending, at, whole) => (/[\u0980-\u09ff]/.test(whole) && whole.split(' ').length === 1 && whole.length > 3 ? '' : ending));

const NOTHING = { kind: 'nothing' };

/** The whole database a person may name a condition from: Veda's own and the clinic's. */
const everyCondition = (added) => (added?.length ? [...conditionDatabase, ...added] : undefined);

/** What naming a screen asks for. Some screens take more than their name: "ঢাকার হাসপাতাল", "শিশু ডাক্তার". */
function screenAsked(path, text, where) {
  if (path === '/nearby') return hospitalsSaid(text, true) || (where.path === path ? { kind: 'here' } : { kind: 'screen', path });
  if (path === '/teleconsultation') {
    const kind = doctorKindSaid(text);
    if (kind) return { kind: 'doctor-kind', id: kind };
    if (where.path === path && hasName(text)) return { kind: 'doctor-name', words: text.trim() }; // "ডাক্তার ইভা", on the doctors' own screen
  }
  return where.path === path ? { kind: 'here' } : { kind: 'screen', path };
}

/**
 * A condition, with the age when that was said in the same breath ("আমার ৫ বছরের ছেলের জ্বর"). Only an age that is
 * said outright counts here: a bare number in a sentence is more often days, or a temperature.
 */
const conditionAsked = (condition, text, database) => {
  const also = alsoNamed(text, condition, database);
  return { kind: 'condition', condition, age: ageIn(text, { bare: false }), ...(also ? { also } : {}) };
};

/* Words that say a kind of thing and not which one: alone they name no line of a list ("হাসপাতাল" is not the first hospital). */
const NOT_A_LINE = new Set(['hospital', 'hospitals', 'clinic', 'doctor', 'doctors', 'dr', 'center', 'centre', 'medical', 'general', 'health', 'হাসপাতাল', 'ক্লিনিক', 'ডাক্তার', 'সেন্টার', 'মেডিকেল', 'স্বাস্থ্য',
  'কেন্দ্র', 'বিশেষজ্ঞ', 'specialist', 'list', 'তালিকা', 'কাছের', 'nearby'].map(fold));
/** A line of the list on the screen, by its own name ("কন্টিনেন্টাল হাসপাতালটা খোলো", "Dr. Nabil Hasan") or by its place ("২ নম্বরটা"): a tap, or null. */
function lineSaid(text, screen) {
  if (!screen.lines.length) return null;
  const words = inEnglish(text).split(' ');
  const tap = (line, exact) => ({ kind: 'tap', index: screen.controls.indexOf(line), exact });
  if (words.some((word) => word.length >= 3 && !NOT_A_LINE.has(word))) {
    const named = controlSaid(text, screen.lines) || controlWithin(text, screen.lines);
    // Only a name: the words must not all be ones that every line shares.
    if (named) {
      const line = screen.lines[named.index];
      const own = line.names.flatMap((name) => inEnglish(name).split(' ')).filter((word) => !NOT_A_LINE.has(word));
      if (words.some((word) => !NOT_A_LINE.has(word) && own.some((part) => part === word || controlSaid(word, [{ names: [part] }])))) return tap(line, named.exact);
    }
  }
  const nth = ordinalSaid(text);
  if (nth === null) return null;
  const line = screen.lines.at(nth);
  return line ? tap(line, true) : { kind: 'no-line' };
}

/** Where in what was said a control's name begins (as terms() counts), or -1. */
const withinAt = (text, control) => Math.max(-1, ...control.names.map((name) => terms([name])(fold(text))), ...control.names.map((name) => terms([name])(inEnglish(text))));
/* After the name of a screen: what to do once it is open. "সেটিংসে গিয়ে ভয়েস অ্যালার্ট চালু করো". */
const AND_THEN = /\s(?:গিয়ে|যেয়ে|ঢুকে|খুলে|তারপর|এরপর|then|and then|after that)\s+(.+)$/;
const MEDICINE = hears(['medicine', 'medicines', 'tablet', 'tablets', 'dose', 'syrup', 'ওষুধ', 'ঔষধ', 'অষুধ', 'মেডিসিন', 'ট্যাবলেট', 'সিরাপ', 'নাপা', 'প্যারাসিটামল', 'oshudh', 'osudh', 'napa', 'paracetamol']);
/* A yes or a no with nothing to answer: only when that is all that was said ("লেখা বড় করো" ends in a word for yes, and is not one). */
const ONLY_YES_OR_NO = new Set(['হ্যাঁ', 'হা', 'না', 'নাহ', 'জি', 'জ্বি', 'হুম', 'আচ্ছা', 'ওকে', 'ঠিক আছে', 'আচ্ছা ঠিক আছে', 'জি না', 'জি হ্যাঁ', 'না না', 'না থাক', 'yes', 'no', 'ok', 'okay', 'yeah', 'nope', 'hmm', 'ha', 'na', 'ji',
  'accha', 'thik ache'].map(fold));

const CANCELS = hears(['cancel', 'বাতিল']);
const CANCEL_WORDS = new RegExp(['ক্যান্সেল', 'ক্যানসেল', 'বাতিল', 'cancel', 'batil'].map((word) => `${fold(word)}\\S*`).join('|'), 'g');
const SAID_YES = hears(['হ্যাঁ$', 'হা$', 'জি$', 'yes', 'yeah', 'ha', 'hae', 'ji', 'ঠিক আছে', 'ok', 'okay']);
const MYSELF = hears(['myself', 'for me', 'it is me', 'its me', 'i am the patient', 'আমার নিজের', 'আমি নিজে', 'আমার জন্য', 'নিজের জন্য', 'আমিই', 'amar nijer', 'ami nije', 'amar jonno', 'nijer jonno']);
const JUST_AN_ANSWER = new Set(['হ্যাঁ', 'হা', 'না', 'নাহ', 'জি', 'জ্বি', 'হুম', 'আচ্ছা', 'ওকে', 'ঠিক', 'আছে', 'দেখি', 'বুঝেছি', 'বুঝলাম', 'থাক', 'yes', 'no', 'ok', 'okay', 'right', 'fine', 'see', 'i', 'ha', 'na', 'ji', 'accha',
  'thik', 'ache'].map(fold));
/* A question about what to do, not a wish to go somewhere: "… কাশি, সিরাপ খাবো নাকি ডাক্তার দেখাবো" is about the cough. */
const WHAT_TO_DO = hears(['নাকি', 'কী করব', 'কি করব', 'কী করা উচিত', 'কি করা উচিত', 'কী খাব', 'কি খাব', 'ki korbo', 'ki korbo', 'ki khabo', 'naki', 'what should i', 'what to do', 'should i', 'what do i do']);

/** What was meant by the words as they are. */
function meaningOf(text, where) {
  const said = fold(text);
  if (!said) return NOTHING;
  // The same words with their English ones in English letters: "স্ক্রল ডাউন করো" → "scroll down করো".
  const english = asEnglish(said);
  const has = (words) => words(said) || (english !== said && words(english));
  const place = placeOf(where);
  const database = everyCondition(where.added);
  const screen = where.screen || NOTHING_ON_SCREEN;
  const count = said.split(' ').length;
  const short = count <= 4;

  // A switch that is named is set, also by "… বন্ধ করো", which alone turns the voice off.
  const flip = switchSaid(text, screen.controls);
  if (flip) return { kind: 'switch', ...flip };
  const guide = guideNamed(text, { added: where.guides });
  // With a sheet open, "বন্ধ করো" closes the sheet: that is what the person is looking at. "রক্ত বন্ধ করো" is about the blood.
  // "ভয়েস অ্যালার্ট" is a page of the settings: "ভয়েস অ্যালার্ট অফ" is about that, not about being listened to.
  if (!guide && !VOICE_ALERT(said) && ((STOP(said) && short) || has(STOP_VOICE))) return screen.sheet && CLOSE(said) && !VOICE(said) ? { kind: 'close' } : { kind: 'stop' };
  // The call for help comes first. Words that only say how bad it is ("ইমার্জেন্সি") give way to an injury named with
  // them: its guide says what to do this minute, and when to call.
  const firstAid = place === 'first-aid' || place === 'guide';
  if (callsForHelp(text) || callsForHelp(english)) return { kind: 'emergency' };
  if (!guide && (isEmergency(text, { firstAid }) || isEmergency(english, { firstAid }))) return { kind: 'emergency' };

  // A question the app is waiting on.
  if (where.asked === 'logout') {
    const answer = plainAnswer(text);
    if (answer) return { kind: answer === 'yes' ? 'logout-yes' : 'logout-no' };
  }
  if (where.asked === 'language') {
    const language = languageSaid(said, true);
    if (language) return language;
  }
  if (where.asked === 'age') { // "a child or an adult?", after an age that could have been either
    const age = ageIn(text);
    if (age === 'adult') return { kind: 'age', age };
    if (age.startsWith('which')) return { kind: 'age-child' };
  }
  if (where.asked === 'tap') { // "really tap this?", before something that deletes, sends or ends
    const answer = plainAnswer(text);
    const namesIt = where.pending && controlSaid(text, [where.pending]);
    // "Cancel visit?" answered with "ক্যান্সেল": to cancel the visit, or to cancel this? Not guessed, asked again.
    if (where.pending?.names.some((name) => CANCELS(fold(name)))) {
      const rest = said.replace(CANCEL_WORDS, ' ').replace(/\s+/g, ' ').trim();
      if (rest !== said) return yesNo(rest) === 'no' ? { kind: 'tap-no' } : SAID_YES(rest) ? { kind: 'tap-yes' } : NOTHING;
    }
    // The button named again is a yes ("মুছে দাও"), unless a "no" was said with it.
    if (answer !== 'no' && namesIt) return { kind: 'tap-yes' };
    if (answer) return { kind: answer === 'yes' ? 'tap-yes' : 'tap-no' };
  }
  // "What goes into this box?": whatever is said next is written, unless it is a plain "no".
  if (where.asked === 'write') return yesNo(text) === 'no' && count <= 2 ? { kind: 'write-no' } : { kind: 'write', value: text.trim() };

  // Boxes named together with what to write in them: "নাম রহিম উদ্দিন", "রিমাইন্ডারে নাপা আর টাইম রাত ৯টা". Nothing those
  // words could otherwise mean is more exact.
  const named0 = fieldsSaid(text, screen.fields);
  // A search box named together with a complaint is a search for that complaint, and that is what Veda does best
  // itself: "সার্চ সিম্পটমসে ডায়রিয়া খুঁজে দাও".
  const boxes = named0?.length === 1 && named0[0].value && isSearch(screen.fields[named0[0].index]) && conditionSaid(named0[0].value, database) ? null : named0;
  const fills = (boxes || []).filter((box) => box.value);
  if (fills.length > 1) return { kind: 'fill-many', fills };
  if (fills.length === 1) return { kind: 'fill', index: fills[0].index, value: fills[0].value };
  // A form with a box for a time: a time that is said goes into it, and what else was said into the one box for words
  // ("সকাল ৮টা"; "নাপা, রাত ৯টায়"). No box needs to be named for that.
  const timeBox = screen.fields.findIndex((field) => field.type === 'time' && !field.disabled);
  const clock = timeBox >= 0 ? timeIn(text) : null;
  if (clock) {
    const what = remindedOf(clock.rest);
    const forWords = screen.fields.filter((field) => ['text', 'textarea'].includes(field.type) && !field.disabled);
    if (!what) return { kind: 'fill', index: timeBox, value: text.trim() };
    if (forWords.length === 1) return { kind: 'fill-many', fills: [{ index: screen.fields.indexOf(forWords[0]), value: what }, { index: timeBox, value: text.trim() }] };
  }

  // "লেখো …" is written down, whatever the words after it could otherwise mean ("লেখো সাথে বমিও হচ্ছে" is a note, not a wish
  // to look up vomiting). With the order at the end ("নাপা লেখো") only where there is a box to write in.
  const written = writeSaid(text);
  if (written && (screen.fields.length || /^(?:লেখো|লিখো|লিখুন|লেখক|টাইপ|type|write)/i.test(text.trim().normalize('NFC')))) return { kind: 'write', value: written };
  // A sheet is open: what it offers is what the person is looking at, so its own lines come before anything else
  // their words could mean ("হৃদরোগ" is the line of the sheet, not a new search for heart doctors behind it).
  const onSheet = screen.sheet ? controlSaid(text, screen.controls) : null;
  if (onSheet) return { kind: 'tap', ...onSheet };

  // An injury is first aid wherever it is said: on the doctors' screen "হাড় ভেঙে গেছে" is not a wish for a bone doctor.
  if (guide) return { kind: 'guide', id: guide.id };

  // What this screen asked for.
  if (place === 'age') {
    const age = ageIn(text);
    const vague = age.startsWith('which');
    // "শিশু ডাক্তার দেখাবো" asks for a doctor; "শিশু" alone answers the question.
    if (age && !(vague && screenIn(text))) return { kind: 'age', age };
    if (!age && isTemperature(text)) return { kind: 'temperature' };
    // "It is for me": the app does not see who is speaking, so it asks for the years and takes nobody for a grown-up.
    if (!age && MYSELF(said) && count <= 6) return { kind: 'age-mine' };
  }
  if (place === 'guidance' && REMINDER(said)) return { kind: 'reminder' };
  if (place === 'guide') {
    // "Previous" first: "প্রিভিয়াস স্টেপটা আবার শোনাও" has a word of "next" in it too.
    if (has(PREVIOUS_STEP)) return has(A_SCREEN) ? { kind: 'back' } : { kind: 'step', action: 'prev' };
    if (has(NEXT_STEP)) return { kind: 'step', action: 'next' };
  }
  if (place === 'first-aid') {
    const asked = guideNamed(text, { loose: true });
    if (asked) return { kind: 'guide', id: asked.id };
  }
  // A line of the list in front of the person comes before the screen's own words: "Open Continental Hospital" opens
  // that hospital, not the first of the list.
  const toHome = screenIn(text)?.path === '/'; // "the first screen" is not the first line of a list
  if (!toHome && (place === 'hospitals' || place === 'doctors')) {
    const line = lineSaid(text, screen);
    if (line) return line;
  }
  if (place === 'hospitals') {
    const view = viewSaid(said) || (english !== said ? viewSaid(english) : null);
    if (view) return { kind: 'hospital-view', view };
    if (OPEN_FIRST(said)) return { kind: 'hospital-open' };
    if (NEAR_ME(said)) return { kind: 'hospital-near' };
  }
  if (place === 'hospital' && has(CALL_IT)) return { kind: 'hospital-call' };
  if (place === 'doctors') {
    if (BOOK(said)) return { kind: 'book' };
    const kind = doctorKindSaid(text);
    if (kind) return { kind: 'doctor-kind', id: kind };
    if (SHOW_ALL(said)) return { kind: 'doctor-kind', id: '' };
  }
  if (place === 'body') {
    const area = areaSaid(text);
    if (area) return { kind: 'body-area', area };
    if (GO_ON(said) || yesNo(text) === 'yes') return { kind: 'body-continue' };
  }

  // Commands that hold everywhere.
  if (REPEAT(said)) return { kind: 'repeat' };
  if (MENU(said)) return { kind: 'menu' };
  const language = languageSaid(said, false) || (english !== said ? languageSaid(english, false) : null);
  if (language) return language;
  if (LOGOUT(said)) return { kind: 'logout' };

  // A reminder asked for in one sentence, with its time: "সকাল আটটায় আমাকে নাপা খাওয়ার কথা মনে করিয়ে দিও".
  if (has(REMIND)) {
    const when = timeIn(text);
    if (when) return { kind: 'remind', time: when.value, name: remindedOf(when.rest) };
  }

  // Pain in the chest, an injury, something swallowed: no page of Veda answers that, also not the page of what else was named.
  if (isBeyondVeda(text)) return { kind: 'not-in-veda', doctor: '', urgent: true };

  // Something named: a condition by its own name, a screen, a condition inside a sentence.
  const exact = findExactCondition(text, database);
  if (exact) return conditionAsked(exact, text, database);
  const found = conditionSaid(text, database);
  // The condition whose page is open is not asked for again by a sentence that only mentions it:
  // "এই পেজটা পড়ে শোনাও, ফিভারের জন্য কী লেখা আছে" wants the page read.
  const openNow = place === 'guidance' || place === 'age' ? new URLSearchParams(where.search || '').get('id') : '';
  const isOpen = found && openNow && (found.condition.family || found.condition.id) === openNow;
  const named = isOpen ? null : found;
  // The name of a screen, also an English one read aloud and written in Bangla letters ("মাই হেলথ"). That second
  // reading only when no condition was named: "বুক" is the chest in "বুক জ্বালা করছে", and "book" nowhere in it.
  const another = screenIn(text) || (named ? null : screenIn(inEnglish(text)));
  // Both in one sentence: the one named last is what is wanted ("জ্বর হয়েছে, ডাক্তার দেখাবো"; "ডাক্তার বলেছে ডেঙ্গু").
  // …and so is a complaint named with the place where complaints are looked up ("… সার্চ সিম্পটমসে দেখাও").
  if (named && (!another || another.weak || named.at > another.at || another.path === '/symptom-checker' || has(WHAT_TO_DO))) return conditionAsked(named.condition, text, database);

  // Something on this screen, by its name. This comes before the name of another screen: "রিমাইন্ডার যোগ করুন" is the
  // button in front of the person, not a wish to see the reminders.
  const control = controlSaid(text, screen.controls);
  if (control?.exact) return { kind: 'tap', ...control };
  // To read the screen out is an order of its own, also when the screen is named with it: "ফার্স্ট এইড স্ক্রিনটা পড়ে শোনাও".
  if (has(READ)) return { kind: 'read', more: false };
  // A box named and nothing after it: the app asks what to write. Its whole name beats part of a button's ("নোট" is
  // the box, not the "নোট সংরক্ষণ" button).
  if (boxes?.length === 1) return { kind: 'focus', index: boxes[0].index };
  if (control) return { kind: 'tap', ...control };
  // What is wanted, when the button's own name is not said: "হয়ে গেছে, এটা রেখে দাও" is the Save button. Only when the
  // screen has one button for it, or the other words say which.
  const wishes = intentsSaid(text);
  for (const wish of wishes) {
    const button = controlFor(wish, screen.controls, text);
    if (button && (button.only || button.shared > 0)) return { kind: 'tap', index: button.index, exact: false };
  }
  // A button's whole name inside a longer sentence: "ক্রিয়েট অ্যাকাউন্ট এ যাও, আমার অ্যাকাউন্ট নাই".
  const own = controlByItsOwnWord(text, screen.controls);
  if (own) return { kind: 'tap', ...own };
  // …unless another screen is named after it: "my health diary" is the diary, not the "My health" line.
  const within = controlWithin(text, screen.controls);
  if (within && (within.asked || !(another && another.path !== where.path && another.at > withinAt(text, screen.controls[within.index])))) return { kind: 'tap', index: within.index, exact: false };
  const nth = ordinalSaid(text);
  if (nth !== null && screen.lines.length && !toHome) {
    const line = screen.lines.at(nth);
    return line ? { kind: 'tap', index: screen.controls.indexOf(line), exact: true } : { kind: 'no-line' };
  }

  // A time, on a screen that offers times to choose from, and none of them is it: the person hears which there are.
  if (screen.controls.some((one) => /^\d{1,2}:\d{2}/.test(one.name)) && timeSaid(text)) return { kind: 'time-not-offered' };

  // What a hand does to any screen: go back, scroll, read. Said as an order it holds in a sentence of any length;
  // a single word of it only when little else was said. The screen that is open, named in the same breath, changes
  // nothing ("স্ক্রল ডাউন করো, বাকি সিম্পটমসগুলো দেখবো").
  const hand = (() => {
    if (has(BACK) || (short && has(BACK_WORD))) return { kind: 'back' };
    if (short && TO_TOP(said)) return { kind: 'scroll', to: 'top' };
    if (short && TO_BOTTOM(said)) return { kind: 'scroll', to: 'bottom' };
    if (has(DOWN) || (short && has(DOWN_WORD))) return { kind: 'scroll', to: 'down' };
    if (has(UP) || (short && has(UP_WORD))) return { kind: 'scroll', to: 'up' };
    if (short && READ_ON(said)) return { kind: 'read', more: true };
    if (has(READ) || (short && has(READ_WORD))) return { kind: 'read', more: false };
    if (short && screen.sheet && CLOSE(said)) return { kind: 'close' };
    return null;
  })();
  if (hand && (!another || another.path === where.path)) return hand;

  if (another) {
    // "হাসপাতালে কীভাবে যাবো": the way to a hospital, not the list of them said once more.
    if (another.path === '/nearby' && wishes.includes('directions')) return { kind: 'directions' };
    const asked = screenAsked(another.path, text, where);
    if (asked.kind !== 'screen') return asked;
    // What to do once the screen is open: to add something there ("একটা নতুন রিমাইন্ডার দিতে চাই"), or whatever was said
    // after "গিয়ে" / "then".
    if (wishes.includes('add')) return { ...asked, then: 'add' };
    // …but only when the screen was named before that word: in "সেটিংসে গিয়ে ভয়েস অ্যালার্ট খোলো" what follows it is the screen itself.
    const then = text.trim().match(AND_THEN);
    return then && another.at < fold(text.trim().slice(0, then.index)).length ? { ...asked, next: then[1] } : asked;
  }
  if (has(HELP)) return { kind: 'help' };
  // The way to a place is shown by the phone's own map, from the page of that place.
  if (wishes.includes('directions')) return { kind: 'directions' };

  // Small talk, before the search: "না" must not become a search for everything that begins with it.
  if (GREETING(said)) return { kind: 'chat', about: 'greeting' };
  if (THANKS(said)) return { kind: 'chat', about: 'thanks' };
  if (UNWELL(said)) return { kind: 'chat', about: 'unwell' };
  if (ONLY_YES_OR_NO.has(said) || (count <= 3 && yesNo(text) && said.split(' ').every((word) => JUST_AN_ANSWER.has(word)))) return { kind: 'chat', about: 'ok' };
  // Said for two conditions alike ("পেট খারাপ"): the app asks which.
  const two = eitherSaid(text);
  if (two) return { kind: 'either', options: two };
  if (isOpen) return conditionAsked(found.condition, text, database);
  if (searchConditions(text, { limit: 1, database }).length) return { kind: 'search', words: text.trim() };

  // Last of all, what only this screen can make sense of: another age, a place's name, a doctor's name.
  if (place === 'guidance') {
    const age = ageIn(text, { bare: false });
    if (age && !age.startsWith('which')) return { kind: 'age', age };
  }
  if (place === 'hospitals') {
    const where2 = hospitalsSaid(text, false);
    if (where2) return where2;
  }
  // On the reminder form a medicine that is named goes into its box: "ওষুধের নাম নাপা", "নাপা".
  if (timeBox >= 0 && has(MEDICINE)) {
    const boxesForWords = screen.fields.filter((field) => ['text', 'textarea'].includes(field.type) && !field.disabled);
    const medicine = remindedOf(text);
    if (boxesForWords.length === 1 && medicine) return { kind: 'fill', index: screen.fields.indexOf(boxesForWords[0]), value: medicine };
  }
  // A complaint Veda has nothing for, or a medicine with no complaint named: the person is told so and where to turn.
  if (has(MEDICINE)) return { kind: 'which-complaint' };
  if (isAComplaint(text)) return { kind: 'not-in-veda', doctor: doctorKindSaid(text) || doctorKindSaid(english) || '' };
  if (place === 'doctors') return { kind: 'doctor-name', words: text.trim().split(/\s+/).filter((word) => !isAround(fold(word))).join(' ') || text.trim() };
  return NOTHING;
}

/* What means that nothing was really understood, or only guessed at. */
const NOT_UNDERSTOOD = new Set(['nothing', 'search', 'doctor-name', 'hospital-place', 'chat', 'no-line', 'not-in-veda', 'which-complaint']);
/* What is written into a box, or ends the talk or calls for help, is taken from the words as they were said. */
const AS_SAID = new Set(['fill', 'fill-many', 'write', 'focus', 'stop', 'emergency', 'tap-yes', 'tap-no', 'logout-yes', 'logout-no', 'write-no']);
/**
 * What was meant: by the words as they were said, or by the same words in standard Bangla (dialect.js) when some of
 * them are regional, old-fashioned or typed in a hurry. What is dictated into a box is never rewritten.
 */
export function understand(text, where = {}) {
  const action = meaningOf(text, where);
  const plain = standardBangla(text);
  if (AS_SAID.has(action.kind) || plain === String(text || '').normalize('NFC')) return action;
  // The standard form has every word of what was said, and more of them known: "আগের সব ইতিহাস মুইছা দেন" names the
  // history either way, and only the second reading sees that it is to be deleted.
  const again = meaningOf(plain, where);
  if (action.urgent) return again.kind === 'guide' ? again : action; // never softened by the second reading, only answered better
  return AS_SAID.has(again.kind) || (NOT_UNDERSTOOD.has(again.kind) && action.kind !== 'nothing') ? action : again;
}

/* A later guess of the recogniser may stand in for the first only as one of these: a command, an answer to what the
   app asked, a first-aid guide or the call for help, where waiting for the person to say it again costs the most.
   Never a disease: that leads to medicines, and only what was most likely said may choose them. */
const FROM_A_LATER_GUESS = new Set(['stop', 'repeat', 'menu', 'help', 'language', 'ask-language', 'logout', 'logout-yes', 'logout-no', 'screen', 'age', 'age-child', 'reminder', 'step',
  'emergency', 'guide', 'hospital-view', 'hospital-open', 'hospital-near', 'hospital-division', 'book', 'doctor-kind', 'body-area', 'body-continue',
  'switch', 'tap-yes', 'tap-no', 'back', 'scroll', 'close']); // not 'read': "I cannot breathe" was once heard as "I cannot read"
/** A later guess may tap something only when it is that thing's whole name. */
const clearEnough = (action) => FROM_A_LATER_GUESS.has(action.kind) || (action.kind === 'tap' && action.exact);
const isAnAge = (action) => action.kind === 'age' && !action.age.startsWith('which') && action.age !== 'newborn';

/**
 * Of the recogniser's guesses, the one to act on: the first, unless it means nothing here and a later one is a clear
 * command or answer ("নগাও | লগ আউট", "বাজা | বাচ্চা"). Returns { text, action }.
 * An age is the exception. "সাত" (7) and "ষাট" (60) sound alike, as "fifteen" and "fifty" do, and the recogniser gives
 * both ("সাত বছর | 7 বছর | 60 বছর"). When its guesses disagree on whether the patient is a child or an adult, neither
 * is taken: { kind: 'age-unclear', child } asks which, with `child` the children's age that was heard.
 */
export function pickHeard(guesses, where) {
  const first = { text: guesses[0], action: understand(guesses[0], where) };
  if (isAnAge(first.action)) {
    const other = guesses.slice(1).map((text) => understand(text, where)).find((action) => isAnAge(action) && (action.age === 'adult') !== (first.action.age === 'adult'));
    if (other) return { text: guesses[0], action: { kind: 'age-unclear', child: first.action.age === 'adult' ? other.age : first.action.age } };
  }
  if (!NOT_UNDERSTOOD.has(first.action.kind)) return first;
  let polite = null;
  for (const text of guesses.slice(1)) {
    const action = understand(text, where);
    if (clearEnough(action)) return { text, action };
    if (!polite && action.kind === 'chat' && first.action.kind === 'nothing') polite = { text, action }; // "thank | thank you"
  }
  return polite || first;
}

/**
 * Where a command leads, as an address: a screen, a first-aid guide, or a search for a condition. Null for a command
 * that is not a place to go. `added`: the conditions the clinic put in, which are named like Veda's own.
 */
export function destinationFor(text, { added = [] } = {}) {
  const action = understand(text, { path: '/voice', added });
  if (action.kind === 'screen') return action.path;
  if (action.kind === 'guide') return `/first-aid/${action.id}`;
  if (action.kind === 'hospital-near' || action.kind === 'hospital-division' || action.kind === 'hospital-place') return '/nearby';
  if (action.kind === 'doctor-kind') return `/teleconsultation?type=${action.id}`;
  if (action.kind === 'condition') return `/symptom-checker?q=${encodeURIComponent(conditionName(action.condition, /[\u0980-\u09ff]/.test(text) ? 'bn' : 'en'))}`;
  if (action.kind === 'search') return `/symptom-checker?q=${encodeURIComponent(norm(text))}`;
  return null;
}
