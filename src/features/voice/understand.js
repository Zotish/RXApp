/* What a person meant, given where in the app they are: one plain answer for speech and for a typed command alike,
   so the two never follow different rules. VoiceContext carries the answer out. No React, so it can be tested with
   every phrase anyone has been heard to say.

   Two ways of understanding work together. The first knows what Veda is for: a complaint, an injury, a call for
   help, a hospital, a doctor, an age. The second knows nothing of that and works on every screen alike: whatever is
   on the screen can be named and is tapped, a box can be named and is written in, and a screen can be scrolled,
   read aloud and left (controls.js). So the person is never held to the words the app suggests.

   understand(text, where) → { kind, … }. `where`: { path, search, asked, added, guides, doctors, topic, screen, sheetTitle }
     path, search   the screen the person is on
     asked          a question the app is waiting on: 'logout', 'language', 'age' (a child or an adult?), 'tap' (really tap
                    this?), 'write' (what goes into this box?), 'time' (when to remind?) or 'gone' (which one is to go?)
     pending        what that question is about: { names } of the button, or { names, index } of the box
     added, guides  the conditions and first-aid guides the clinic put in
     doctors        the doctors Veda has, as far as they are known, so that one is found by name inside a sentence
     topic          what the last thing said was about ({ kind: 'remind' }), so "ar calcium dupur 2 tay" is one more of it
     screen         what is on the screen now: { controls, fields, lines, sheet } (screen.js)
     sheetTitle     the title of the window that is open over it: "রিমাইন্ডার সরাবেন?" waits for a yes or a no
     behind         the words of the page behind that window: which reminder it is about */
import { conditionDatabase } from '../../data/medicalData.js';
import { DIVISIONS } from '../../data/divisions.js';
import { firstAidGuides } from '../../data/firstAidGuides.js';
import { conditionName, findExactCondition, norm, searchConditions } from '../conditions/conditionSearch.js';
import { doctorKinds } from '../conditions/doctorFor.js';
import { doctorKindSaid, doctorsIn, hasName } from '../doctors/spoken.js';
import { ageIn, alsoNamed, callsForHelp, conditionSaid, guideNamed, isEmergency, isTemperature, screenIn } from './commands.js';
import { eitherSaid, isAComplaint, isBeyondVeda, needsHelpNow } from './complaints.js';
import { standardBangla } from './dialect.js';
import { controlByItsOwnWord, controlFor, controlSaid, controlWithin, fieldsSaid, inEnglish, intentsSaid, isAround, isSearch, ordinalSaid, isWordOf, saidWords, switchSaid, writeSaid } from './controls.js';
import { REMIND, TO_BE_SHOWN, addsAMedicine, isAnyMedicine, isOfAMedicine, namesAReminder, newReminderSaid, notEveryDay, reminderSaid, wantsReminder } from './reminders.js';
import { formSaid, nameAlone, nameIn, takesAName } from './forms.js';
import { stepAbout } from './steps.js';
import { dateSaid, dayAheadSaid, hourOfPart, partOfDaySaid, timeSaid, timesIn, weekdaySaid, withoutWork } from './times.js';
import { KIND_WORDS, alertsAsked, asksWhere, doctorAsked, factAsked, kinSaid, leaveAsked, namesDoctor, noteSaid, pageAsked, pageHelpAsked, personAsked, placeKindSaid, placeWishes, relationSaid, soundsOffAsked, wantsInPerson } from './wishes.js';
import { asEnglish, fold, hears, numbersToDigits, plainAnswer, terms, yesNo } from './words.js';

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
const CANNOT_BEFORE = /(?:cannot|can not|cant|can t|dont|don t|doesnt|does not|doesn t|not) (?:read|understand|speak|know|follow)(?: any| much)? $/;
const CANNOT_AFTER = /^\S*(?: \S+){0,3} (?:না|পারি না|বুঝি না|na|not|cant|can t)(?: |$)/;
/* "sob bangla kore den", "ইংলিশ করেন": made so, without the word "language" or "app". Not with a doctor or a hospital in the sentence. */
const MAKE_IT = hears(['করে দ', 'কইরা দ', 'করো$', 'করেন$', 'করুন$', 'দেখাও', 'দেখান', 'লেখা', 'সব$', 'koro', 'kore d*', 'koira d*', 'lekha*', 'sob', 'shob', 'dekhao', 'make it', 'change', 'switch']);
const ABOUT_CARE = hears(['ডাক্তার', 'হাসপাতাল', 'হসপিটাল', 'মেডিকেল', 'ক্লিনিক', 'ওষুধ', 'doctor', 'daktar*', 'hospital', 'hospitals', 'medical', 'clinic', 'medicine', 'oshudh*', 'osudh*']);
/* Both languages named: the one that something is to be done with. "ইংলিশ থেকে বাংলা করে দাও". */
const MADE = (names) => new RegExp(`(?:^| )(?:${names.map(fold).join('|')})(?: \\S+)? (?:${['কর', 'কইর', 'দেন', 'দাও', 'দেখ', 'চাই'].map(fold).join('|')}|kor|koir|den|dao|dekh|chai)`);
const BANGLA_MADE = MADE(['বাংলা', 'বাংলায়', 'বাংলাতে', 'bangla', 'banglay', 'banglate', 'bengali']);
const ENGLISH_MADE = MADE(['ইংরেজি', 'ইংরেজিতে', 'ইংলিশ', 'ইংলিশে', 'english', 'englishe', 'ingreji']);
/* Sher-e-Bangla is the name of a place and of a hospital, and no wish for a language. */
const SHERE_BANGLA = new RegExp(`(?:${['শেরে', 'শের ই', 'শেরেবাংলা'].map(fold).join('|')}|shere|sher e|sher i) (?:${fold('বাংলা')}|bangla)`, 'g');

/** A language asked for: by its name when the app has just asked, or as a command ("ইংরেজিতে বলো", "change language"). */
function languageSaid(words, asked) {
  const said = words.replace(SHERE_BANGLA, ' ');
  let named = ENGLISH(said) === BANGLA(said) ? '' : ENGLISH(said) ? 'en' : 'bn';
  // Both named: the one that is not refused ("বাংলা করে দাও, ইংলিশ পড়তে পারি না"). Still both, and it is no answer.
  if (ENGLISH(said) && BANGLA(said)) {
    const padded = ` ${said} `;
    const cannot = (at) => CANNOT_AFTER.test(padded.slice(at + 1)) || CANNOT_BEFORE.test(padded.slice(0, at + 1));
    const refused = { en: cannot(ENGLISH_AT(said)), bn: cannot(BANGLA_AT(said)) };
    if (refused.en !== refused.bn) named = refused.en ? 'bn' : 'en';
    else if (BANGLA_MADE.test(padded) !== ENGLISH_MADE.test(padded)) named = BANGLA_MADE.test(padded) ? 'bn' : 'en';
  }
  if (asked) return named ? { kind: 'language', language: named } : null;
  if (!LANGUAGE(said) && !(named && (SPEAK(said) || THE_APP(said) || said.split(' ').length <= 2 || (MAKE_IT(said) && !ABOUT_CARE(said))))) return null; // "বাংলাদেশ মেডিকেল" is a hospital
  return named ? { kind: 'language', language: named } : { kind: 'ask-language' };
}

/* ---------- words for one screen ---------- */
const REMINDER = hears(['reminder', 'reminders', 'alarm', 'remind', 'রিমাইন্ডার', 'রিমাইন্ড', 'অ্যালার্ম', 'মনে করিয়ে', 'ওষুধ', 'ঔষধ', 'oshudh']);
const NEXT_STEP = hears(['next', 'what now', 'what else', 'then what', 'পরের', 'পরবর্তী', 'তারপর', 'তারপরে', 'এরপর', 'এর পর', 'আর কী', 'আর কি', 'porer', 'tarpor', 'erpor', 'er por', 'ar ki']);
const READ_THE_STEP = hears(['read', 'start', 'পড়ো', 'পড়ুন', 'শোনাও', 'শুরু']);
const PREVIOUS_STEP = hears(['previous', 'prev', 'one step back', 'back one step', 'step back', 'step before', 'আগের', 'পিছনে', 'পেছনে', 'আগের ধাপ', 'ager']); // not "back" alone: that leaves the guide, like the arrow at the top

const MAP_AT = terms(['map', 'ম্যাপ', 'মানচিত্র', 'manchitro']);
const LIST_AT = terms(['list', 'তালিকা', 'লিস্ট', 'talika']);
/* "মানচিত্র লাগবে না, তালিকাটা দেখাও", "ম্যাপ বাদ দাও", "as a list, not the map": the one that is refused. */
const REFUSED_AFTER = /^\S*(?: \S+)? (?:লাগবে না|চাই না|না$|না |নয়|বাদ|দরকার নেই|দরকার নাই|সরাও|বুঝি না|বুঝিনা|বুঝি নাই|বুঝতেছি না|বুঝতে পারি না|পারি না|lagbe na|na |bad dao|bujhi na|bujhina|buji na|bujhte pari na)/;
const REFUSED_BEFORE = /(?:not|no|without|instead of|rather than|dont want|don t want|dont understand|don t understand|do not understand|cannot read|cant read|can t read)(?: the| a| this| these)? $/;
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
const OPEN_FIRST = hears(['call', 'phone', 'ring', 'direction', 'directions', 'first one', '^open', '^open it', 'কল$', 'কলটা', 'ফোন', 'ডিরেকশন', 'রাস্তা', 'প্রথমটা', '^প্রথম', '^খোলো', '^ওপেন করো']);
const TOP_LINE = hears(['first', 'প্রথম', 'prothom*', 'পয়লা', 'এক নম্বর', '1st']);
const CALL_IT = hears(['call', 'phone', 'ring', 'কল$', 'কলটা', 'ফোন', 'phone dao', 'call koro']);
const NEAR_ME = hears(['my location', 'near me', 'nearest', 'nearby', 'here', 'gps', 'close to me', 'around me', 'closest', 'নিকটবর্তী', 'নিকটে', 'সন্নিকটে', 'আমার কাছে', 'কাছের', 'কাছে কোন', 'কাছে কী আছে', 'কাছে কি আছে', 'কাছে…হাসপাতাল', 'কাছে…হসপিটাল', 'কাছে…ক্লিনিক', 'পাশে', 'ধারেকাছে', 'কাছে$', 'কাছাকাছি', 'আশেপাশে', 'নিকটস্থ', 'লোকেশন', 'অবস্থান', 'জিপিএস',
  'এখানে', 'amar kache', 'kacher', 'kachakachi']);
/* "amar dukan er kase kono bhala clinic ase ni": near something the person has not named by an address. Only when no other name is left in the sentence. */
const CLOSE_BY = hears(['কাছে', 'কাসে', 'পাশে', 'ধারে', 'near', 'close', 'around', 'kase', 'kache', 'kachhe', 'kachey', 'pashe', 'dhare']);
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
const NOT_A_NAME = hears(['টাকা', 'পয়সা', 'গরিব', 'নাই$', 'নেই$', 'না$', 'taka', 'poysa', 'money', 'nai', 'nei', 'na', 'নিমু', 'নিব$', 'নিবো', 'নিতে', 'nimu', 'nibo', 'nite', 'কীভাবে', 'কিভাবে', 'কেমনে', 'কখন', 'কেন', 'কত', 'সেভ', 'রাখো', 'রেখে', 'বুক', 'সিরিয়াল', 'how', 'when', 'why', 'save', 'keep', 'book', 'kivabe', 'kibhabe', 'kemne', 'kokhon']);
for (const word of ['কোনবায়', 'কোনবায', 'কোনহানে', 'কোনখানে', 'কোনানে', 'কাসে', 'কোনো', 'থাকলে', 'ওখানকার', 'এখানকার', 'সেখানকার', 'থাকি', 'আপনি', 'আপনারা', 'দেখাচ্ছেন', 'দেখাইতেছেন', 'একটু', 'লাগব', 'নি', 'টাইম', 'সময়', 'যামু', 'যাইতাম', 'যাইব', 'হবে', 'হইব', 'পাব', 'পামু', 'পাওয়া', 'যায়', 'আপা', 'ভাই', 'তো', 'ধারে', 'জন্য', 'দিকে', 'থেকে', 'বাড়ির',
  'বাসার', 'দোকানের', 'আমগো', 'আমাদের', 'সবচেয়ে', 'সবচাইতে', 'যেইটা', 'যেটা', 'ওইটা', 'ওইখানে', 'মেলা', 'দূর', 'দূরে', 'আরেকটা', 'konbay', 'konkhane', 'konhane', 'kase', 'kono', 'bhala', 'bhalo', 'valo', 'vala', 'thakle', 'plz', 'pls', 'one', 'ekta', 'ekti', 'ektu', 'taratari', 'dorkar', 'lagbe', 'er', 'r', 'ni', 'time', 'jamu', 'jaitam', 'jaite', 'hobe', 'pabo', 'paoa',
  'jay', 'apa', 'bhai', 'vai', 'to', 'ashe', 'pashe', 'asepase', 'ashepashe', 'jonno', 'dike', 'theke', 'barir', 'basar', 'dukan', 'dokan', 'amader', 'amgo', 'from', 'home', 'house', 'live', 'staying', 'open', 'by', 'am', 'has', 'have', 'which', 'does', 'only', 'not']) AROUND_A_PLACE.add(fold(word));
/* What somebody has is no name of a place: "জ্বর, হাসপাতাল কই". */
for (const word of ['জ্বর', 'কাশি', 'ব্যথা', 'বমি', 'পায়খানা', 'পাতলা', 'ডায়রিয়া', 'ডেঙ্গু', 'jor', 'jwor', 'jhor', 'fever', 'cough', 'pain', 'betha', 'batha', 'bomi', 'dengue', 'diarrhoea', 'diarrhea',
  'পেট', 'পেটে', 'মাথা', 'মাথায়', 'বুক', 'বুকে', 'গলা', 'গলায়', 'কোমর', 'কোমরে', 'হাত', 'হাতে', 'পায়ে', 'pet', 'pete', 'matha', 'gola', 'komor', 'stomach', 'head', 'শিশুর', 'শিশুটার', 'shishur']) AROUND_A_PLACE.add(fold(word));
