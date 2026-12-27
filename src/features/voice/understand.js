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
import { ageIn, conditionSaid, guideNamed, isEmergency, isTemperature, screenIn } from './commands.js';
import { controlSaid, fieldSaid, inEnglish, ordinalSaid, switchSaid, writeSaid } from './controls.js';
import { fold, hears, yesNo } from './words.js';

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
const REPEAT = hears(['repeat', '^again', 'say again', 'say that again', 'what did you say', 'আবার বল', 'আরেকবার', 'আর একবার', 'কী বললে', 'কি বললে', '^আবার', 'abar bolo', '^abar']);
const HELP = hears(['help', 'what can i say', 'what can you do', 'what can i do', 'হেল্প', 'সাহায্য', 'কী করতে পারি', 'কি করতে পারি', 'কী বলতে পারি', 'কি বলতে পারি', 'কী বলব', 'কি বলব', 'shahajjo']);
const MENU = hears(['menu', 'main menu', 'মেনু', 'মূল মেনু']);
const LOGOUT = hears(['log out', 'logout', 'sign out', 'signout', 'log off', 'লগ আউট', 'লগআউট', 'সাইন আউট', 'লগ অফ']);

const LANGUAGE = hears(['language', 'ভাষা', 'ল্যাঙ্গুয়েজ', 'bhasha', 'vasha']);
const BANGLA = hears(['bangla', 'bengali', 'বাংলা$', 'বাংলায়$', 'বাংলাতে$']);
const ENGLISH = hears(['english', 'ইংরেজি', 'ইংলিশ', 'ইংরাজি', 'ingreji', 'inglish']);
const SPEAK = hears(['speak', 'talk', 'বল', 'কথা', 'bolo', 'kotha']);

/** A language asked for: by its name when the app has just asked, or as a command ("ইংরেজিতে বলো", "change language"). */
function languageSaid(said, asked) {
  const named = ENGLISH(said) === BANGLA(said) ? '' : ENGLISH(said) ? 'en' : 'bn'; // both named is no answer
  if (asked) return named ? { kind: 'language', language: named } : null;
  if (!LANGUAGE(said) && !(named && (SPEAK(said) || said.split(' ').length <= 2))) return null; // "বাংলাদেশ মেডিকেল" is a hospital
  return named ? { kind: 'language', language: named } : { kind: 'ask-language' };
}

/* ---------- words for one screen ---------- */
const REMINDER = hears(['reminder', 'reminders', 'alarm', 'remind', 'রিমাইন্ডার', 'রিমাইন্ড', 'অ্যালার্ম', 'মনে করিয়ে', 'ওষুধ', 'ঔষধ', 'oshudh']);
const NEXT_STEP = hears(['next', 'read', 'start', 'পরের', 'পরবর্তী', 'তারপর', 'এরপর', 'পড়ো', 'পড়ুন', 'শোনাও', 'শুরু', 'porer', 'tarpor']);
const PREVIOUS_STEP = hears(['previous', 'prev', 'আগের', 'পিছনে', 'পেছনে', 'ager']); // not "back": that leaves the guide, like the arrow at the top

const ON_MAP = hears(['map', 'ম্যাপ', 'মানচিত্র']);
const AS_LIST = hears(['list', 'তালিকা', 'লিস্ট']);
const OPEN_FIRST = hears(['call', 'phone', 'direction', 'directions', 'open', 'first one', 'কল', 'ফোন', 'ডিরেকশন', 'রাস্তা', 'প্রথমটা', 'প্রথম']);
const NEAR_ME = hears(['my location', 'near me', 'nearest', 'nearby', 'here', 'gps', 'আমার কাছে', 'কাছের', 'কাছে$', 'কাছাকাছি', 'আশেপাশে', 'নিকটস্থ', 'লোকেশন', 'অবস্থান', 'জিপিএস',
  'এখানে', 'amar kache', 'kacher', 'kachakachi']);