/* Who it is for, and that somebody is ill, is no name of a place either: "my child is sick which hospital". */
for (const word of ['বাচ্চা', 'বাচ্চার', 'বাচ্চাটার', 'বাচ্চারে', 'বাচ্চাটারে', 'পোলার', 'পোলাডার', 'ছেলের', 'মেয়ের', 'মায়ের', 'আম্মার', 'আব্বার', 'বাবার', 'রোগী', 'রোগীর', 'অসুস্থ', 'অসুখ', 'child', 'baby', 'son', 'daughter', 'mother', 'father', 'wife', 'husband', 'sick', 'ill', 'patient', 'bacchar', 'baccha', 'cheler', 'meyer', 'mayer', 'ammar', 'abbar', 'babar', 'rogi', 'rogir', 'osustho', 'oshustho']) AROUND_A_PLACE.add(fold(word));
for (const word of ['গুলা', 'গুলো', 'গুলি', 'gula', 'gulo', 'guli', 'gulan', 'আছেনি', 'আছনি', 'আছেনা', 'কল', 'call', 'দেন', 'দেও', 'দে', 'দিয়েন', 'লাগান', 'লাগাও', 'বাইর', 'বের', 'কইরা', 'daw', 'dew', 'deo', 'diyen', 'thikana', 'তো', 'ভাই', 'ওইটার', 'এইটার', 'ওটার', 'এটার', 'oitar', 'eitar',
  'please', 'কাইন্ডলি', 'kindly', 'তার', 'ওর', 'ওদের', 'তাদের', 'oder', 'tader', 'রাখেন', 'রাখো', 'রাখ', 'এইখানে', 'এইহানে', 'ekhane', 'eikhane', 'rakho', 'rakhen', 'rakh', 'save', 'keep', 'সেভ']) AROUND_A_PLACE.add(fold(word));
/* "হাসপাতালডার", "clinicta": the word for the place with any ending. */
const A_PLACE_WORD = new RegExp(`^(?:${['হাসপাতাল', 'হসপিটাল', 'হাসপাতল', 'ক্লিনিক'].map(fold).join('|')}|hospital|haspatal|hashpatal|clinic|klinik)`);
const NEAR_WORD = new Set(['my', 'near', 'me', 'nearest', 'nearby', 'here', 'gps', 'location', 'আমার', 'কাছে', 'কাছের', 'কাছাকাছি', 'আশেপাশে', 'নিকটস্থ', 'লোকেশন', 'অবস্থান', 'জিপিএস', 'এখানে', 'amar', 'kache', 'kacher',
  'kachakachi'].map(fold));
/* Near the person, and not at a place that is called something: only then a name that Veda does not know is no reason to look elsewhere. */
const CLOSE_TO = hears(['কাছে', 'কাছের', 'কাসে', 'কাছাকাছি', 'আশেপাশে', 'পাশে', 'ধারে', 'নিকট', 'near', 'nearby', 'nearest', 'closest', 'kache', 'kacher', 'kase', 'kachakachi', 'pashe']);
/* "কাছে কোনো ক্লিনিক আছেনি, পেটের বিষে খাড়াইতে পারতাছি না": a place near the person, asked for with what is wrong. Not "ডাক্তারের কাছে যাব". */
const TO_THE_DOCTOR = new RegExp(`(?:${['ডাক্তার', 'ডাক্তর', 'ডক্টর'].map(fold).join('|')})\\S* ${fold('কাছে')}|(?:doctor|daktar)\\S*(?: er)? ka(?:s|c|ch)?h?e(?= |$)`, 'g');
const PLACE_TO_GO = hears(['হাসপাতাল', 'হসপিটাল', 'হাসপাতল', 'ক্লিনিক', 'মেডিকেল', 'মেডিক্যাল', 'hospital', 'hospitals', 'clinic', 'clinics', 'medical', 'haspatal*', 'hashpatal*', 'klinik*']);
const IS_THERE_ONE = hears(['আছে', 'আসে$', 'আছেনি', 'কই$', 'কোথায়', 'কোনটা', 'কোন', 'দেখা', 'খুঁজ', 'লাগবে', 'লাগব$', 'চাই', 'নিয়ে যা', 'যাব', 'যামু', 'is there', 'are there', 'where', 'which', 'show', 'find', 'any', 'need', 'ache', 'ase', 'koi', 'kothay', 'konta', 'kon', 'dekha*', 'khuj*', 'lagbe', 'lagbo',
  'chai', 'jabo', 'jamu']);
const asksForAPlace = (said) => WHERE_A_HOSPITAL(said) || (PLACE_TO_GO(said) && IS_THERE_ONE(said) && CLOSE_TO(said.replace(TO_THE_DOCTOR, ' ')));
/* "আমি যে ইবনে সিনায় দেখাই ওইটার ফোন নাম্বারটা": the name stands in the story. */
const OF_THE_STORY = new RegExp(`(?:^|\\s)(?:${['যে', 'যেই', 'যেখানে'].map(fold).join('|')}|je|jei) (.+?) (?:${['দেখাই', 'দেখাইছি', 'দেখাইছিলাম', 'দেখাইতাম', 'যাই', 'গেছিলাম', 'গেছি', 'ভর্তি ছিলাম', 'ভর্তি আছি', 'চিকিৎসা নেই', 'চিকিৎসা নিই', 'চিকিৎসা করাই'].map(fold).join('|')}|dekhai|dekhaisi|dekhaisilam|jai|gesilam|gechilam|vorti)(?= |$)`);
const NAME_END = new RegExp(`(?:${['য়', 'তে', 'এ', 'ে'].map(fold).join('|')})$`);
/** The hospital whose number, address or way is asked for, from any screen: { kind: 'hospital-place', … } or null. Only a name Veda has is one (deeds.js). */
function placeAsked(text) {
  const said = fold(text);
  if (!ITS_NUMBER(said) && !WHERE_IT_IS(said)) return null;
  const story = OF_THE_STORY.exec(said)?.[1];
  if (story && story.split(' ').length <= 5) return { kind: 'hospital-place', words: story.replace(NAME_END, ''), sure: true };
  const place = hospitalsSaid(text, false);
  return place?.kind === 'hospital-place' && place.words.split(' ').length <= 5 ? { ...place, sure: PLACE_TO_GO(said) && !SOMEBODYS(said) } : null;
}
const SOMEBODYS = hears(['আমার', 'আমাদের', 'তার', 'ওনার', 'উনার', 'ডাক্তার', 'my', 'his', 'her', 'their', 'amar', 'tar', 'onar', 'doctor', 'daktar*']);
/* "ctg medical er emergency number": what is urgent there is only the number that is asked for. */
const URGENT_WORD = new RegExp(`^(?:${['ইমারজেন্সি', 'ইমার্জেন্সি', 'এমারজেন্সি', 'এমার্জেন্সি', 'জরুরি', 'বিভাগ'].map(fold).join('|')}|emergency|joruri|jaruri)`);
/* "আমার শিশুর জ্বর, হাসপাতাল কই": which hospital, and not what the fever needs. */
const WHERE_A_HOSPITAL = hears(['হাসপাতাল কই$', 'হাসপাতাল কোথায়', 'হাসপাতাল কোনটা', 'কোন হাসপাতাল', 'হসপিটাল কই$', 'হসপিটাল কোথায়', 'হসপিটাল কোনটা', 'কোন হসপিটাল', 'hospital koi', 'hospital kothay', 'hospital konta', 'kon hospital', 'which hospital', 'where is the hospital', 'where is a hospital', 'where is hospital']);
const ITS_NUMBER = hears(['নাম্বার', 'নম্বর', 'ফোন', 'কল$', 'number', 'phone', 'call', 'nambar*', 'nomber*', 'nombor*', 'numbar*', 'fon']);
const A_CLINIC = hears(['ক্লিনিক', 'clinic*', 'klinik*']);
/** The places near the person. `call`: a number is wanted with it; `clinic`: a clinic will do. */
const nearBy = (text) => { const said = fold(text); return { kind: 'hospital-near', ...(ITS_NUMBER(said) ? { call: true } : {}), ...(A_CLINIC(said) ? { clinic: true } : {}) }; };
/* "ওইটার লোকেশনটা দেখাও": of the one the list begins with, which the app has just named. */
const THAT_ONE = hears(['ওইটার', 'ওটার', 'এইটার', 'এটার', 'সেটার', 'সেইটার', 'oitar', 'otar', 'eitar', 'etar', 'setar', 'its', 'of that', 'that one']);
const WHERE_IT_IS = hears(['লোকেশন', 'ঠিকানা', 'কোথায়', 'কই$', 'রাস্তা', 'location', 'address', 'where', 'kothay', 'koi', 'thikana', 'rasta']);
/* "কাছে চোখের হাসপাতাল আছে", "eye hospital near me": a place for one kind of illness, or of patient. The first word is what the list is searched
   by; searchNames.js knows it by its other names too. */
const FOR_ONE_KIND = [['চক্ষু', 'চোখের|চক্ষু|আই|eye|chokher|chokkhu|chokhu'], ['ডেন্টাল', 'দাঁতের|ডেন্টাল|ডেন্টিস্ট|দন্ত|dental|dentist|dater|daater'], ['শিশু', 'শিশু|শিশুদের|বাচ্চাদের|বাচ্চার|shishu|shisu|bacchader|bacchar|children|childrens|child'],
  ['মাতৃসদন', 'মাতৃসদন|মাতৃমঙ্গল|ম্যাটারনিটি|matrisadan|matrisodon|maternity'], ['কিডনি', 'কিডনি|কিডনির|ডায়ালাইসিস|kidney|kidnir|dialysis'], ['হার্ট', 'হার্ট|হার্টের|হৃদরোগ|হৃদরোগের|heart|harter|cardiac'],
  ['ক্যান্সার', 'ক্যান্সার|ক্যান্সারের|ক্যানসার|cancer'], ['মানসিক', 'মানসিক|মেন্টাল|mental|psychiatric|manosik'], ['ডায়াবেটিক', 'ডায়াবেটিস|ডায়াবেটিসের|ডায়াবেটিক|diabetes|diabetic'],
  ['পঙ্গু', 'পঙ্গু|হাড়ের|অর্থোপেডিক|ponggu|pongu|orthopedic|orthopaedic|harer'], ['যক্ষ্মা', 'যক্ষ্মা|যক্ষা|যক্ষ্মার|যক্ষার|টিবি|tb'], ['বার্ন', 'বার্ন|পোড়ার|burn'],
].map(([search, words]) => [search, new RegExp(`(?:^| )(?:${words.split('|').map(fold).join('|')}) (?:${['হাসপাতাল', 'হসপিটাল', 'হাসপাতল', 'ক্লিনিক'].map(fold).join('|')}|hospital|haspatal|hashpatal|clinic|klinik)`)]);
const specialSaid = (said) => FOR_ONE_KIND.find(([, asked]) => asked.test(said))?.[0] || '';
const DIVISION_ENDINGS = ['', 'র', 'য়', 'তে', 'ে', 'ের'].map(fold);

/** A place asked for on the hospitals screen: near the person, a whole division, or words to look for among the names.
    `sure`: a hospital was plainly asked for ("… মেডিকেল"), so the words are a name even when Veda does not know it yet. */
function hospitalsSaid(text, sure, { ofKind = false } = {}) {
  const said = fold(text);

  // The words are kept as they were said: only the comparison is folded, and a name is searched by its own letters.
  const nearWord = (word) => NEAR_WORD.has(word) || (/[\u0980-\u09ff]/.test(word) && [...NEAR_WORD].some((near) => near.length >= 4 && word.startsWith(near)));
  const words = norm(text).replace(/[^\p{L}\p{M}\d]+/gu, ' ').trim().split(' ').filter((word) => word && !AROUND_A_PLACE.has(fold(word)) && !A_PLACE_WORD.test(fold(word)) && !nearWord(fold(word)) && !isAround(fold(word)) && !(ofKind && KIND_WORDS(fold(word))));
  // "কাছে চোখের হাসপাতাল আছে": every one for the eyes, the nearest first. With a name or a town beside it ("ঢাকা শিশু হাসপাতাল") all of it is the name.
  const special = specialSaid(said);
  if (special && words.length <= 1) return { kind: 'hospital-place', words: special, sure: true };
  if (CLOSE_TO(said) && isAComplaint(text)) return nearBy(text);
  // "Near me" only when no place is named with it: "ঢাকা মেডিকেলের লোকেশন" asks for Dhaka Medical.
  // …and not when a whole story is told with it: "এইসব পরে দেখব, আগে বাচ্চাটারে হসপিটালে নিয়ে যাই, কাছে কোনটা আছে বলেন".
  if (NEAR_ME(said) && (!words.length || !sure || words.length > 4 || isAComplaint(text))) return nearBy(text);
  if (!words.length || NOT_A_NAME(fold(words.join(' ')))) return NEAR_ME(said) || (!words.length && CLOSE_BY(said)) ? nearBy(text) : null;
  const one = fold(words.join(' '));
  const division = DIVISIONS.find((d) => [d.bn, d.en, ...d.names].some((name) => DIVISION_ENDINGS.some((ending) => one === fold(name) + ending)));
  return division ? { kind: 'hospital-division', division: division.id } : { kind: 'hospital-place', words: words.join(' '), sure, ...(CLOSE_TO(said) ? { near: true } : {}) };
}

/* The doctor for a complaint: "find a doctor for my knee pain", "বুক ধড়ফড় করে, কার কাছে যাইতাম", "mon kharap thake.. kar sathe kotha bolbo". */
const DOCTOR_FOR = hears(['ডাক্তার খোঁজ', 'ডাক্তার খুঁজ', 'ডাক্তার বের কর', 'কোন ডাক্তার', 'কী ডাক্তার', 'কি ডাক্তার', 'কোন ডক্টর', 'কার কাছে যা', 'কার কাছে গে', 'কার সাথে কথা', 'কার লগে কথা', 'কাকে দেখা', 'কারে দেখা', 'কোন ধরনের ডাক্তার',
  'doctor for', 'find a doctor', 'find doctor', 'find me a doctor', 'which doctor', 'what doctor', 'kind of doctor', 'type of doctor', 'who should i see', 'someone to talk', 'somebody to talk', 'talk to someone', 'talk to somebody', 'who can i talk', 'kar kache ja*', 'kar kase ja*', 'kar sathe kotha', 'kar shathe kotha',
  'kon doctor', 'kon daktar', 'kon dhoroner doctor', 'ki doctor', 'kake dekha*', 'kare dekha*', 'doctor khuj*', 'daktar khuj*']);
/** The kind of doctor for the illness named, or ''. `special`: only one that not every illness starts with. */
function doctorOf(text, database, { special = false } = {}) {
  const found = conditionSaid(text, database)?.condition;
  const kind = found ? doctorKinds({ family: found.family || found.id, age: ageIn(text, { bare: false }) })[0] || '' : '';
  return special && ['medicine', 'child'].includes(kind) ? '' : kind;
}
/** The kind of doctor for the condition whose page is open, or ''. */
function doctorOfOpen(search) {
  const asked = new URLSearchParams(search || '');
  return asked.get('id') ? doctorKinds({ family: asked.get('id'), age: asked.get('age') || '' })[0] || '' : '';
}
/* On the page with the advice: what was taken has not helped, or how much of it to give. */
const NO_BETTER = hears(['কাজ হয় না', 'কাজ হয় নাই', 'কাজ হয়নি', 'কাজ হচ্ছে না', 'কাজ হইতেছে না', 'কাজ হইতাছে না', 'কাজ হইল না', 'কমে না', 'কমে নাই', 'কমে নি', 'কমেনি', 'কমছে না', 'কমতেছে না', 'কমতাছে না', 'কমল না', 'কমলো না', 'ভালো হয় না', 'ভালো হয়নি', 'ভালো হচ্ছে না',
  'ভালো হইতেছে না', 'লাভ হয় না', 'লাভ হয় নাই', 'লাভ হয়নি', 'kaj hoy na', 'kaj hoy nai', 'kaj hoyni', 'kaj hoy ni', 'kaj hocche na', 'kaj hoitese na', 'kaj hoitase na', 'kome na', 'kome nai', 'kome ni', 'komeni', 'komtese na', 'komtase na', 'komche na', 'komse na', 'valo hoy na', 'bhalo hoy na',
  'valo hocche na', 'bhalo hocche na', 'not working', 'did not work', 'didnt work', 'didn t work', 'does not work', 'doesnt work', 'doesn t work', 'no better', 'not better', 'not getting better', 'still the same', 'no relief', 'not helping', 'did not help', 'didnt help', 'didn t help']);
const OF_TODAY = hears(['আজ$', 'আজকে', 'আজকের', 'আইজ', 'বাকি', 'রিমাইন্ডার', 'today', 'left', 'missed', 'aj', 'ajke', 'aijka', 'baki', 'reminder*']);
const HOW_MUCH_OF_IT = hears(['চামচ', 'এমএল', 'এম এল', 'কতটুক', 'কত ফোঁটা', 'spoon', 'spoons', 'teaspoon', 'ml', 'chamoch', 'chamuch', 'chamos', 'kototuk*', 'how much']);
/* While a guide is open: a step that is done, and what now. */
const IS_DONE = hears(['হইছে', 'হয়েছে', 'হয়ে গেছে', 'হয়ে গেসে', 'হইয়া গেছে', 'দিছি', 'দিসি', 'দিয়েছি', 'করছি', 'করসি', 'করেছি', 'ঢালছি', 'ঢালসি', 'রাখছি', 'রাখসি', 'শেষ', 'done', 'finished', 'did it', 'did that', 'i did', 'i have', 'hoise', 'hoyeche', 'hoye geche', 'hoye gese', 'disi', 'dichi', 'diyechi', 'korsi',
  'korchi', 'korechi', 'sesh', 'shesh']);
const WHAT_NOW = hears(['এখন কী', 'এখন কি', 'এবার কী', 'এবার কি', 'এহন কী', 'এহন কি', 'অহন কী', 'অহন কি', 'what now', 'now what', 'what next', 'what do i do now', 'what should i do now', 'ekhon ki', 'akhon ki', 'ahon ki', 'ebar ki', 'er por ki', 'erpor ki', 'এরপর কী', 'এরপর কি', 'তারপর কী', 'তারপর কি']);
/* "প্রথমে যে ম্যাডাম আছে ওনারটা দেন", on the list of doctors. */
const A_DOCTOR_THERE = hears(['ম্যাডাম', 'মেডাম', 'স্যার', 'আপা', 'ডাক্তার', 'ওনার', 'উনার', 'ওনাকে', 'উনাকে', 'যিনি', 'যে$', 'জন', 'madam', 'maam', 'sir', 'doctor', 'daktar*', 'onar*', 'unar*', 'jini', 'je', 'jon*', 'one', 'person']);
/* A time that is free is asked for, and not the hours a doctor sits. */
const A_FREE_TIME = hears(['খালি', 'ফাঁকা', 'স্লট', 'টাইম পা', 'সময় পা', 'free', 'available', 'slot', 'slots', 'khali', 'faka', 'time pa*']);
/* "আমারটা না বোনেরটা", on a page about one person: whose it is is chosen on the family's page. */
const NOT_MINE = hears(['আমারটা না', 'আমারটা নয়', 'আমার না', 'আমার নয়', 'নিজেরটা না', 'আমারডা না', 'not mine', 'not me', 'not my own', 'amarta na', 'amar ta na', 'amar na']);
const ABOUT_ONE = /^\/(?:my-health|history|report|reminders|documents|follow-ups|appointments|saved)/;
/* "গত মাসে কাশির জন্য যেটা দেখছিলাম": the line of the history, and not the page once more from the beginning. */
const LOOKED_UP = hears(['দেখছিলাম', 'দেখেছিলাম', 'দেখসিলাম', 'খুঁজছিলাম', 'খুঁজেছিলাম', 'করছিলাম', 'করেছিলাম', 'আগে দেখা', 'looked up', 'looked at', 'searched', 'checked', 'dekhsilam', 'dekhchilam', 'dekhechilam', 'dekhesilam', 'khujsilam', 'khujechilam', 'korsilam', 'korechilam']);

/* "বুক ধড়ফড় করে" is a racing heart and no booking: "বুক" books only as an order, or as the last word ("এই ডাক্তার বুক"). */
const BOOKS = hears(['book', 'booking', '^বুক', 'বুক কর', 'বুক দাও$', 'বুক দেন$', 'বুক দিন$', 'বুক দিব', 'বুকিং', 'সিরিয়াল', 'অ্যাপয়েন্টমেন্ট', 'এপয়েন্টমেন্ট', 'appointment', 'serial', 'book koro', 'buk koro', 'buk kor*']);
const BOOK = (said) => BOOKS(said) || said.endsWith(` ${fold('বুক')}`);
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
const SELECT = hears(['select', 'choose', 'pick', 'tap', 'সিলেক্ট', 'বাছ', 'বেছে', 'চাপ', 'ধরো$']);
const GO_ON = hears(['continue', 'show', 'go', 'দেখাও', 'দেখান', 'এগিয়ে', 'চলো', 'চলুন', 'dekhao']);

/* ---------- what a hand does to any screen ---------- */
const VOICE = hears(['voice', 'ভয়েস']);
const CLOSE = hears(['close', 'ক্লোজ', 'বন্ধ কর', 'সরাও', 'কেটে দাও']);
/* Said as an order, these hold inside a sentence too ("আমি চোখে কম দেখি, পাতাটা পড়ে শোনাও"). The single words below them
   only when little else was said: "ব্যাক পেইন" is a back pain and "কোমরের নিচে ব্যথা" is no wish to scroll. */
const BACK = hears(['go back', 'take me back', 'back to the previous', 'previous screen', 'previous page', 'ফিরে যাও', 'ফিরে যান', 'ফিরে চলো', 'ফিরে যাব', 'পিছনে যাও', 'পিছনে যান', 'পেছনে যাও', 'পেছনে যান', 'পিছে যাও',
  'আগের জায়গা', 'ager jayga', 'ager jaygay', 'ager jaigay', 'where i was', 'আগের পেজ', 'আগের পাতা', 'আগের স্ক্রিন', 'ব্যাক কর', 'ব্যাক যাও', 'ব্যাক এ', 'ব্যাক বাটন', 'ব্যাক দাও', 'fire jao', 'fire jabo', 'pichone jao', 'back jao', 'back koro', 'ager page', 'ager pata']);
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

/* ---------- quiet hours ---------- */
const QUIET = hears(['quiet', 'silent', 'silence', 'do not disturb', 'dont disturb', 'no sound', 'নীরব', 'নিরব', 'চুপ', 'সাইলেন্ট', 'আওয়াজ কর', 'আওয়াজ না', 'শব্দ কর', 'শব্দ না', 'বিরক্ত', 'ডিস্টার্ব', 'কথা বলবা না', 'কথা বলবেন না', 'কথা বইলেন না', 'বাজবে না', 'বাজবা না', 'nirob', 'chup', 'awaj', 'shobdo', 'disturb']);
/* The same as an order to the app: "রাইত ১০টার পরে যেন আর কথা না কয়". Of a person ("রাত থেকে কথা বলে না") it is no order, and may be a stroke. */
const NOT_A_SOUND = new RegExp(`(?:${['যেন', 'jeno', 'jen'].map(fold).join('|')})(?= ).*(?:${['কথা', 'আওয়াজ', 'শব্দ', 'ডাক', 'বাজ', 'বলে', 'কয়'].map(fold).join('|')}|kotha|awaj|shobdo|bole|koy|baj).*(?:^| )(?:না|na)(?: |$)`
  + `|(?:${['কথা', 'আওয়াজ', 'শব্দ'].map(fold).join('|')}|kotha|awaj|shobdo) (?:[^ ]+ )?(?:${['বলবা', 'বলবে', 'বলবেন', 'বইলো', 'বলো', 'বোলো', 'বলিস', 'কইবা', 'কইবেন', 'কইয়ো', 'কইও', 'করবা', 'করবেন', 'কইরো', 'কোরো'].map(fold).join('|')}|bolba|bolben|bolbe|boilo|bolo|koiba|koiben|koio|korba|korben) (?:না|na)(?: |$)`
  + "|\\b(?:don t|do not|dont|not to|should not|must not|stop) (?:talk|speak|talking|speaking|make (?:a |any )?(?:sound|noise))");
const wantsQuiet = (text) => QUIET(fold(text)) || NOT_A_SOUND.test(fold(text));
/** "রাত ১১টা থেকে সকাল ৭টা পর্যন্ত চুপ থাকবেন": when the spoken alerts must be quiet, or null. With one hour only the beginning is changed. */
const UNTIL = new RegExp(`(?:^| )([^ ]+)(?: (?:${['আজান', 'নামাজ', 'ওয়াক্ত'].map(fold).join('|')}))? (?:${['পর্যন্ত', 'তক', 'অবধি', 'লাগাত'].map(fold).join('|')}|porjonto|porjontu|tok)(?= |$)|(?:^| )(?:till|until|untill) (?:the )?([^ ]+)`);
function quietSaid(text, path) {
  if (!wantsQuiet(text) && path !== '/settings/voice-alerts') return null;
  const found = timesIn(text);
  if (!found || (!found.range && !wantsQuiet(text))) return null;
  // "রাত এগারোটার পরে … ফজর পর্যন্ত": until a part of the day.
  const until = UNTIL.exec(fold(standardBangla(text)));
  return { kind: 'quiet', from: found.times[0], to: found.range ? found.times[1] : hourOfPart(until?.[1] || until?.[2] || '') };
}

/* ---------- a reminder, said in one sentence ---------- */
/** What was said about a reminder, as an action, or null. On the reminder screens a time is enough; elsewhere it has to be asked for. */
function remindSaid(text, { path, asked, topic }, database) {
  const onForm = path === '/reminders/new';
  const reminder = reminderSaid(text);
  if (asked === 'write' && !reminder.times.length && orderInstead(text, database)) return null;
  if (onForm && notEveryDay(text)) return { kind: 'answer', about: 'Weekly' };
  // "When?" was asked: what stands around the hours is no new name ("সকালে নাস্তার আগে, এই ধরো সাড়ে সাতটা").
  if (onForm && asked === 'time' && reminder.times.length && !isOfAMedicine(text) && yesNo(text) !== 'no') return { kind: 'remind', ...reminder, name: '' };
  // The answer to "what is it for?" is its name, without the words around it: "প্রেসারের বড়ির জন্য".
  if (onForm && asked === 'write' && !reminder.times.length) {
    if ((BACK(fold(text)) || leaveAsked(text) || yesNo(text) === 'no') && text.trim().split(/\s+/).length <= 4) return null; // no reminder after all: "থাক, ফিরে যাও"
    const empty = !reminder.name && (reminder.save || plainAnswer(text) === 'yes'); // "হ্যাঁ, সেভ করো" names nothing
    return { kind: 'remind', ...reminder, name: empty ? '' : reminder.name || text.trim() };
  }
  // On the page of a condition its own medicines are meant, with their own times, unless another one or a time was named.
  if (path === '/symptom-checker' && !reminder.times.length && (!reminder.name || isAnyMedicine(reminder.name))) return null;
  if (!wantsReminder(text, reminder, { onForm, named: path === '/reminders' || topic?.kind === 'remind' })) return null;
  if (notEveryDay(text)) return { kind: 'answer', about: 'Weekly' };
  return { kind: 'remind', ...reminder };
}

/* While the app waits for a name, an order is still an order ("জ্বরের ওষুধ দেখাও"), and a pain in the chest or a burnt hand is no name. */
const orderInstead = (text, database) => (TO_BE_SHOWN(fold(text)) && Boolean(screenIn(text) || conditionSaid(text, database) || doctorKindSaid(text)))
  || (!isOfAMedicine(text) && Boolean(isBeyondVeda(text) || guideNamed(text)));