/* Words around a place's name that are not part of it: "মিরপুরের হাসপাতাল কোথায়" asks for "মিরপুরের". */
const AROUND_A_PLACE = new Set(['hospital', 'hospitals', 'clinic', 'clinics', 'a', 'an', 'in', 'at', 'the', 'of', 'to', 'find', 'show', 'me', 'my', 'i', 'where', 'is', 'are', 'area',
  'division', 'city', 'all', 'need', 'want', 'go', 'please', 'good', 'best',
  'হাসপাতাল', 'হাসপাতালে', 'হাসপাতালের', 'হাসপাতালগুলো', 'হসপিটাল', 'হসপিটালে', 'হসপিটালের', 'ক্লিনিক', 'কোথায়', 'দেখাও', 'দেখান', 'খুঁজে', 'খুঁজুন', 'খোঁজো', 'খুঁজছি', 'দাও', 'দিন',
  'এলাকার', 'এলাকা', 'এলাকায়', 'শহর', 'শহরের', 'বিভাগ', 'বিভাগের', 'জেলা', 'জেলার', 'আছে', 'কি', 'কী', 'কোন', 'সব', 'এর', 'আমি', 'আমার', 'আমাকে', 'একটা', 'একটি', 'ভালো',
  'যাব', 'যাবো', 'যেতে', 'চাই', 'নিয়ে', 'যাও', 'চলো', 'লাগবে', 'দরকার', 'haspatal', 'kothay', 'dekhao', 'elakar', 'jabo', 'chai'].map(fold));
const DIVISION_ENDINGS = ['', 'র', 'য়', 'তে', 'ে', 'ের'].map(fold);

/** A place asked for on the hospitals screen: near the person, a whole division, or words to look for among the names.
    `sure`: a hospital was plainly asked for ("… মেডিকেল"), so the words are a name even when Veda does not know it yet. */