/* ---------- a line of a list, taken away by its name ---------- */
/* A line of these lists opens a page with a button that asks before it removes or cancels anything. */
const TAKE_AWAY = hears(['delete', 'remove', 'cancel', 'erase', 'মুছ', 'মুইছা', 'ডিলিট', 'রিমুভ', 'বাতিল', 'ক্যান্সেল', 'ক্যানসেল', 'সরাও$', 'সরান$', 'সরিয়ে', 'সরাইয়া', 'সরায়ে', 'সরায়া', 'muche', 'muchhe', 'mucho', 'muicha', 'batil', 'sorao', 'soran', 'soriye', 'soraiya', 'delete kor*', 'cancel kor*']);
const NOT_WANTED = hears(['বাদ দ', 'বাদ দিয়া', 'লাগবে না', 'লাগব না', 'দরকার নাই', 'দরকার নেই', 'bad dao', 'bad den', 'bad diya', 'lagbe na', 'lagbo na', 'dorkar nai', 'dont need', 'don t need', 'no longer need']);
const NOT_NEEDED = new RegExp(`(?:${['লাগবে না', 'লাগব না', 'দরকার নাই', 'দরকার নেই', 'চাই না'].map(fold).join('|')}|lagbe na|lagbo na|dorkar nai|chai na)$`);
const NOT_THAT_BUT = /^\S.*?\s(?:লাগবে|লাগব|দরকার|চাই|যাব|যাবো|যামু|যাইতাম|lagbe|lagbo|dorkar|chai|jabo|jamu) (?:না|নাই|নেই|na|nai)[\s,;।]+(\S.*)$/iu;
const NOT_NEEDED_LAST = /^(.*\S)[\s,;।]+(\S+)\s+(?:লাগবে|লাগব|দরকার|চাই|lagbe|lagbo|dorkar|chai) (?:না|নাই|নেই|na|nai)[\s,;।]*$/iu;
function besideNotWanted(text) {
  const parts = NOT_NEEDED_LAST.exec(String(text || '').normalize('NFC'));
  return parts && parts[1].trim().includes(' ') && (callsForHelp(parts[2]) || screenIn(parts[2])) ? parts[1] : '';
}
/* A reminder is turned off as well: "নাপার অ্যালার্ম বন্ধ করো". Alone these words turn the voice off. */
const TURN_OFF = hears(['বন্ধ কর', 'বন্ধ কইর', 'বন্ধ দ', 'অফ কর', 'অফ কইর', 'turn off', 'switch off', 'stop', 'bondho', 'off koro', 'off kore', 'off koren']);
/* The words around the name: the order, and what kind of thing it is. */
const NO_NAME = new RegExp(`^(?:delete|remove|cancel|erase|bondho|muche|muchhe|mucho|muicha|batil|sorao|soran|soriye|soraiya|lagbe|lagbo|dorkar|longer|reminder|alarm|note|document|profile|appointment|booking|diary|journal|${['মুছ', 'মুইছা', 'ডিলিট', 'রিমুভ', 'বাতিল', 'ক্যান্সেল', 'ক্যানসেল', 'সরাও', 'সরান', 'সরিয়ে', 'সরাইয়া', 'লাগবে', 'লাগব', 'দরকার', 'বন্ধ', 'কইরা', 'রিমাইন্ড', 'অ্যালার্ম', 'এলার্ম', 'নোট', 'নথি', 'ডকুমেন্ট', 'প্রোফাইল', 'অ্যাপয়েন্টমেন্ট', 'এপয়েন্টমেন্ট', 'বুকিং', 'সিরিয়াল', 'ডায়েরি', 'ডাইরি', 'তালিকা', 'লিস্ট'].map(fold).join('|')})`);
const NO_NAME_ALONE = new Set(['turn', 'off', 'stop', 'bad', 'nai', 'na', 'ar', 'r', 'er', 'no', 'dont', 'don', 't', 'my', 'amar', 'amr', 'amader', 'the', 'list', 'family', 'visit', 'ke', 'বাদ', 'দিয়া', 'অফ', 'না', 'নাই', 'নেই', 'আর', 'এর', 'ও', 'থেকে', 'কে', 'রে', 'আমার', 'আমারে', 'আমাদের', 'পরিবার', 'পরিবারের', 'তো'].map(fold));
/* All of them, or any one: no name either. "আমার সব নোট মুছে ফেলো" is asked back, since one goes at a time. */
const ANY_ONE = /(^|\s)(?:একটা|একটি|একখান|ekta|ekti)(?=\s)/gi; // "একটা" is one o'clock as well, and would be read as the time
const HOW_MANY = new Set(['সব', 'সবগুলা', 'সবগুলো', 'সবগুলি', 'সবকিছু', 'সকল', 'একটা', 'একটি', 'এই', 'ওই', 'করতে', 'করব', 'করবো', 'চাই', 'চাচ্ছি', 'আমি', 'ami', 'chai', 'korte', 'sob', 'shob', 'sobgula', 'sobgulo', 'ekta', 'ei', 'oi', 'all', 'every', 'everything', 'a', 'an', 'this', 'that', 'one', 'of', 'i', 'want', 'to', 'please', 'ডাক্তার', 'ডাক্তারের', 'daktar', 'daktarer', 'doctor'].map(fold));
const nameOnly = (text) => saidWords(text).filter((word) => !NO_NAME.test(word) && !NO_NAME_ALONE.has(word)).join(' ');
/* What kind of thing it is says which list it is on. A profile only with somebody's name: "আমার প্রোফাইল" is the account. */
const ON_LIST = [
  ['/my-health/journal', hears(['নোট', 'ডায়েরি', 'ডাইরি', 'note', 'notes', 'diary', 'journal'])],
  ['/documents', hears(['নথি', 'ডকুমেন্ট', 'document', 'documents', 'nothi'])],
  ['/family', hears(['প্রোফাইল', 'পরিবার', 'ফ্যামিলি', 'profile', 'family', 'poribar'])],
  ['/appointments', hears(['অ্যাপয়েন্টমেন্ট', 'এপয়েন্টমেন্ট', 'বুকিং', 'সিরিয়াল', 'appointment', 'appointments', 'booking', 'serial'])],
];
/* A paper is a document, though the word alone opens the health report or is what a doctor writes: "প্রেসক্রিপশনটা মুছে ফেলো". */
const HISTORY = hears(['ইতিহাস', 'হিস্ট্রি', 'হিস্টরি', 'হিস্টোরি', 'history', 'itihash', 'itihas', 'histori']);
const CLEARED = hears(['clear', 'ক্লিয়ার', 'খালি কর', 'kliyar', 'klear']);
const A_PAPER = hears(['প্রেসক্রিপশন', 'রিপোর্ট', 'prescription', 'prescriptions', 'report', 'reports', 'prescription*', 'riport*']);
const OF_FAMILY = hears(['পরিবার', 'ফ্যামিলি', 'family', 'poribar']);
/* The endings of a word count for nothing: "ঘুরার" and "ঘুরায়" begin alike for three letters or more, and so differ at the end only. */
const ENDINGS = [/(?:টা|টি|গুলো|গুলা|ta|ti)$/, /(?:ের|র|য়|য়|এর|er|r)$/];
const bare = (word) => ENDINGS.reduce((left, ending) => (left.replace(ending, '').length >= 3 ? left.replace(ending, '') : left), word);
function beginAlike(whole, otherWhole) {
  const [one, other] = [bare(whole), bare(otherWhole)];
  if (one === other) return true;
  let same = 0;
  while (same < Math.min(one.length, other.length) && one[same] === other[same]) same += 1;
  return same >= 3 && same >= Math.min(one.length, other.length) - 1 && Math.max(one.length, other.length) - same <= 4;
}
/** The only line that has most of these words in it: "মাথা ঘুরার নোট" is "মাথা ঘুরায়, প্রেশার ১৫০". Null when two lines have as many. */
function lineAbout(words, screen) {
  const said = nameOnly(words).split(' ').filter((word) => word.length > 1 && !HOW_MANY.has(word));
  if (!said.length) return null;
  const score = screen.lines.map((line) => { const own = saidWords(line.name); return said.filter((word) => own.some((part) => beginAlike(word, part))).length; });
  const best = Math.max(0, ...score);
  return best && best * 2 > said.length && score.filter((n) => n === best).length === 1 ? { kind: 'tap', index: screen.controls.indexOf(screen.lines[score.indexOf(best)]) } : null;
}
/** The line these words name: its own name, its place in the list, or a word that only this line has. */
function lineNamed(words, screen, { ofDoctors = false } = {}) {
  if (!words) return null;
  const tap = (line) => ({ kind: 'tap', index: screen.controls.indexOf(line) });
  const whole = controlSaid(words, screen.lines); // "মা", too short a word to look for inside a sentence
  if (whole?.exact) return tap(screen.lines[whole.index]);
  const line = lineSaid(words, screen);
  if (line) return line;
  if (ofDoctors) { // "ইভার" is Dr. Eva
    const named = doctorsIn(words, screen.lines.map((one) => ({ name: one.name, line: one })));
    if (named.length === 1) return tap(named[0].line);
  }
  const own = controlByItsOwnWord(words, screen.lines);
  return own ? tap(screen.lines[own.index]) : lineAbout(words, screen);
}
const A_NEW_ONE = hears(['নতুন', 'যোগ', 'অ্যাড', 'এড$', 'নাম', 'বানা', 'রাখ', 'লেখ', 'লিখ', 'তৈরি', 'new', 'add', 'create', 'make', 'notun', 'jog', 'name', 'nam*', 'rakh*', 'lekh*', 'likh*', 'bana*', 'toiri']);
/** The one profile of the family's list that is of the person spoken of, or null. */
function kinLine(text, screen) {
  const kin = kinSaid(text);
  const lines = kin.length ? screen.lines.filter((line) => kinSaid(line.name).some((one) => kin.includes(one))) : [];
  return lines.length === 1 ? { kind: 'tap', index: screen.controls.indexOf(lines[0]) } : null;
}
/* "এই রিমাইন্ডার আর লাগবে না", on the page of that one thing: its own button for it, which asks before anything goes. Without "any more" it is only a no to the page. */
const NO_LONGER = hears(['আর লাগবে না', 'আর লাগব না', 'আর লাগতো না', 'আর দরকার না', 'আর দরকার নেই', 'আর খাই না', 'আর খাব না', 'আর খাবো না', 'আর খামু না', 'আর খাইতে হবে না', 'আর খাওয়া লাগবে না', 'ar lagbe na', 'ar lagbo na', 'ar lagto na', 'ar dorkar na*', 'ar khai na', 'ar khabo na', 'any more', 'anymore', 'no longer']);
/* "মোবাইলডা বেইচা দিমু, আমার যা যা আছে সব মুইছা দেন": all that Veda keeps on this phone. The settings have one row for it, which asks first. */
const EVERYTHING = hears(['যা যা আছে', 'যা আছে সব', 'যা কিছু আছে', 'আমার সবকিছু', 'আমার সব কিছু', 'সবকিছু মুছ', 'সব কিছু মুছ', 'সবকিছু মুইছা', 'সব কিছু মুইছা', 'সবকিছু ডিলিট', 'সব কিছু ডিলিট', 'সব তথ্য', 'সব ডাটা', 'সব ডেটা', 'সমস্ত তথ্য', 'আমার তথ্য', 'আমার ডাটা', 'আমার ডেটা',
  'everything', 'all my data', 'all data', 'all the data', 'my data', 'ja ja ache', 'ja ja ase', 'ja ache sob', 'ja ase sob', 'sob data', 'shob data', 'amar data', 'sob kichu', 'shob kichu', 'sobkichu', 'shobkichu', 'sob kisu', 'sobkisu']);
const PHONE_GOES = hears(['ফোন…বেচ', 'ফোন…বেইচা', 'ফোন…বিক্রি', 'মোবাইল…বেচ', 'মোবাইল…বেইচা', 'মোবাইল…বিক্রি', 'সেট…বিক্রি', 'সেট…বেচ', 'সেট…বেইচা', 'sell…phone', 'selling…phone', 'sold…phone', 'sell…mobile', 'phone…bech*', 'phone…beich*', 'phone…bikri*', 'mobile…bech*', 'mobile…beich*', 'mobile…bikri*']);
const AN_ACCOUNT = hears(['অ্যাকাউন্ট', 'একাউন্ট', 'আইডি$', 'account', 'akaunt', 'ekaunt']);
/* "আগে যা যা দেখছি সব মুছে ফেলো, কেউ যেন না দেখে" is the history, and not everything on the phone. */
const WHAT_WAS_SEEN = hears(['দেখছি', 'দেখেছি', 'দেখসি', 'দেখলাম', 'খুঁজছি', 'খুঁজেছি', 'খুঁজলাম', 'সার্চ করছ', 'সার্চ করেছ', 'looked', 'searched', 'viewed', 'dekhsi', 'dekhchi', 'dekhechi', 'dekhlam', 'khujsi', 'khujchi', 'khujechi', 'search korsi', 'search korchi']);
const WIPES_THE_PHONE = new Set(['Delete data on this device', 'Reset demo data']);
const REMOVES_THIS = new Set(['Remove reminder', 'Delete note', 'Remove document', 'Remove profile', 'Remove follow-up', 'Delete follow-up']);
/** "নাপার রিমাইন্ডারটা মুছে দাও": on its list the line that is meant, and from anywhere else the way to that list, where the same sentence is read again. */
function goneSaid(text, where, screen) {
  if (screen.sheet) return null;
  if (where.asked === 'gone') { // "which one?"
    const line = lineNamed(text, screen);
    if (line) return line.kind === 'tap' ? { kind: 'line-gone', index: line.index } : line;
    if (yesNo(text) === 'no' && text.trim().split(/\s+/).length <= 4) return { kind: 'write-no', of: 'gone' };
  }
  const readings = [fold(text), asEnglish(fold(text))];
  const says = (words) => readings.some((reading) => words(reading));
  const reminder = says(namesAReminder);
  const own = !where.asked && says(NO_LONGER) ? screen.controls.findIndex(({ names, disabled }) => !disabled && names.some((one) => REMOVES_THIS.has(one))) : -1;
  if (own >= 0) return { kind: 'tap', index: own, exact: false };
  const ofAKind = reminder || says(HISTORY) || says(WHAT_WAS_SEEN) || says(A_PAPER) || says(AN_ACCOUNT) || ON_LIST.some(([, named]) => says(named));
  const onOne = where.path === '/reminders' || where.path === '/history' || ON_LIST.some(([path]) => path === where.path);
  if (!where.asked && !ofAKind && (says(TAKE_AWAY) || says(CLEARED)) && (says(PHONE_GOES) || (says(EVERYTHING) && !onOne) || (where.path === '/settings' && says(ALL_OF_THEM)))) {
    if (where.path !== '/settings') return { kind: 'screen', path: '/settings', next: text.trim(), quiet: true };
    const wipe = screen.controls.findIndex(({ names, disabled }) => !disabled && names.some((one) => WIPES_THE_PHONE.has(one)));
    if (wipe >= 0) return { kind: 'tap', index: wipe, exact: false };
  }
  // The history goes as a whole, by the button of its own page.
  if (!reminder && !where.asked && says(HISTORY) && (says(TAKE_AWAY) || says(CLEARED))) return ['/history', '/settings'].includes(where.path) ? null : { kind: 'screen', path: '/history', next: text.trim(), quiet: true };
  if (!says(TAKE_AWAY) && !says(NOT_WANTED) && !(reminder && says(TURN_OFF))) return null;
  const list = reminder ? '/reminders' : ON_LIST.find(([, named]) => says(named))?.[0] || (says(A_PAPER) && says(TAKE_AWAY) ? '/documents' : '');
  const name = nameOnly(String(text).normalize('NFC').replace(ANY_ONE, '$1')).split(' ').filter((word) => !HOW_MANY.has(word)).join(' ');
  const onList = where.path === '/reminders' || ON_LIST.some(([path]) => path === where.path);
  if (onList && (!list || list === where.path)) {
    const line = name && !where.asked ? lineNamed(name, screen, { ofDoctors: where.path === '/appointments' }) || (where.path === '/family' && kinLine(text, screen)) : null;
    if (line?.kind === 'tap') return { kind: 'line-gone', index: line.index };
    if (line) return line;
    return !where.asked && (list || (!name && says(TAKE_AWAY))) ? { kind: 'gone-which', text: text.trim(), named: Boolean(name) } : null;
  }
  // Without a name: the page of the thing itself has its own button for this, and "না, রিমাইন্ডার লাগবে না" answers what the app asked.
  const plainly = !where.asked && !says(NOT_WANTED) && !(where.path || '').startsWith(list) && (list !== '/family' || says(OF_FAMILY));
  return list && (name || plainly) && where.asked !== 'logout' ? { kind: 'screen', path: list, next: text.trim(), quiet: true } : null;
}

/* What is said around a yes: to whom, how soon, and how much of it. */
const SAID_BESIDE = new Set(['ভাই', 'ভাইয়া', 'আপা', 'আপু', 'মামা', 'স্যার', 'বস', 'দোস্ত', 'প্লিজ', 'একটু', 'এখন', 'এখনই', 'এখনি', 'এক্ষুনি', 'এহন', 'তাড়াতাড়ি', 'একদম', 'একেবারে', 'পুরো', 'পুরোটা', 'পুরাটা', 'সব', 'সবটা', 'এটাই', 'এইটাই', 'এইটা', 'এটা', 'ওটা', 'ওইটা', 'সেটা', 'যাক', 'তাহলে', 'তাইলে',
  'vai', 'bhai', 'bhaiya', 'apa', 'apu', 'mama', 'sir', 'boss', 'dost', 'please', 'plz', 'ektu', 'ekhon', 'ekhoni', 'ekdom', 'puro', 'purota', 'sob', 'sobta', 'etai', 'eita', 'oita', 'tahole', 'all', 'this', 'one', 'sure', 'completely', 'whole'].map(fold));
/**
 * While a window asks about one thing ("রিমাইন্ডার সরাবেন?"), another one is named: "কমেটের রিমাইন্ডার মুছে দাও". That is no yes. Its own list is
 * opened when it is said what kind of thing it is; otherwise the window asks once more. Null: nothing else was named.
 */
function anotherNamed(text, where, screen) {
  const readings = [fold(text), asEnglish(fold(text))];
  if (!where.behind || !readings.some((reading) => TAKE_AWAY(reading) || NOT_WANTED(reading) || TURN_OFF(reading))) return null;
  const words = nameOnly(text).split(' ').filter((word) => word && !JUST_AN_ANSWER.has(word) && !SAID_BESIDE.has(word) && !yesNo(word) && !/^\d+$/.test(word));
  if (!words.length || words.some((word) => isWordOf(word, where.behind)) || doctorsIn(words.join(' '), [{ name: where.behind }]).length) return null;
  const family = kinSaid(where.behind);
  if (kinSaid(text).some((one) => family.includes(one))) return null;
  const gone = goneSaid(text, { ...where, asked: '' }, { ...screen, sheet: false, lines: [] });
  return gone?.kind === 'screen' ? gone : { kind: 'sheet-ask' };
}

const VACCINE = hears(['টিকা', 'ভ্যাকসিন', 'ইনজেকশন', 'vaccine', 'injection', 'tika', 'injekshon', 'inject*']);
const NOTHING = { kind: 'nothing' };
/* "১৩৫ বাই ৮৫": a blood pressure, and no time. */
const A_READING = new RegExp(`(?:^| )\\d{2,3} (?:${fold('বাই')}|by|over) \\d{2,3}(?= |$)`);

/* ---------- a wish told by what it speaks of (wishes.js) ---------- */
const WRITES = new RegExp('^(?:লেখো|লিখো|লিখুন|লিখেন|লেখেন|লেখক|টাইপ|type|write)'.normalize('NFC'), 'i');
const A_NOTE = hears(['নোট', 'ডায়েরি', 'ডাইরি', 'খাতা', 'note', 'notes', 'diary', 'journal']);
/* "Remove this?" answered with "রাইখা দেন": it stays. "Save this?" answered with the same words: it is saved. */
const KEEP_IT = hears(['রাখেন$', 'রাখো$', 'রাখুন$', 'রাখ$', 'রেখে দ', 'রাইখা দ', 'রাখি দ', 'থাকুক', 'rakhen', 'rakho', 'rakhun', 'rakhi deo', 'rekhe den', 'rekhe dao', 'rekhe dio', 'raikha den', 'keep it', 'keep']);
const TAKES_AWAY = hears(['delete', 'clear', 'remove', 'reset', 'মুছ', 'সরা']);
const SAVES = hears(['save', 'সংরক্ষণ', 'সেভ']);
const KEEPS = hears(['রাখি দ', 'রাইখা দ', 'রেখে দ', 'রাখেন$', 'রাখো$', 'রাখুন$', 'rakhi d*', 'rekhe d*', 'rakho', 'rakhen', 'keep it', 'save', 'সংরক্ষণ', 'সেভ', 'add', 'যোগ', 'অ্যাড', 'এড$', 'jog']); // the same wish by another word: "সেভ করো", when the button says "যোগ করুন"
/* On the page of a condition: which medicine, how much of it, how often. The page says it, so the page is read. */
const TO_BE_TOLD = hears(['বল', 'শোনা', 'শুনা', 'পড়', 'পইড়া', 'কও$', 'কন$', 'কী কী', 'কি কি', 'গুলা', 'গুলো', 'গুলি', 'লিস্ট', 'তালিকা', 'bol*', 'shona*', 'shuna*', 'poro', 'poren', 'ki ki', 'gula', 'gulo', 'guli', 'read', 'tell', 'list']);
const ASKS_WHICH = hears(['কোনটা', 'কোন ট্যাবলেট', 'কোন ওষুধ', 'কোন অষুধ', 'কোন মেডিসিন', 'কী ওষুধ', 'কি ওষুধ', 'কয়টা', 'কয়বার', 'কতটুকু', 'কতবার', 'কতটা', 'কীভাবে খা', 'কিভাবে খা', 'কেমনে খা', 'কখন খা', 'খাব$', 'খামু$', 'which', 'how much', 'how many', 'how often', 'what medicine', 'what tablet',
  'kon', 'konta', 'koyta', 'koybar', 'kotobar', 'kototuku', 'ki oshudh', 'ki osudh', 'kemne khab*', 'kivabe khab*']);
/* Facts about the app that an illness named in the same sentence is not asking for: "পেট খারাপ, কিছু খাইতে পারি না, নেট নাই" is about the stomach. */
const ONLY_WHEN_WELL = new Set(['Data', 'Free', 'WhoMade', 'Kept', 'WhoSees', 'Invite', 'Mic', 'Video', 'OnlyVideo', 'MapNumbers', 'Guest', 'Family', 'Far', 'Training', 'CannotCall', 'WhoJoins', 'NoAccount']);
/** What kind of hospital was wished for that Veda can only half answer: 'Test' | 'OpenNow' | 'Public' | 'Price' | ''. */
function wishOfAPlace(text) {
  const wishes = placeWishes(text);
  return wishes.test ? 'Test' : wishes.open ? 'OpenNow' : wishes.public ? 'Public' : wishes.price ? 'Price' : '';
}
/** A question about the app, the family, the alerts, a doctor's fee, or a page told by what is on it; or null. `ill`: an illness was named with it, which comes first. */
function wishSaid(text, { path = '/', screen = NOTHING_ON_SCREEN } = {}, ill = false) {
  const fact = factAsked(text, { path });
  if (fact && !(ill && ONLY_WHEN_WELL.has(fact.about))) return fact;
  const ofDoctors = !ill || namesDoctor(text) ? doctorAsked(text, { path }) : null; // "চোখের ডাক্তারের ফি কত" is about the fee
  if (ofDoctors) return ofDoctors;
  if (ill) return null;
  // "মায়ের প্রোফাইল দেখাও" is the one on the list; it is made only when there is none, or when a new one is asked for.
  const person = path !== '/family/new' && personAsked(text, { path });
  if (person && !A_NEW_ONE(fold(text)) && kinSaid(text).length) {
    if (path !== '/family') return { kind: 'screen', path: '/family', next: text.trim() };
    const line = kinLine(text, screen);
    if (line) return { ...line, exact: false };
  }
  const wish = alertsAsked(text, { path }) || person;
  if (wish) return wish;
  const page = pageAsked(text);
  if (page?.sure) return page.path === path ? { kind: 'read', more: false } : { kind: 'screen', path: page.path };
  return soundsOffAsked(text) ? { kind: 'sounds-off' } : null;
}

/* The page where a day and an hour are chosen for a visit. A chip that is named exactly is tapped like anything else; this is for the rest:
   "বৃহস্পতিবার সাড়ে এগারোটা", "শুক্রবারে সবার শেষের টাইমটা", "যত তাড়াতাড়ি সম্ভব". */
const ON_SCHEDULE = /^\/teleconsultation\/[^/]+\/schedule$/;
const GOES_ON = new Set(['Continue', 'Confirm booking', 'Confirm demo booking', 'Change time']);
const CONFIRMS = hears(['কনফার্ম', 'ফাইনাল', 'নিশ্চিত', 'পাঠাও', 'পাঠায় দ', 'পাঠাইয়া দ', 'বুক কর', 'বুক দ', 'এইটাই', 'এটাই', 'ওইটাই', 'confirm', 'final', 'book it', 'send it', 'go ahead', 'this one is fine', 'eitai', 'etai', 'pathao', 'pathay d*', 'book koro', 'book kore*']);
const SAYS_NO = hears(['না', 'নাহ', 'নয়', 'বাদ', 'থাক$', 'no', 'not', 'dont', 'na', 'naa', 'nah', 'bad', 'thak']);
const ONE_DOCTOR = /^\/teleconsultation\/(?!apply$)[^/]+$/;
const ASKS_A_TIME = hears(['টাইম', 'সময়', 'স্লট', 'খালি', 'ফাঁকা', 'হবে', 'হইব', 'দেন$', 'দাও$', 'দিন$', 'নেন$', 'নাও$', 'চাই', 'দেখাইতে', 'দেখাতে', 'দেখাব', 'দেখামু', 'বসব', 'time', 'slot', 'free', 'available', 'any', 'dao', 'den', 'din', 'nao', 'nen', 'chai', 'hobe', 'hoibo', 'dekhabo', 'dekhate', 'dekhaite', 'khali', 'faka', 'shomoy', 'somoy']);
const LAST_ONE = hears(['সবার শেষে', 'সবার শেষের', 'শেষের', 'শেষ সময়', 'শেষ টাইম', 'শেষটা', 'last', 'latest', 'sesher', 'shesher', 'sobar sheshe', 'sobar sese', 'sobar shese']);
const FIRST_ONE = hears(['সবার আগে', 'সবচেয়ে আগে', 'সবচাইতে আগে', 'প্রথম সময়', 'প্রথম টাইম', 'যত তাড়াতাড়ি', 'যত আগে', 'earliest', 'soonest', 'first time', 'first slot', 'as soon as', 'as early as', 'sobar age', 'sobcheye age', 'joto taratari', 'joto age']);
function visitTimeSaid(whole) {
  const text = withoutWork(whole); // "আমার তো মর্নিং ডিউটি, বিকালে কোনো স্লট নাই" asks for the afternoon
  const said = fold(text);
  const weekday = weekdaySaid(text);
  const pick = LAST_ONE(said) ? 'last' : FIRST_ONE(said) ? 'first' : '';
  const time = timeSaid(text);
  const part = time ? '' : partOfDaySaid(text);
  const ahead = weekday < 0 ? dayAheadSaid(text) : '';
  const date = weekday < 0 ? ahead || (time && dateSaid(text)) || '' : '';
  // "কাল সকালে", "বিকালে কোনো টাইম আছে", "আজকে হবে না?": a day or a part of it, when little else is said ("আজকে মাথা ব্যথা" is no time).
  const long = said.split(' ').length;
  if (weekday >= 0 || pick || (date && time) || (ahead && (part || long <= 4)) || (part && (long <= 3 || ASKS_A_TIME(said)))) return { kind: 'visit-time', weekday, date, time, pick, part };
  return null;
}
/** When a visit is wanted, in a sentence that books one: { weekday, date, time, part }. */
const visitWhen = (whole) => { const text = withoutWork(whole); const weekday = weekdaySaid(text); const time = timeSaid(text); return { weekday, date: weekday < 0 ? dayAheadSaid(text) : '', time, part: time ? '' : partOfDaySaid(text) }; };

/* The readiness list, in the order of its three lines: "বাক্সটা কোনটে থাকে মুই জানি ওইটাত টিক দেন", "সবগুলা ডান করে দেন". */
const READY = [['বাক্স', 'বক্স', 'কিট$', 'box', 'kit', 'baksho*', 'bakso*'], ['ব্যক্তি', 'যোগাযোগ', 'দায়িত্ব', 'ফোন নম্বর', 'contact', 'person', 'responsible', 'jogajog'], ['প্রশিক্ষণ', 'ট্রেনিং', 'training', 'refresher', 'proshikkhon', 'trening']].map(hears);
const TICKED = hears(['টিক', 'জানি', 'জানা', 'আছে', 'আসে$', 'ডান$', 'ডান কর', 'করছি', 'করেছি', 'হয়েছে', 'হইছে', 'হয়ে গেছে', 'সম্পন্ন', 'tick', 'done', 'know', 'have', 'yes', 'jani', 'ache', 'ase', 'korsi', 'korechi', 'hoise', 'hoye geche']);
const ALL_OF_THEM = hears(['সব', 'তিনটা', 'তিনটাই', 'সবকটা', 'all', 'all three', 'everything', 'sob*', 'shob*', 'tinta*']);
const WHO_IS_IT = hears(['কে$', 'কারা$', 'কাকে', 'কারে', 'কার$', 'মানে', 'who', 'whom', 'mean', 'means', 'ke', 'kara', 'kake', 'kare', 'mane']);
const NOT_YET = hears(['না$', 'নাই$', 'নেই$', 'নাহ', 'জানিনা', 'করিনি', 'হয়নি', 'dont', 'don t', 'not', 'never', 'no', 'haven t', 'na', 'nai', 'nei', 'janina', 'korini']);
function readySaid(text, screen) {
  const said = fold(standardBangla(text));
  const says = (words) => words(said) || words(fold(text));
  const rows = screen.controls.filter((control) => control.kind === 'check');
  const row = READY.findIndex((has) => has(said));
  // "who is this responsible person, I don't know anyone like that": told, and nothing is ticked.
  if (row === 1 && says(WHO_IS_IT)) return { kind: 'answer', about: 'Responsible' };
  if (row >= 0 && says(NOT_YET) && !rows[row]?.on) return { kind: 'answer', about: 'NotReady' };
  if (!says(TICKED)) return null;
  if (row >= 0 && rows[row]) return { kind: 'tap', index: screen.controls.indexOf(rows[row]), exact: true, tick: true };
  return ALL_OF_THEM(said) && rows.length ? { kind: 'check-all' } : null;
}

/* On the visit page: "also ask can I stop the pressure medicine", "প্রেসারের ওষুধ বাদ দেওয়া যাবে কিনা জিজ্ঞেস করব". */
const ASK_THEM = /^(?:and )?(?:also )?ask(?: (?:him|her|them|the doctor|doctor))?(?: that| if| whether)? (.+)$/i;
const TO_ASK = new RegExp('^(.+?),? (?:এইটাও |এটাও |এইটা |এটা )?(?:জিজ্ঞেস করব|জিজ্ঞাসা করব|জিজ্ঞেস করমু|জিগামু|জিগাইতাম|jiggesh korbo|jigges korbo|jiggasa korbo|jigamu)[।.!]*$'.normalize('NFC'), 'iu');
const questionSaid = (text) => { const words = text.trim().normalize('NFC'); return (words.match(ASK_THEM) || words.match(TO_ASK))?.[1] || ''; };