function hospitalsSaid(text, sure) {
  const said = fold(text);
  if (NEAR_ME(said)) return { kind: 'hospital-near' };
  // The words are kept as they were said: only the comparison is folded, and a name is searched by its own letters.
  const words = norm(text).replace(/[^\p{L}\p{M}\d]+/gu, ' ').trim().split(' ').filter((word) => word && !AROUND_A_PLACE.has(fold(word)));
  if (!words.length) return null;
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
const BACK = hears(['back', 'go back', 'ফিরে যাও', 'ফিরে যান', 'ফিরে চলো', 'পিছনে', 'পেছনে', 'আগের পেজ', 'আগের পাতা', 'আগের স্ক্রিন', 'ব্যাক', 'fire jao', 'pichone jao']);
const TO_TOP = hears(['top', 'একদম উপরে', 'একদম ওপরে', 'সবার উপরে', 'শুরুতে']);
const TO_BOTTOM = hears(['bottom', 'একদম নিচে', 'একদম নীচে', 'সবার নিচে', 'শেষে']);
const DOWN = hears(['scroll down', 'scroll', 'go down', 'down', 'নিচে', 'নীচে', 'স্ক্রল', 'আরও দেখাও', 'আরো দেখাও', 'niche']);
const UP = hears(['scroll up', 'go up', 'up', 'উপরে', 'ওপরে', 'upore']);
const READ = hears(['read', 'read this', 'read it', 'read aloud', 'পড়ো', 'পড়ুন', 'পড়ে শোনাও', 'পড়ে দাও', 'শোনাও', 'কী লেখা', 'কি লেখা', 'কী আছে', 'কি আছে', 'poro', 'pore shonao']);
const READ_ON = hears(['more', 'read more', 'read on', 'আরও পড়ো', 'আরো পড়ো', '^আরও', '^আরো', 'তারপর']);
const NOTHING_ON_SCREEN = { controls: [], fields: [], lines: [], sheet: false };

/* ---------- small talk ---------- */
const GREETING = hears(['hello', 'hi', 'hey', 'salam', 'assalamu alaikum', 'হ্যালো', 'হাই$', 'হেলো', 'আসসালামু আলাইকুম', 'সালাম', 'নমস্কার', 'আদাব']);
const THANKS = hears(['thanks', 'thank you', 'ধন্যবাদ', 'থ্যাংক ইউ', 'থ্যাংকস', 'dhonnobad']);
const UNWELL = hears(['sick', 'unwell', 'not feeling well', 'feeling bad', 'অসুস্থ', 'শরীর খারাপ', 'শরীর ভালো না', 'ভালো লাগছে না', 'খারাপ লাগছে', 'oshustho', 'shorir kharap']);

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
const conditionAsked = (condition, text) => ({ kind: 'condition', condition, age: ageIn(text, { bare: false }) });

export function understand(text, where = {}) {
  const said = fold(text);
  if (!said) return NOTHING;
  const place = placeOf(where);
  const database = everyCondition(where.added);
  const screen = where.screen || NOTHING_ON_SCREEN;
  const short = said.split(' ').length <= 4;

  // A switch that is named is set, also by "… বন্ধ করো", which alone turns the voice off.
  const flip = switchSaid(text, screen.controls);
  if (flip) return { kind: 'switch', ...flip };
  // With a sheet open, "বন্ধ করো" closes the sheet: that is what the person is looking at.
  if (STOP(said) && short) return screen.sheet && CLOSE(said) && !VOICE(said) ? { kind: 'close' } : { kind: 'stop' };
  if (isEmergency(text, { firstAid: place === 'first-aid' || place === 'guide' })) return { kind: 'emergency' };

  // A question the app is waiting on.
  if (where.asked === 'logout') {
    const answer = yesNo(text);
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
    const answer = yesNo(text);
    if (answer) return { kind: answer === 'yes' ? 'tap-yes' : 'tap-no' };
  }
  // "What goes into this box?": whatever is said next is written, unless it is a plain "no".
  if (where.asked === 'write') return yesNo(text) === 'no' && said.split(' ').length <= 2 ? { kind: 'write-no' } : { kind: 'write', value: text.trim() };

  // A box named together with what to write in it: "নাম রহিম উদ্দিন". Nothing those words could otherwise mean is more exact.
  const box = fieldSaid(text, screen.fields);
  if (box?.value) return { kind: 'fill', index: box.index, value: box.value };
  // "লেখো …" is written down, whatever the words after it could otherwise mean ("লেখো সাথে বমিও হচ্ছে" is a note, not a wish to look up vomiting).
  const written = writeSaid(text);
  if (written) return { kind: 'write', value: written };
  // A sheet is open: what it offers is what the person is looking at, so its own lines come before anything else
  // their words could mean ("হৃদরোগ" is the line of the sheet, not a new search for heart doctors behind it).
  const onSheet = screen.sheet ? controlSaid(text, screen.controls) : null;
  if (onSheet) return { kind: 'tap', ...onSheet };

  // An injury is first aid wherever it is said: on the doctors' screen "হাড় ভেঙে গেছে" is not a wish for a bone doctor.
  const guide = guideNamed(text, { added: where.guides });
  if (guide) return { kind: 'guide', id: guide.id };

  // What this screen asked for.
  if (place === 'age') {
    const age = ageIn(text);
    const vague = age.startsWith('which');
    // "শিশু ডাক্তার দেখাবো" asks for a doctor; "শিশু" alone answers the question.
    if (age && !(vague && screenIn(text))) return { kind: 'age', age };
    if (!age && isTemperature(text)) return { kind: 'temperature' };
  }
  if (place === 'guidance' && REMINDER(said)) return { kind: 'reminder' };
  if (place === 'guide') {
    if (NEXT_STEP(said)) return { kind: 'step', action: 'next' };
    if (PREVIOUS_STEP(said)) return { kind: 'step', action: 'prev' };
  }
  if (place === 'first-aid') {
    const asked = guideNamed(text, { loose: true });
    if (asked) return { kind: 'guide', id: asked.id };
  }
  if (place === 'hospitals') {
    if (ON_MAP(said)) return { kind: 'hospital-view', view: 'map' };
    if (AS_LIST(said)) return { kind: 'hospital-view', view: 'list' };
    if (OPEN_FIRST(said)) return { kind: 'hospital-open' };
    if (NEAR_ME(said)) return { kind: 'hospital-near' };
  }
  if (place === 'hospital' && OPEN_FIRST(said)) return { kind: 'hospital-call' };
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
  const language = languageSaid(said, false);
  if (language) return language;
  if (LOGOUT(said)) return { kind: 'logout' };

  // Something named: a condition by its own name, a screen, a condition inside a sentence.
  const exact = findExactCondition(text, database);
  if (exact) return conditionAsked(exact, text);
  const named = conditionSaid(text, database);
  // The name of a screen, also an English one read aloud and written in Bangla letters ("মাই হেলথ"). That second
  // reading only when no condition was named: "বুক" is the chest in "বুক জ্বালা করছে", and "book" nowhere in it.
  const another = screenIn(text) || (named ? null : screenIn(inEnglish(text)));
  // Both in one sentence: the one named last is what is wanted ("জ্বর হয়েছে, ডাক্তার দেখাবো"; "ডাক্তার বলেছে ডেঙ্গু").
  if (named && (!another || another.weak || named.at > another.at)) return conditionAsked(named.condition, text);

  // Something on this screen, by its name. This comes before the name of another screen: "রিমাইন্ডার যোগ করুন" is the
  // button in front of the person, not a wish to see the reminders.
  const control = controlSaid(text, screen.controls);
  if (control?.exact) return { kind: 'tap', ...control };
  // A box named and nothing after it: the app asks what to write. Its whole name beats part of a button's ("নোট" is
  // the box, not the "নোট সংরক্ষণ" button).
  if (box) return { kind: 'focus', index: box.index };
  if (control) return { kind: 'tap', ...control };
  const nth = ordinalSaid(text);
  if (nth !== null && screen.lines.length) {
    const line = screen.lines.at(nth);
    return line ? { kind: 'tap', index: screen.controls.indexOf(line), exact: true } : { kind: 'no-line' };
  }
  if (another) return screenAsked(another.path, text, where);
  if (HELP(said)) return { kind: 'help' };

  // What a hand does to any screen: go back, scroll, read.
  if (short) {
    if (BACK(said)) return { kind: 'back' };
    if (TO_TOP(said)) return { kind: 'scroll', to: 'top' };
    if (TO_BOTTOM(said)) return { kind: 'scroll', to: 'bottom' };
    if (DOWN(said)) return { kind: 'scroll', to: 'down' };
    if (UP(said)) return { kind: 'scroll', to: 'up' };
    if (READ_ON(said)) return { kind: 'read', more: true };
    if (READ(said)) return { kind: 'read', more: false };
    if (screen.sheet && CLOSE(said)) return { kind: 'close' };
  }

  // Small talk, before the search: "না" must not become a search for everything that begins with it.
  if (GREETING(said)) return { kind: 'chat', about: 'greeting' };
  if (THANKS(said)) return { kind: 'chat', about: 'thanks' };
  if (UNWELL(said)) return { kind: 'chat', about: 'unwell' };
  if (yesNo(text) && said.split(' ').length <= 3) return { kind: 'chat', about: 'ok' };
  if (searchConditions(text, { limit: 1, database }).length) return { kind: 'search', words: text.trim() };

  // Last of all, what only this screen can make sense of: another age, a place's name, a doctor's name.
  if (place === 'guidance') {
    const age = ageIn(text, { bare: false });
    if (age && !age.startsWith('which')) return { kind: 'age', age };
  }
  if (place === 'hospitals') return hospitalsSaid(text, false) || NOTHING;
  if (place === 'doctors') return { kind: 'doctor-name', words: text.trim() };
  return NOTHING;
}

/* A later guess of the recogniser may stand in for the first only as one of these: a command, an answer to what the
   app asked, a first-aid guide or the call for help, where waiting for the person to say it again costs the most.
   Never a disease: that leads to medicines, and only what was most likely said may choose them. */
const FROM_A_LATER_GUESS = new Set(['stop', 'repeat', 'menu', 'help', 'language', 'ask-language', 'logout', 'logout-yes', 'logout-no', 'screen', 'age', 'age-child', 'reminder', 'step',
  'emergency', 'guide', 'hospital-view', 'hospital-open', 'hospital-near', 'hospital-division', 'book', 'doctor-kind', 'body-area', 'body-continue',
  'switch', 'tap-yes', 'tap-no', 'back', 'scroll', 'close', 'read']);
const NOT_UNDERSTOOD = new Set(['nothing', 'search', 'doctor-name', 'hospital-place', 'chat', 'no-line']);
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
  for (const text of guesses.slice(1)) {
    const action = understand(text, where);
    if (clearEnough(action)) return { text, action };
  }
  return first;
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