/* The nearest one, and only that: "সবচাইতে কাছে যেইটা ওইটা খোলেন". And another than the one in front of the person: "ধরে না তো, আরেকটা দেখান". */
const NEAREST_ONE = hears(['সবচেয়ে কাছে', 'সবচাইতে কাছে', 'সব থেকে কাছে', 'সবথেকে কাছে', 'কাছেরটা', 'nearest one', 'closest one', 'the nearest', 'the closest', 'sobcheye kach*', 'sobcheye kas*', 'sobchaite kas*', 'sobchaite kach*', 'kacherta', 'kaserta']);
const THIS_ONE = hears(['ওইটা', 'ওটা', 'এইটা', 'এটা', 'সেটা', 'সেইটা', 'that one', 'this one', 'that', 'it', 'oita', 'ota', 'eita', 'eta', 'seta']);
const OPEN_IT = hears(['খোল', 'খুল', 'ওপেন', 'open', 'khol*', 'khul*']);
const NO_ANSWER = hears(['ধরে না', 'ধরতেছে না', 'ধরছে না', 'ধরতাছে না', 'ধরল না', 'ধরলো না', 'বন্ধ', 'no answer', 'not answer', 'not picking', 'does not pick', 'dhore na', 'dhortese na', 'dhorche na', 'bondho']);
const ANOTHER_ONE = hears(['আরেকটা', 'আর একটা', 'অন্য একটা', 'অন্যটা', 'অন্য হাসপাতাল', 'অন্য কোন', 'পরেরটা', 'another', 'other one', 'next one', 'different one', 'arekta', 'ar ekta', 'onno ekta', 'onnota', 'onno hospital', 'porerta']);

/* A thing refused and another named instead: "জ্বর না, পাতলা পায়খানা". */
const NOT_THIS = new RegExp(`^(.+?) (?:${['না', 'নাই', 'নয়', 'নেই', 'নায়', 'নহে'].map(fold).join('|')}|na|nai|noy) (.+)$`);
const sameIllness = (a, b) => (a.family || a.id) === (b.family || b.id);
/** The other condition of a sentence, after the first one was refused or is already open on the screen, or null. */
function otherNamed(text, first, database, { refused = false } = {}) {
  const words = fold(text).split(' ');
  if (refused) {
    const cut = fold(text).match(NOT_THIS);
    const before = cut && conditionSaid(cut[1], database)?.condition;
    // The word right before the "না" has to be the illness itself: "ঘুম আসে না, মাথা ব্যথা" refuses nothing.
    if (!before || !sameIllness(before, first) || !conditionSaid(cut[1].split(' ').slice(-2).join(' '), database)) return null;
    const after = conditionSaid(cut[2], database)?.condition;
    return after && !sameIllness(after, first) ? after : null;
  }
  for (let from = 1; from < words.length; from += 1) {
    const found = conditionSaid(words.slice(from).join(' '), database)?.condition;
    if (found && !sameIllness(found, first)) return found;
  }
  return null;
}

/** The whole database a person may name a condition from: Veda's own and the clinic's. */
const everyCondition = (added) => (added?.length ? [...conditionDatabase, ...added] : undefined);

/** What naming a screen asks for. Some screens take more than their name: "ঢাকার হাসপাতাল", "শিশু ডাক্তার". */
function screenAsked(path, text, where) {
  if (path === '/nearby') {
    const about = wishOfAPlace(text);
    const asked = hospitalsSaid(text, true);
    if (about) return asked && asked.kind !== 'hospital-near' ? { ...asked, about } : { kind: 'hospital-near', about };
    return asked || (where.path === path ? { kind: 'here' } : { kind: 'screen', path });
  }
  if (path === '/teleconsultation') {
    const kind = doctorKindSaid(text) || doctorOf(text, everyCondition(where.added), { special: true });
    if (kind) return { kind: 'doctor-kind', id: kind, ...(wantsInPerson(text) ? { near: true } : {}) };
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
const CANCEL_WORD = new RegExp(CANCEL_WORDS.source);
const SAID_YES = hears(['হ্যাঁ$', 'হা$', 'জি$', 'yes', 'yeah', 'ha', 'hae', 'ji', 'ঠিক আছে', 'ok', 'okay']);
const MYSELF = hears(['myself', 'for me', 'it is me', 'its me', 'i am the patient', 'আমার নিজের', 'আমি নিজে', 'আমার জন্য', 'নিজের জন্য', 'আমিই', 'amar nijer', 'ami nije', 'amar jonno', 'nijer jonno']);
const JUST_AN_ANSWER = new Set(['হ্যাঁ', 'হা', 'না', 'নাহ', 'জি', 'জ্বি', 'হুম', 'আচ্ছা', 'ওকে', 'ঠিক', 'আছে', 'দেখি', 'বুঝেছি', 'বুঝলাম', 'থাক', 'yes', 'no', 'ok', 'okay', 'right', 'fine', 'see', 'i', 'ha', 'na', 'ji', 'accha',
  'thik', 'ache'].map(fold));
/* A question about what to do, not a wish to go somewhere: "… কাশি, সিরাপ খাবো নাকি ডাক্তার দেখাবো" is about the cough. */
const SAID_AROUND = new Set(['এখন', 'এহন', 'এখনি', 'তাহলে', 'তাইলে', 'তো', 'আমি', 'আমরা', 'শুধু', 'খালি', 'একটু', 'আপা', 'আপু', 'ভাই', 'স্যার', 'বাসায়', 'বাড়িতে', 'ঘরে', 'বলেন', 'বলুন', 'বলো', 'বল', 'কন', 'কও', 'প্লিজ', 'আর',
  'ekhon', 'akhon', 'ekhn', 'akn', 'ehon', 'tahole', 'taile', 'to', 'ami', 'amra', 'shudhu', 'sudhu', 'ektu', 'apa', 'apu', 'vai', 'bhai', 'sir', 'basay', 'barite', 'bolen', 'bolun', 'bolo', 'plz', 'please', 'now', 'then', 'just', 'tell', 'me', 'at', 'home', 'so', 'ok'].map(fold));
const NOTHING_BUT_WHAT_TO_DO = new RegExp(`^(?:(?:${['কী', 'কি'].map(fold).join('|')}) (?:${['করব', 'করবো', 'করমু', 'করুম', 'করতাম', 'করা উচিত', 'করা যায়', 'করা লাগবে', 'করা লাগব', 'করতে হবে', 'করতে হইব', 'করণীয়'].map(fold).join('|')})|(?:ki) (?:korbo|kormu|korum|korte hobe|kora uchit|kora jay|kora lagbe)|what (?:should|shall|do|can|must) (?:i|we) do|what to do)$`);
/** "এখন কী করব", "ki korbo ekhon": the question and nothing that says what about. */
const onlyWhatToDo = (text) => NOTHING_BUT_WHAT_TO_DO.test(fold(text).split(' ').filter((word) => !SAID_AROUND.has(word)).join(' '));
const WHAT_TO_DO = hears(['কত হলে', 'কত হইলে', 'কখন হাসপাতাল', 'কখন হসপিটাল', 'কখন ডাক্তার', 'কখন নিব', 'কখন নিতে', 'কখন নেওয়া', 'koto hole', 'koto hoile', 'kokhon hospital', 'kokhon daktar', 'kokhon doctor', 'kokhon nibo', 'when should i', 'when to go', 'when do i', 'নাকি', 'কী করব', 'কি করব', 'কী করা উচিত', 'কি করা উচিত', 'কী খাব', 'কি খাব', 'ki korbo', 'ki korbo', 'ki khabo', 'naki', 'what should i', 'what to do', 'should i', 'what do i do']);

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

  // "রাত ১১টার পর চুপ থাকবা" is about the hours of the alerts, and not "be quiet now".
  const quiet = quietSaid(text, where.path);
  if (quiet) return quiet;
  // A switch that is named is set, also by "… বন্ধ করো", which alone turns the voice off.
  const flip = switchSaid(text, screen.controls);
  if (flip) return { kind: 'switch', ...flip };
  // Before "stop", and before a new reminder is made of it: "নাপার অ্যালার্ম বন্ধ করো", "প্রেসারের ওষুধের রিমাইন্ডার মুছে দাও".
  const gone = goneSaid(text, where, screen);
  if (gone) return gone;
  const guide = guideNamed(text, { added: where.guides });
  // With a sheet open, "বন্ধ করো" closes the sheet: that is what the person is looking at. "রক্ত বন্ধ করো" is about the blood.
  // "ভয়েস অ্যালার্ট" is a page of the settings: "ভয়েস অ্যালার্ট অফ" is about that, not about being listened to.
  if (!guide && !VOICE_ALERT(said) && !isEmergency(text) && ((short && (STOP(said) || NOT_A_SOUND.test(said))) || has(STOP_VOICE))) return screen.sheet && CLOSE(said) && !VOICE(said) ? { kind: 'close' } : { kind: 'stop' };
  // "অ্যাম্বুলেন্স লাগবে না", "ডাক্তার লাগবে না": what is not wanted is not opened.
  if (!where.asked && !screen.sheet && count <= 5 && NOT_NEEDED.test(said)) {
    const unwanted = callsForHelp(text) ? '/' : screenIn(text)?.path;
    if (unwanted) return unwanted !== '/' && (where.path || '').startsWith(`${unwanted}/`) ? { kind: 'leave' } : { kind: 'chat', about: 'ok' };
  }
  // The call for help comes first. Words that only say how bad it is ("ইমার্জেন্সি") give way to an injury named with
  // them: its guide says what to do this minute, and when to call.
  const firstAid = place === 'first-aid' || place === 'guide';
  if (callsForHelp(text) || callsForHelp(english)) return { kind: 'emergency' };
  // What Veda cannot do, asked in words that an injury or an illness is told in as well: "এক্সরের ছবি দিলে কইতে পারবেন হাড্ডি ভাঙছে কিনা",
  // "ও পজিটিভ রক্ত লাগবে". Never before something that cannot wait, and never while something is being dictated.
  const dictated = where.asked === 'write' || WRITES.test(text.trim().normalize('NFC'));
  const early = dictated || needsHelpNow(text) ? null : factAsked(text, { path: where.path, early: true });
  if (early) return early;
  if (!guide && !firstAid && ITS_NUMBER(said) && PLACE_TO_GO(said)) {
    const calm = text.trim().split(/\s+/).filter((word) => !URGENT_WORD.test(fold(word))).join(' ');
    const theirs = calm !== text.trim() && !isEmergency(calm) ? hospitalsSaid(calm, true) : null;
    if (theirs?.kind === 'hospital-place') return theirs;
  }
  if (!guide && (isEmergency(text, { firstAid }) || isEmergency(english, { firstAid }))) return { kind: 'emergency' };

  // A reminder: on its own screens a time that is said belongs to it, also while the app asks "save it?" ("না না, রাত ৯টায় করো").
  const remind = remindSaid(text, where, database);
  if (remind) return remind;

  // A question the app is waiting on.
  if (where.asked === 'logout') {
    const answer = plainAnswer(text);
    if (answer) return { kind: answer === 'yes' ? 'logout-yes' : 'logout-no' };
  }
  if (where.asked === 'time' && plainAnswer(text) === 'no') return { kind: 'write-no' }; // "at what time?": no reminder after all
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
    const names = (where.pending?.names || []).map(fold);
    // "Add it?" on a short form: what is told further changes the form, which then asks again ("গত রবিবারে করাইছি"); "ছবি লাগবে না, এমনিই রাখেন" adds it.
    const told = names.some(KEEPS) ? formSaid(text, { path: where.path, screen }) : null;
    if (told && (told.sure || told.kind === 'tap' || !(isAComplaint(text) || isBeyondVeda(text) || conditionSaid(text, database)))) return told.kind === 'fill-many' || told.picture ? told : { kind: 'tap-yes' };
    if (KEEP_IT(said) && names.some(TAKES_AWAY)) return { kind: 'tap-no' };
    if (KEEP_IT(said) && names.some(SAVES)) return { kind: 'tap-yes' };
    if (count <= 5 && answer !== 'no' && KEEPS(said) && names.some(KEEPS)) return { kind: 'tap-yes' };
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
  if (where.asked === 'write' && !(screen.fields[where.pending?.index]?.type !== 'textarea' && where.pending && orderInstead(text, database))) {
    if (count <= 4 && has(BACK)) return { kind: 'back' };
    // The two short forms: what was asked for may be said with its box, and with the next one: "নাম দেন রোকেয়া বেগম".
    if (/^\/(?:family|documents)\/new$/.test(where.path || '') && count <= 14) {
      const form = formSaid(text, { path: where.path, screen });
      if (form?.kind === 'fill-many') {
        // "What name?" – "আব্বু", "ডাক্তার রহিমের প্রেসক্রিপশন": the name itself, and it says who or what it is as well.
        const box = where.pending?.index ?? -1;
        const isName = where.path === '/family/new' ? count <= 2 : count <= 6 && form.sure;
        if (box >= 0 && isName && !form.fills.some((fill) => fill.index === box)) return { ...form, named: true, fills: [{ index: box, value: text.trim() }, ...form.fills] };
        return form;
      }
      const inBoxes = (fieldsSaid(text, screen.fields) || []).filter((box) => box.value);
      if (inBoxes.length > 1) return { kind: 'fill-many', fills: inBoxes };
      if (inBoxes.length === 1) return { kind: 'fill', index: inBoxes[0].index, value: inBoxes[0].value };
    }
    if ((yesNo(text) === 'no' && count <= 2) || (count <= 4 && leaveAsked(text))) return { kind: 'write-no' };
    return { kind: 'write', value: text.trim() };
  }
  // A window that asks something ("রিমাইন্ডার সরাবেন?"): a yes or a no is the answer to it, in any words people have for them.
  if (screen.sheet && /[?？]\s*$/.test(where.sheetTitle || '') && !guide) {
    const chosen = controlSaid(text, screen.controls);
    const another = chosen?.exact ? null : anotherNamed(text, where, screen);
    if (another) return another;
    if (CANCEL_WORD.test(fold(where.sheetTitle)) && CANCEL_WORD.test(said)) { // "Cancel this booking?" – "cancel": this, or the booking?
      const rest = said.replace(CANCEL_WORDS, ' ').replace(/\s+/g, ' ').trim();
      if (rest !== said) return yesNo(rest) === 'no' ? { kind: 'close' } : SAID_YES(rest) ? { kind: 'sheet-yes' } : chosen?.exact ? { kind: 'tap', ...chosen } : { kind: 'sheet-ask' };
    }
    const answer = plainAnswer(text);
    if (answer === 'no' || KEEP_IT(said) || (count <= 4 && !chosen?.exact && leaveAsked(text))) return { kind: 'close' };
    if (answer === 'yes') return { kind: 'sheet-yes' };
  }
  // A day or an hour for the visit, on the page where they are chosen.
  if (ON_SCHEDULE.test(where.path || '') && !screen.sheet && !dictated) {
    const time = doctorAsked(text, { path: where.path })?.kind === 'doctor-fee' || isAComplaint(text) ? null : visitTimeSaid(text);
    if (time) return time;
  }
  // "হ্যাঁ ঠিক আছে কনফার্ম করো": the button that goes on. On the last page a bare "yes" is asked about once more, for it books the visit.
  if (/^\/teleconsultation\/[^/]+\/(?:schedule|review)$/.test(where.path || '') && !screen.sheet && !dictated && !where.asked && count <= 8) {
    const goOn = screen.controls.findIndex(({ names, disabled }) => !disabled && names.some((name) => GOES_ON.has(name)));
    const sure = CONFIRMS(said) && !SAYS_NO(said);
    if (goOn >= 0 && (sure || plainAnswer(text) === 'yes')) return { kind: 'tap', index: goOn, exact: true, ...(!sure && where.path.endsWith('/review') ? { ask: true } : {}) };
  }
  if (where.path === '/first-aid/readiness' && !guide) { const ready = readySaid(text, screen); if (ready) return ready; }
  if ((where.path || '').startsWith('/my-health/visit')) { const ask = questionSaid(text); if (ask && screen.fields.length) return { kind: 'write', value: ask }; }

  let sick = null; // asked for only where it matters: it is the slowest question of all
  const tellsOfIllness = (words) => isAComplaint(words) || isBeyondVeda(words) || Boolean(conditionSaid(words, database));
  const ill = () => (sick ??= tellsOfIllness(text) || (standardBangla(text) !== text && tellsOfIllness(standardBangla(text))));
  if (!guide && !dictated && asksForAPlace(said) && ill()) return hospitalsSaid(text, true) || nearBy(text);
  // The short forms, filled by telling: "মেয়ের নাম সুমাইয়া", "এটা ডাক্তারের দেওয়া ওষুধের কাগজ", "টেস্ট রিপোর্ট, ডেট গতকালকের".
  const form = !guide && !dictated && where.asked !== 'tap' ? formSaid(text, { path: where.path, screen }) : null;
  if (form && (form.sure || !ill())) return form;

  // What the words speak of, when no button in front of the person has exactly this name: a question about the app, the family, a doctor's fee.
  const inFront = controlSaid(text, screen.controls);
  if (!guide && !dictated && !inFront?.exact) {
    // "একটা নতুন রিমাইন্ডার দিতে চাই": the app opens the form and asks what for, and when. Not on a condition's page, whose button sets that page's own medicines.
    if (where.path !== '/symptom-checker' && newReminderSaid(text, reminderSaid(text))) return notEveryDay(text) ? { kind: 'answer', about: 'Weekly' } : { kind: 'remind', ...reminderSaid(text), name: '' };
    // With the advice open, "এখন কি ওষুধ খাওয়াব" asks for the medicines on it, and not for those that are still to be taken today.
    if (place === 'guidance' && !REMIND(said) && has(MEDICINE) && has(ASKS_WHICH) && !has(OF_TODAY) && !ill()) return { kind: 'read-medicines' };
    if (where.path !== '/symptom-checker' && !ill() && addsAMedicine(text) && !personAsked(text, { path: where.path || '' })) {
      const its = reminderSaid(text);
      return notEveryDay(text) ? { kind: 'answer', about: 'Weekly' } : { kind: 'remind', ...its, name: isAnyMedicine(its.name) ? '' : its.name };
    }
    const wished = wishSaid(text, where, ill());
    if (wished?.kind === 'doctor-hours' && A_FREE_TIME(said)) { // "কালকে কোনো টাইম খালি আছে": the page with the times of that day tells
      const when = visitWhen(text);
      if (when.weekday >= 0 || when.date) return { kind: 'book', words: text.trim(), ...when, only: true };
    }
    if (wished) return wished.kind === 'person' ? { ...wished, name: nameIn(text).name } : wished;
    if (placeWishes(text).test && placeWishes(text).price) return { kind: 'hospital-near', about: 'Test' };
    if (count <= 7 && NOT_MINE(said) && !ill() && relationSaid(text) && ABOUT_ONE.test(where.path || '')) return { kind: 'screen', path: '/family' };
  }

  // Boxes named together with what to write in them: "নাম রহিম উদ্দিন", "রিমাইন্ডারে নাপা আর টাইম রাত ৯টা". Nothing those
  // words could otherwise mean is more exact.
  const named0 = fieldsSaid(text, screen.fields);
  // A search box named together with a complaint is a search for that complaint, and that is what Veda does best
  // itself: "সার্চ সিম্পটমসে ডায়রিয়া খুঁজে দাও".
  const boxes = named0?.length === 1 && named0[0].value && isSearch(screen.fields[named0[0].index]) && conditionSaid(named0[0].value, database) ? null : named0;
  // "নাম লিখতে পারি না" writes no name.
  const fills = (boxes || []).map((box) => (takesAName(screen.fields[box.index]) ? { ...box, value: nameAlone(box.value) } : box)).filter((box) => box.value);
  if (fills.length > 1) return { kind: 'fill-many', fills };
  if (fills.length === 1) return { kind: 'fill', index: fills[0].index, value: fills[0].value };
  // A form with a box for a time: a time that is said goes into it. No box needs to be named for that.
  const timeBox = screen.fields.findIndex((field) => field.type === 'time' && !field.disabled);
  if (timeBox >= 0 && timesIn(text)?.rest === '') return { kind: 'fill', index: timeBox, value: text.trim() };

  // "লেখো …" is written down, whatever the words after it could otherwise mean ("লেখো সাথে বমিও হচ্ছে" is a note, not a wish
  // to look up vomiting). With the order at the end ("নাপা লেখো") only where there is a box to write in.
  const written = writeSaid(text);
  const toWriteIn = screen.fields.filter((field) => ['text', 'textarea'].includes(field.type) && !field.disabled && !isSearch(field));
  // "আজকে বিপি একশো চল্লিশ, এইটা লিখে রাখো": a note for the diary, unless there is a box in front of the person to write it in.
  const note = screen.sheet ? null : noteSaid(text);
  if (note && ((where.path || '').startsWith('/my-health/journal') || (!toWriteIn.length && (A_NOTE(said) || note.where || note.value.split(' ').length >= 3)))) return { kind: 'note', value: note.value };
  if (written && (screen.fields.length || dictated)) return { kind: 'write', value: toWriteIn.length && note?.value ? note.value : written };
  // A sheet is open: what it offers is what the person is looking at, so its own lines come before anything else
  // their words could mean ("হৃদরোগ" is the line of the sheet, not a new search for heart doctors behind it).
  const onSheet = screen.sheet ? controlSaid(text, screen.controls) : null;
  if (onSheet) return { kind: 'tap', ...onSheet };

  // An injury is first aid wherever it is said: on the doctors' screen "হাড় ভেঙে গেছে" is not a wish for a bone doctor.
  // While a guide is open, a question about it is answered by the step that speaks of it: "ফোসকা উঠছে গালাইয়া দিমু?".
  const openGuide = place === 'guide' ? (where.path || '').split('/').pop() : '';
  if (openGuide && (!guide || guide.id === openGuide) && !has(NEXT_STEP) && !has(PREVIOUS_STEP)) {
    const opened = [...firstAidGuides, ...(where.guides || [])].find((one) => one.id === openGuide);
    const step = stepAbout(text, opened);
    // "২০ মিনিট পানি দেওয়া হইছে, এখন কী করব": that one is done, so it is the next.
    const done = has(IS_DONE) && has(WHAT_NOW);
    if (step >= 0) return { kind: 'step', action: 'at', at: done ? Math.min(step + 1, (opened.steps || []).length - 1) : step };
    if (done) return { kind: 'step', action: 'next' };
  }
  if (guide) return { kind: 'guide', id: guide.id };

  // "এখন কী করব" and no more: the page that is open answers it, and without one the app asks what happened.
  if (onlyWhatToDo(text)) {
    if (place === 'guide') return { kind: 'step', action: 'next' };
    if (place === 'guidance') return { kind: 'read', more: false };
    return place === 'age' ? { kind: 'here' } : { kind: 'which-trouble' };
  }

  // What this screen asked for.
  if (place === 'age') {
    // "jor na vai, bacchar kashi hoise": the illness of the page is put right before its question is answered.
    const asksFor = new URLSearchParams(where.search || '').get('id');
    const its = conditionDatabase.find((one) => (one.family || one.id) === asksFor);
    const other = its && otherNamed(text, its, database, { refused: true });
    if (other) return conditionAsked(other, text, database);
    const age = ageIn(text);
    const vague = age.startsWith('which');
    // "শিশু ডাক্তার দেখাবো" asks for a doctor; "শিশু" alone answers the question.
    if (age && !(vague && screenIn(text))) return { kind: 'age', age };
    if (!age && isTemperature(text)) return { kind: 'temperature' };
    // "It is for me": the app does not see who is speaking, so it asks for the years and takes nobody for a grown-up.
    if (!age && MYSELF(said) && count <= 6) return { kind: 'age-mine' };
  }
  if (place === 'guidance') {
    // "ওষুধ খাইছি, এখন বমি হইতেছে": another illness than the one of the page is looked up below.
    const told = conditionSaid(text, database)?.condition;
    if (!told || (told.family || told.id) === new URLSearchParams(where.search || '').get('id')) {
      if (!REMIND(said) && ((has(MEDICINE) && (has(ASKS_WHICH) || has(TO_BE_TOLD))) || has(HOW_MUCH_OF_IT))) return { kind: 'read-medicines' };
      // "নাপা খাইছি কাজ হয় নাই": there is nothing stronger to offer here, a doctor is next.
      if (has(NO_BETTER) && !screenIn(text) && !isBeyondVeda(text)) return { kind: 'answer', about: 'NotBetter' };
      if (REMINDER(said)) return { kind: 'reminder' };
    }
  }
  if (place === 'guide') {
    // "Previous" first: "প্রিভিয়াস স্টেপটা আবার শোনাও" has a word of "next" in it too.
    if (has(PREVIOUS_STEP)) return has(A_SCREEN) ? { kind: 'back' } : { kind: 'step', action: 'prev' };
    if (has(NEXT_STEP) || has(READ_THE_STEP)) return { kind: 'step', action: 'next' };
  }
  if (place === 'first-aid') {
    const asked = guideNamed(text, { loose: true });
    if (asked) return { kind: 'guide', id: asked.id };
  }
  // A line of the list in front of the person comes before the screen's own words: "Open Continental Hospital" opens
  // that hospital, not the first of the list.
  const toHome = screenIn(text)?.path === '/'; // "the first screen" is not the first line of a list
  if (toHome && (has(BACK) || has(BACK_WORD))) return { kind: 'screen', path: '/' }; // "go back to the first page" is not one page back
  // On the map, after "the nearest hospital is …": "প্রথম যেইটা ওইটায় ফোন দেন" is about that one, and not about the first line under the map.
  if (place === 'hospitals' && where.topic?.kind === 'nearest' && !/view=list/.test(where.search || '') && TOP_LINE(said) && count <= 7) return { kind: 'hospital-open', ...(ITS_NUMBER(said) ? { call: true } : {}) };
  if (!toHome && (place === 'hospitals' || place === 'doctors')) {
    const line = lineSaid(text, screen);
    if (line) return line;
  }
  if (place === 'hospitals') {
    const plain = fold(standardBangla(text));
    const view = viewSaid(said) || (english !== said ? viewSaid(english) : null);
    if (view) return { kind: 'hospital-view', view };
    if (THAT_ONE(said) && WHERE_IT_IS(said)) return { kind: 'hospital-open' };
    const about = wishOfAPlace(text);
    if (about) return { kind: 'hospital-near', about };
    const kind = placeKindSaid(text);
    if (kind && !NEAREST_ONE(said)) {
      const name = kind === 'all' ? null : hospitalsSaid(text, false, { ofKind: true });
      return name?.kind === 'hospital-place' ? { ...name, orKind: kind } : { kind: 'hospital-kind', id: kind };
    }
    if (NEAREST_ONE(said) && (OPEN_IT(said) || (THIS_ONE(plain) && TO_BE_SHOWN(plain)))) return { kind: 'hospital-open' };
    if (OPEN_FIRST(said)) {
      const first = { kind: 'hospital-open', ...(TOP_LINE(said) ? { top: true } : {}) };
      // "কুষ্ঠ হাসপাতালের ফোন নাম্বার আছেনি": that one, when it is a name Veda has.
      const name = !TOP_LINE(said) && PLACE_TO_GO(said) ? hospitalsSaid(text, true) : null;
      return name?.kind === 'hospital-place' ? { ...name, sure: false, orOpen: first } : first;
    }
    if (NEAR_ME(said)) return nearBy(text);
  }
  if (place === 'hospital' && has(ANOTHER_ONE)) return { kind: 'hospital-another', ...(NO_ANSWER(said) ? { call: true } : {}) };
  if (place === 'hospital' && has(CALL_IT)) return { kind: 'hospital-call' };
  // On a doctor's own page a day or an hour is when the visit is wanted: "শুক্রবার ছাড়া অফ নাই, শুক্রবারে দেন".
  if (ONE_DOCTOR.test(where.path || '') && !BOOK(said) && !ill()) {
    const when = visitWhen(text);
    if ((when.time || when.weekday >= 0 || when.date) && (count <= 7 || ASKS_A_TIME(said))) return { kind: 'book', words: text.trim(), ...when, only: true };
  }
  if (place === 'doctors') {
    const top = !BOOK(said) && has(TOP_LINE) && has(A_DOCTOR_THERE) && count <= 9 && screen.lines.find(({ names }) => doctorsIn(names.join(' '), where.doctors || []).length);
    if (top) return { kind: 'tap', index: screen.controls.indexOf(top), exact: true };
    if (BOOK(said)) return { kind: 'book', words: text.trim(), ...visitWhen(text) };
    const kind = doctorKindSaid(text);
    if (kind) return { kind: 'doctor-kind', id: kind, ...(wantsInPerson(text) ? { near: true } : {}) };
    if (SHOW_ALL(said)) return { kind: 'doctor-kind', id: '' };
    // "12 tar ta den", "রবিবার ১২টায় দেন": an hour or a day alone. A day that was just asked about still holds.
    const when = visitWhen(text);
    if ((when.time || when.weekday >= 0 || when.date) && count <= 7 && !ill()) {
      const day = when.weekday < 0 && !when.date && where.topic?.kind === 'visit' ? { weekday: where.topic.weekday, date: where.topic.date } : {};
      return { kind: 'book', words: text.trim(), ...when, ...day, only: true };
    }
  }
  // A doctor booked by name, or for a day or an hour, from any other screen: "শিশু ডাক্তার নাবিল হাসানরে বৃহস্পতিবার সন্ধ্যা সাতটায় বুক করো".
  if (place !== 'doctors' && BOOK(said) && !(where.path || '').startsWith('/appointments')) {
    const when = visitWhen(text);
    if ((ONE_DOCTOR.test(where.path || '') && (when.weekday >= 0 || when.time || when.date || when.part)) || (namesDoctor(text) && doctorsIn(text, where.doctors || []).length)) return { kind: 'book', words: text.trim(), ...when };
  }
  if (place === 'body') {
    const page = pageAsked(text); // "ধুর এটা বাদ দাও, আমার আগের রিপোর্টগুলা দেখাও"
    if (page) return { kind: 'screen', path: page.path };
    // An eye, an ear or a tooth: the map has them only as "the head", and Veda has no page about them.
    const kind = count > 2 && !SELECT(said) && isAComplaint(text) && !conditionSaid(text, database) ? doctorKindSaid(text) : '';
    if (['eye', 'ent', 'dental'].includes(kind)) return { kind: 'not-in-veda', doctor: kind };
    // "মাথা ব্যথা" is told as an illness here too; "মাথা" alone is the part of the body.
    const told = count > 1 && !SELECT(said) ? conditionSaid(text, database) : null;
    if (told) return conditionAsked(told.condition, text, database);
    const area = areaSaid(text);
    if (area) return { kind: 'body-area', area };
    if (GO_ON(said) || plainAnswer(text) === 'yes') return { kind: 'body-continue' };
  }

  // Commands that hold everywhere.
  if (REPEAT(said)) return { kind: 'repeat' };
  if (MENU(said)) return { kind: 'menu' };
  const language = languageSaid(said, false) || (english !== said ? languageSaid(english, false) : null);
  if (language) return language;
  if (LOGOUT(said)) return { kind: 'logout' };

  // Pain in the chest, an injury, something swallowed: no page of Veda answers that, also not the page of what else was named.
  if (isBeyondVeda(text)) return VACCINE(said) && asksWhere(text) ? { kind: 'hospital-near', about: 'Vaccine' } : { kind: 'not-in-veda', doctor: '', urgent: true };
  // Which doctor to go to with it: the doctors of that kind, not the page about the illness.
  if (has(DOCTOR_FOR)) {
    const kind = doctorKindSaid(text) || doctorOf(text, database) || (['guidance', 'age'].includes(place) ? doctorOfOpen(where.search) : '');
    if (kind) return { kind: 'doctor-kind', id: kind, ...(wantsInPerson(text) ? { near: true } : {}) };
  }
  if (where.path === '/history' && LOOKED_UP(said)) {
    const told = conditionSaid(text, database)?.condition;
    const row = told && screen.lines.find((one) => one.names.some((name) => { const its = conditionSaid(name, database)?.condition; return its && sameIllness(its, told); }));
    if (row) return { kind: 'tap', index: screen.controls.indexOf(row), exact: true };
  }

  // Something named: a condition by its own name, a screen, a condition inside a sentence.
  const exact = findExactCondition(text, database);
  if (exact) return conditionAsked(exact, text, database);
  const found = conditionSaid(text, database);
  // The condition whose page is open is not asked for again by a sentence that only mentions it:
  // "এই পেজটা পড়ে শোনাও, ফিভারের জন্য কী লেখা আছে" wants the page read.
  const openNow = place === 'guidance' || place === 'age' ? new URLSearchParams(where.search || '').get('id') : '';
  const isOpen = found && openNow && (found.condition.family || found.condition.id) === openNow;
  const instead = found && otherNamed(text, found.condition, database, { refused: !isOpen });
  const named = instead ? { condition: instead, at: found.at } : isOpen ? null : found;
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
  // "রিমাইন্ডার দেখাও" on that very page: the page is meant, and not its button "রিমাইন্ডার যোগ করুন"; "নাপার রিমাইন্ডার দেখাও": that line of it.
  if (another?.path === where.path && TO_BE_SHOWN(said)) {
    const words = nameOnly(text);
    if (!words) return { kind: 'here' };
    const line = lineNamed(words, screen);
    if (line?.kind === 'tap') return { ...line, exact: false };
  }
  // A page told by what is on it ("আমার আগের রিপোর্টগুলা কই"), and a place for a test ("একটা ইসিজি করাতে হবে, কাছাকাছি কোথায় আছে").
  const page = pageAsked(text);
  if (page && page.path !== where.path) return { kind: 'screen', path: page.path, ...(page.next ? { next: page.next, quiet: true } : {}) };
  if (wishOfAPlace(text) === 'Test' && !named) return { kind: 'hospital-near', about: 'Test' };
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
  // Done with it: "থাক, লেখালেখি লাগব না, বাইর হন". And what a page is for, asked on it.
  if (!another && !ONLY_YES_OR_NO.has(said) && count <= 8 && !has(MEDICINE) && !isAComplaint(text) && leaveAsked(text)) return { kind: 'leave' };
  if (pageHelpAsked(text, { hasLines: screen.lines.length > 0, elsewhere: Boolean(another && another.path !== where.path) })) return { kind: 'page-help' };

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
  if (has(HELP) && !isAComplaint(text)) return { kind: 'help' }; // "chul pore jaitese onek, ki kora jay" tells a complaint
  // The way to a place is shown by the phone's own map, from the page of that place.
  if (wishes.includes('directions')) return { kind: 'directions' };

  // "ita rakhi deo", with a whole list in front of the person: which one? And what the visit page keeps by itself.
  if (count <= 7 && (wishes.includes('save') || KEEPS(said))) {
    if (place === 'hospitals' || place === 'doctors') return { kind: 'answer', about: 'OpenToKeep' };
    if (where.path === '/my-health/visit') return { kind: 'answer', about: 'KeptAlready' };
  }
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
    const where2 = isAComplaint(text) ? null : hospitalsSaid(text, false);
    if (where2) return where2;
  }
  // On the reminder form a medicine that is named goes into its box: "ওষুধের নাম নাপা", "নাপা".
  if (timeBox >= 0 && has(MEDICINE)) {
    const boxesForWords = screen.fields.filter((field) => ['text', 'textarea'].includes(field.type) && !field.disabled);
    const medicine = reminderSaid(text).name;
    if (boxesForWords.length === 1 && medicine) return { kind: 'fill', index: screen.fields.indexOf(boxesForWords[0]), value: medicine };
  }
  // "কমেট সকাল আটটায় আর রাত নয়টায়": a name with its hours, and no more, can only be a reminder. The app reads it back and asks.
  // Not with a part of the day alone ("বিকালে কোনো স্লট নাই"), a reading ("সকালে ১৩৫ বাই ৮৫"), or where another time is asked for.
  const told = isAComplaint(text) || count > 10 || A_READING.test(numbersToDigits(said)) || ON_SCHEDULE.test(where.path || '') || (where.path || '').startsWith('/my-health/journal') ? null : reminderSaid(text);
  const hours = told?.times.length && (!told.offered || told.times.length > 1 || has(MEDICINE) || isOfAMedicine(text));
  if (hours && !told.range && told.name && told.name.split(' ').length <= 3) return notEveryDay(text) ? { kind: 'answer', about: 'Weekly' } : { kind: 'remind', ...told };
  // "ইবনে সিনার ফোন নাম্বার দাও", and the nearest one, asked for on any screen.
  if (!isAComplaint(text) && place !== 'doctors') {
    const asked = placeAsked(text);
    if (asked) return asked;
    if (NEAREST_ONE(said) && count <= 8) return nearBy(text);
  }
  // A complaint Veda has nothing for, or a medicine with no complaint named: the person is told so and where to turn.
  if (has(MEDICINE)) return { kind: 'which-complaint' };
  if (isAComplaint(text)) return place === 'age' ? { kind: 'here' } : { kind: 'not-in-veda', doctor: doctorKindSaid(text) || doctorKindSaid(english) || '' };
  if (place === 'doctors') return { kind: 'doctor-name', words: text.trim().split(/\s+/).filter((word) => !isAround(fold(word))).join(' ') || text.trim() };
  return NOTHING;
}

/* What means that nothing was really understood, or only guessed at. */
const NOT_UNDERSTOOD = new Set(['nothing', 'search', 'doctor-name', 'hospital-place', 'chat', 'no-line', 'not-in-veda', 'which-complaint', 'which-trouble']);
/* What is written into a box, or ends the talk or calls for help, is taken from the words as they were said. */
const AS_SAID = new Set(['fill', 'fill-many', 'write', 'focus', 'stop', 'emergency', 'tap-yes', 'tap-no', 'logout-yes', 'logout-no', 'write-no', 'note']);
/* "এখন বুক করব না", "সেভ করো না", "don't delete it": a deed that is not to be done, at the end of what was said. "দেখান না" and "করে দেন না" ask
   for something ("won't you …"), so only these forms count. */
const NOT_TO_DO = new RegExp(`(?:^|\\s)(?:${['করো', 'কোরো', 'কইরো', 'করিও', 'করিস', 'করবেন', 'করবা', 'করব', 'করবো', 'করমু', 'করুম', 'দিও', 'দিয়ো', 'দিয়েন', 'দিবেন', 'দিব', 'দিবো', 'দিমু', 'মুছো', 'মুছবেন', 'মুছব', 'মুইছো', 'মুইছেন', 'পাঠাইও', 'পাঠাইয়েন', 'পাঠাবেন', 'পাঠাব',
  '(?:করতে|করা|করার|মুছতে|মোছা|পাঠাতে|দিতে|রাখতে) (?:চাই|চাইতেছি|চাচ্ছি|লাগবে|লাগব|দরকার|হবে|হইব)'].join('|')}|koro|koiro|korio|koris|korben|korba|korbo|kormu|korum|dio|diyo|diyen|diben|dibo|dimu|mucho|muchben|pathaio|pathaben|(?:korte|kora|korar|muchte|dite|rakhte) (?:chai|lagbe|lagbo|dorkar|hobe)) (?:না|নাই|নেই|na|nai)(?: (?:এখন|এখনই|আর|ভাই|আপা|প্লিজ|থাক|ekhon|vai|bhai|apa|please|plz))*[\\s।.!]*$`.normalize('NFC'), 'iu');
const DO_NOT = /^(?:no,? |please |ok,? )*(?:i |we )?(?:do not|don['’]?t|don t|never)(?: \S+){0,3} (?:book|delete|remove|erase|clear|save|cancel|confirm|send|log ?out|sign ?out|submit|add|change|set|turn)\b/i;
/* "থাক, পরে বুকিং দিবো", "thak pore add korbo, back jao": put off, and not to be done now. "দুই দিন পরে বুক করব" is a day. */
const WILL = '(?:করব|করবো|করবোনে|করমু|করুম|দিব|দিবো|দিমু|নিব|নিবো|নিমু|দেখব|দেখবো|দেখমু|দেখাব|দেখাবো|korbo|korbone|kormu|korum|dibo|dimu|nibo|nimu|dekhbo|dekhmu|dekhabo)';
const PUT_OFF = new RegExp(`(?:^|[\\s,;।])(?:পরে|পড়ে|পরেই|অন্য\\s+সময়|আরেকদিন|আরেক\\s+দিন|pore|porei|onno\\s+somoy|arekdin|later)\\s+(?:[^\\s,;।]+\\s+){0,2}?${WILL}(?=[\\s,;।.!]|$)|(?:^|\\s)(?:i will |i'll |will )?(?:book|add|do|save|delete|remove|fill|set) (?:it |this |that |them )?later(?=[\\s,.!]|$)`.normalize('NFC'), 'iu');
const SO_LONG_AFTER = /(?:দিন|ঘণ্টা|ঘন্টা|সপ্তাহ|মাস|খাওয়ার|ঘুমের|din|ghonta|soptaho|shoptaho|mash|khawar|khabar|days?|hours?|weeks?)\s+(?:পরে|পড়ে|pore|later)/iu;
/* "রেখে দাও, পরে দেখব", "বুক করে দাও, টাকা পরে দিব": what is ordered first is done now, only the rest is for later. */
const ORDERED_FIRST = new RegExp(`(?:^|\\s)(?:${['দাও', 'দেন', 'দিন', 'দিও', 'দিয়েন', 'করো', 'করেন', 'করুন', 'কইরেন', 'রাখো', 'রাখেন', 'রাখুন'].join('|')}|dao|den|din|dio|diyen|koro|koren|korun|rakho|rakhen|save|keep)(?!\\s+(?:না|নাই|na|nai))(?=[\\s,;।.!]|$)`.normalize('NFC'), 'iu');
const putOff = (text) => {
  const words = String(text || '').normalize('NFC');
  const later = PUT_OFF.exec(words);
  return Boolean(later) && !SO_LONG_AFTER.test(words) && !ORDERED_FIRST.test(words.slice(0, later.index + 1));
};
/* What may still be done of such a sentence: "…, back jao". */
const STILL_DONE = new Set(['back', 'screen', 'close', 'scroll', 'read', 'stop', 'emergency', 'guide', 'condition', 'hospital-near', 'hospital-place', 'doctor-kind', 'language', 'menu']);
const NOT_NOW = (text) => { const words = String(text || '').normalize('NFC').trim(); return (NOT_TO_DO.test(words) && !/(?:^|\s)(?:একটু|ektu)(?:\s|$)/i.test(words)) || DO_NOT.test(words); };
/* What changes, books, removes or ends something. */
const DEED_DONE = new Set(['tap', 'book', 'logout', 'line-gone', 'gone-which', 'remind', 'switch', 'check-all', 'reminder', 'sheet-yes', 'tap-yes']);

/**
 * What was meant: by the words as they were said, or by the same words in standard Bangla (dialect.js) when some of
 * them are regional, old-fashioned or typed in a hurry. What is dictated into a box is never rewritten.
 */
export function understand(text, where = {}) {
  const meaning = meant(text, where);
  // "square hospital ta khuje ekhane rakho": the list shows it, and the person is told how it is kept.
  const action = meaning.kind === 'hospital-place' && (intentsSaid(text).includes('save') || KEEPS(fold(text))) ? { ...meaning, keep: true } : meaning;
  const deed = DEED_DONE.has(action.kind) || (action.kind === 'screen' && (action.next || action.then || BOOK(fold(text))));
  if (deed && NOT_NOW(text)) return { kind: 'answer', about: 'NotDone' };
  if ((deed || ['person', 'visit-time', 'doctor-hours'].includes(action.kind)) && action.kind !== 'remind' && putOff(text)) {
    const rest = String(text).normalize('NFC').replace(PUT_OFF, ' ').trim();
    const other = rest ? meant(rest, where) : null;
    return other && STILL_DONE.has(other.kind) ? other : { kind: 'answer', about: 'NotDone' };
  }
  return action;
}
function meant(text, where) {
  const action = meaningOf(text, where);
  // "হাসপাতাল লাগবে না, ডাক্তার দেখাও": what is wanted comes after what is not.
  // The other way round: "আমার জ্বর আইছে, হাসপাতাল লাগবে না".
  const wanted = AS_SAID.has(action.kind) ? '' : NOT_THAT_BUT.exec(String(text || '').normalize('NFC'))?.[1] || besideNotWanted(text);
  if (wanted) {
    const instead = understand(wanted, where);
    if (!NOT_UNDERSTOOD.has(instead.kind) || ['which-complaint', 'which-trouble'].includes(instead.kind)) return instead;
  }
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
const FROM_A_LATER_GUESS = new Set(['stop', 'repeat', 'menu', 'help', 'language', 'ask-language', 'logout', 'logout-yes', 'logout-no', 'screen', 'age', 'age-child', 'reminder', 'step', 'leave', 'sheet-yes', 'read-medicines',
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
