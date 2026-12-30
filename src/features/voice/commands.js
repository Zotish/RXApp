/* What a typed or spoken command names: a screen, a call for help, a first-aid guide, a condition, an age.
   Plain data so it can be tested; understand.js puts these together.
   Bangla first, because Veda is for Bangladesh. Each list has Bangla as it is spoken, the English words people mix
   into Bangla as the recogniser writes them ("ডক্টর", "ক্লিনিক"), Bangla typed in English letters ("daktar"), and English. */
import { firstAidGuides } from '../../data/firstAidGuides.js';
import { AGE_GROUPS, aliasesOf, findExactCondition, nameMatches, norm, searchable, searchConditions } from '../conditions/conditionSearch.js';
import { complaintSaid, isBeyondVeda, isNoWound, needsHelpNow } from './complaints.js';
import { NUMBER_WORDS, asEnglish, fold, hears, numbersToDigits, terms } from './words.js';

/* ---------- screens ---------- */
/* Checked in order, so more specific phrases come first. `weak`: a word that names a screen only when nothing else
   was meant ("ওষুধ" opens the reminders, but "জ্বরের ওষুধ" is about the fever). */
const ROUTES = [
  ['/follow-ups', ['follow up', 'follow ups', 'followup', 'ফলো আপ', 'ফলোআপ']],
  ['/reminders', ['reminder', 'reminders', 'রিমাইন্ডার', 'রিমাইন্ড']],
  // "আজ" alone is the Today screen; inside a sentence it is only a word ("আজ সকাল থেকে জ্বর").
  ['/my-health/today', ['^today', '^আজ', '^আজকে', 'care task', 'care tasks', 'আজকের কাজ', 'আজকের তালিকা', 'ajker kaj', 'ajker kaaj', 'aajker kaj']],
  ['/family', ['family', 'পরিবার', 'ফ্যামিলি', 'poribar', 'paribar']],
  // Papers a person keeps (a prescription, a test report) are documents; "report" alone is Veda's own health report.
  ['/documents', ['prescription', 'prescriptions', 'test report', 'test reports', 'প্রেসক্রিপশন', 'টেস্টের রিপোর্ট', 'টেস্ট রিপোর্ট', 'পরীক্ষার রিপোর্ট', 'রিপোর্টের ফাইল', 'prescription gula', 'test er report']],
  ['/report', ['health report', 'report', 'স্বাস্থ্য রিপোর্ট', 'রিপোর্ট']],
  ['/documents', ['document', 'documents', 'নথি', 'ডকুমেন্ট', 'কাগজপত্র', 'nothi']],
  ['/saved', ['saved', 'saved care', 'things i saved', 'i saved', 'i have saved', 'i kept', 'সংরক্ষিত', 'সেভ করা', 'সেভড', 'সেভ…রাখছি', 'সেভ…রেখেছি', 'সেভ…করছি', 'সেভ…করেছি', 'সেভ…সেগুলো', 'রেখে দিছি', 'যা রাখছি', 'রেখে দিছিলাম', 'রেখে দিয়েছিলাম', 'রেখে দিয়েছি', 'save kora', 'save korsi', 'save korechi', 'songrokkhito']],
  ['/my-health/journal', ['journal', 'diary', 'ডায়েরি', 'ডাইরি', 'জার্নাল']],
  ['/first-aid', ['first aid', 'firstaid', 'প্রাথমিক চিকিৎসা', 'ফার্স্ট এইড', 'ফাস্ট এইড', 'prathomik chikitsha', 'prathomik chikitsa', 'prathomik chikissha']],
  ['/nearby', ['nearby', 'hospital', 'hospitals', 'clinic', 'হাসপাতাল', 'হসপিটাল', 'ক্লিনিক', 'মেডিকেল', 'কাছাকাছি', 'medical college', 'medical', 'haspatal', 'hashpatal', 'hospatal', 'hashpatale', 'kachakachi']],
  // "When is my turn?" is about a visit already booked; "book" and "সিরিয়াল" alone ask for a new one.
  ['/appointments', ['my appointment', 'my appointments', 'সিরিয়াল কবে', 'সিরিয়াল কখন', 'আমার অ্যাপয়েন্টমেন্ট', 'serial kobe', 'serial kokhon']],
  ['/teleconsultation', ['book', 'booking', 'বুক কর', 'বুকিং', 'সিরিয়াল', 'book koro', 'buk koro', 'serial']],
  ['/appointments', ['appointment', 'appointments', 'অ্যাপয়েন্টমেন্ট', 'এপয়েন্টমেন্ট', 'অ্যাপয়েনমেন্ট']],
  ['/teleconsultation', ['doctor', 'doctors', 'specialist', 'cardiologist', 'dentist', 'pediatrician', 'paediatrician', 'gynaecologist', 'gynecologist', 'dermatologist', 'neurologist', 'psychiatrist', 'urologist',
    'ডাক্তার', 'ডাক্তর', 'ডক্টর', 'ডাক্টার', 'চিকিৎসক', 'বিশেষজ্ঞ', 'স্পেশালিস্ট', 'কার্ডিওলজিস্ট', 'ডেন্টিস্ট', 'টেলিকনসালটেশন', 'teleconsultation', 'daktar', 'dakter', 'daktor', 'bisheshoggo', 'bisesoggo']],
  // "শরীর" alone is not the body map: "শরীর খারাপ লাগছে" is a complaint. "ব-দ্বীপ" is how the recogniser has written "বডি ম্যাপ".
  ['/body-map', ['body map', 'bodymap', 'body area', 'body picture', 'body pic', 'body…pic', 'body…picture', 'where it hurts', 'where it is hurting', 'where the pain is', 'শরীর…ছবি', 'বডি…ছবি', 'বডির…পিক', 'কোথায় ব্যথা…দেখ', 'কই ব্যথা…দেখ', 'kothay betha…dekh*', 'dekh*…kothay betha', 'picture of the body', 'body diagram', 'বডি ম্যাপ', 'বডিম্যাপ', 'শরীরের ম্যাপ', 'শরীরের অংশ', 'শরীরের ছবি', 'বডির ছবি', 'বডি পিকচার', 'ব দ্বীপ', 'বদ্বীপ',
    'shorirer chobi', 'sorirer chobi', 'body r chobi', 'bodyr chobi', 'body chobi']],
  ['/history', ['history', 'search before', 'did i search', 'i searched', 'i looked', 'previous search', 'past search', 'old search', 'আগের সার্চ', 'আগের খোঁজ', 'আগে যা', 'searched before', 'looked up before', 'looked at before', 'checked before', 'ইতিহাস', 'হিস্ট্রি', 'আগে…খুঁজ', 'আগে…দেখেছ', 'আগে…দেখছ', 'আগে…সার্চ', 'itihash', 'itihas', 'age…khuj*', 'age…dekhs*', 'age…dekhech*', 'age…search*']],
  ['/profile/language', ['language', 'ভাষা', 'ল্যাঙ্গুয়েজ', 'bhasha', 'vasha']],
  ['/settings/voice-alerts', ['voice alert', 'voice alerts', 'ভয়েস অ্যালার্ট']],
  ['/settings', ['setting', 'settings', 'সেটিংস', 'সেটিং']],
  ['/chamber', ['chamber', 'চেম্বার']],
  ['/my-health', ['my health', 'dashboard', 'আমার স্বাস্থ্য', 'ড্যাশবোর্ড', 'ড্যাসবোর্ড', 'amar shastho', 'amar sastho', 'amar shasthyo']],
  ['/profile', ['profile', 'প্রোফাইল', 'প্রফাইল']],
  ['/login', ['login', 'log in', 'sign in', 'sign up', 'register', 'my account', 'লগইন', 'লগিন', 'লগ ইন', 'সাইন ইন', 'সাইন আপ', 'রেজিস্টার', 'অ্যাকাউন্টে ঢুক', 'একাউন্টে ঢুক', 'অ্যাকাউন্টে লগ', 'account e dhuk*', 'account a dhuk*']],
  // "হোম" as a whole word: "হোমিওপ্যাথি" is not the home screen.
  ['/', ['home', 'main page', 'main screen', 'first page', 'first screen', 'start page', 'home page', 'home screen', 'হোম$', 'হোমে$', 'হোমপেজ', 'হোম পেজ', 'হোম স্ক্রিন', 'মূল পৃষ্ঠা', 'মূল পাতা', 'প্রথম পাতা', 'প্রথম পেজ', 'প্রথম স্ক্রিন',
    'মেইন পেজ', 'মেইন স্ক্রিন', 'মেইন মেনু', 'prothom page', 'prothom pata', 'main page a', 'home e', 'home a']],
  ['/symptom-checker', ['symptom', 'symptoms', 'লক্ষণ', 'উপসর্গ', 'সিম্পটম', 'lokkhon', 'lokkhon check']],
].map(([path, words, { weak = false } = {}]) => ({ path, at: terms(words), weak }));

const CAME_FROM_AFTER = /^\S+(?: \S+)? (?:থেকে|হতে|theke) /;
/** "Family medicine" is a specialty, not the family screen. */
const asCommand = (text) => fold(text).replace(/\bfamily medicine\b/g, ' ').replace(/\s+/g, ' ').trim();

/** The screen a command names and where in the words it does, or null. Does not look at conditions. */
export function screenIn(text) {
  let said = asCommand(text);
  // A screen named as where one comes from is not where one goes: "প্রোফাইল থেকে সাইন ইন এ যাও", "from the profile". It is taken out first.
  for (let i = 0; i < 3; i += 1) {
    const padded = ` ${said} `;
    const from = ROUTES.map((route) => route.at(said)).filter((at) => at >= 0 && CAME_FROM_AFTER.test(padded.slice(at + 1)));
    if (!from.length) break;
    const at = Math.min(...from);
    said = `${padded.slice(0, at + 1)} ${padded.slice(at + 1).replace(CAME_FROM_AFTER, '')}`.replace(/\s+/g, ' ').trim();
  }
  said = said.replace(/\bfrom(?: the| my)? \S+/g, ' ').replace(/\s+/g, ' ').trim();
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
   The clinic's doctor should read these two lists once. */
/* The person asks for the call itself. This comes before everything. */
const CALL_FOR_HELP = hears([
  'গাড়ি ডাক', 'গাড়ি…নম্বর', 'গাড়ি…নাম্বার', 'gari dak*', 'gari…number', 'gari…nambar', '999$', 'nine nine nine', 'triple nine', 'নয় নয় নয়', 'নাইন নাইন নাইন', 'ট্রিপল নাইন', 'ambulance', 'ambulence', 'ambulans', 'fire service', 'police',
  'অ্যাম্বুলেন্স', 'এম্বুলেন্স', 'এ্যাম্বুলেন্স', 'আম্বুলেন্স', 'বাঁচাও', 'বাঁচান', 'আগুন লেগেছে', 'আগুন ধরেছে', 'ফায়ার সার্ভিস', 'পুলিশ', 'bachao', 'bacao',
]);
/* The person says how bad it is. When an injury that has a first-aid guide is named in the same breath ("সাপে কামড়েছে,
   ইমার্জেন্সি"), the guide opens, because it says what to do this minute and when to call; said alone, these open the call. */
const SERIOUS = hears([
  'emergency', 'heart attack', 'stroke', 'not breathing', 'cant breathe', 'can t breathe', 'cannot breathe', 'unable to breathe', 'stopped breathing',
  'ইমারজেন্সি', 'ইমার্জেন্সি', 'এমারজেন্সি', 'জরুরি', 'হার্ট অ্যাটাক', 'হার্ট এটাক', 'হার্টঅ্যাটাক', 'স্ট্রোক', 'শ্বাস নিচ্ছে না', 'নিঃশ্বাস নিচ্ছে না', 'নিশ্বাস নিচ্ছে না',
  'শ্বাস নিতে পারছ', 'নিঃশ্বাস নিতে পারছ', 'নিশ্বাস নিতে পারছ', 'শ্বাস নিতে পারতেছ', 'শ্বাস বন্ধ হয়ে', 'দম নিতে পারছ', 'joruri', 'jaruri', 'shash nite parch*', 'shash nite parte*', 'shash nite pars*',
]);
/** On a first-aid screen "call" can only mean the emergency number. */
const CALL = hears(['call', 'phone', 'কল$', 'কলটা', 'ফোন']); // not "কলেজ", "কলেরা"; "মেডিকেল কলেজ" is no call
const HEAT_STROKE = /heat ?stroke|hit stroke|হিট ?স্ট্রোক/g;
const withoutHeatStroke = (text) => fold(text).replace(HEAT_STROKE, ' '); // heat stroke has its own guide

/** Words that ask for the emergency call itself: "ambulance", "999", "বাঁচাও". */
export const callsForHelp = (text) => CALL_FOR_HELP(withoutHeatStroke(text));

/** Words that mean a call for help, not a screen: "ambulance", "999", "emergency". `firstAid`: said on a first-aid screen. */
export function isEmergency(text, { firstAid = false } = {}) {
  const said = withoutHeatStroke(text);
  return CALL_FOR_HELP(said) || SERIOUS(said) || needsHelpNow(text) || (firstAid && CALL(said));
}

/* ---------- first aid ---------- */
/* Other words for a first-aid guide. `loose` ones are single everyday words ("রক্ত", "গরম"): they count only on the
   first-aid screen, where the person was asked what happened. Elsewhere "রক্ত পরীক্ষা" is a blood test. */
const GUIDE_WORDS = {
  choking: {
    said: ['choke', 'choked', 'choking', 'stuck…throat', 'throat…stuck', 'শ্বাসরোধ', 'চোকিং', 'গলায়…আটক', 'গলাতে…আটক', 'গলায়…বেঁধ', 'গলায়…বিঁধ', 'গলায়…কাঁটা', 'গলাত…কাঁটা', 'গলার ভিতর…কাঁটা', 'কাঁটা…গলায়', 'কাঁটা গিল', 'fish bone', 'fishbone', 'golay…kata', 'golai…kata', 'macher kata…gol*', 'শ্বাসনালী…আটক', 'খাবার…আটক',
      'golay…atk*', 'golai…atk*', 'golay…aatk*', 'golai…aatk*', 'gola…atk*', 'golay…badh*'],
    loose: ['দম বন্ধ', 'দম আটকে', 'আটকে গেছে', 'atke geche'],
  },
  bleeding: {
    said: ['কেটে গেলে', 'কাইটা গেলে', 'কাটা গেলে', 'কেটে যায়', 'kete gele', 'kata gele', 'kaita gele', 'gets cut', 'get a cut', 'got a cut', 'bleeding', 'bleed', 'bleeds', 'রক্তপাত', 'রক্তক্ষরণ', 'রক্ত পড়ছে', 'রক্ত পড়তেছে', 'রক্ত পড়া', 'রক্ত বের', 'রক্ত ঝর', 'রক্ত বন্ধ হচ্ছে না',
      'রক্ত…বন্ধ কর', 'রক্তটা…বন্ধ কর', 'stop the blood', 'stop the bleeding', 'stop bleeding', 'blood…stop*', 'cut…blood', 'deep cut', 'cut my finger', 'cut my hand', 'finger…cut', 'রক্ত…বন্ধ হচ্ছে না', 'রক্ত…বন্ধ হয় না', 'রক্ত…থামে না', 'রক্ত…থামতেছে না', 'rokto…bondho', 'rokto…tham*', 'কেটে ফেল', 'কেটে গেছে', 'কেটে গিয়েছে', 'কেটে গেল', 'কেটে রক্ত', 'রক্ত…পড়ছ', 'রক্ত…পড়তেছ', 'রক্ত…ঝর', 'রক্ত…বের হ', 'রক্ত…থামছ', 'অনেক রক্ত', 'ব্লিডিং', 'lot of blood', 'blood…coming', 'rokto porche', 'rokto porse',
      'rokto pore', 'rokto ber', 'roktopat', 'rokto…porch*', 'rokto…porse', 'rokto…porte*', 'kete geche', 'kete gese', 'kete gelo', 'kete gece'],
    loose: ['রক্ত', 'কাটা', 'blood', 'cut', 'rokto'],
  },
  drowning: {
    // A pond, a canal, a bucket: somebody fell in, or was pulled out. "পানিতে পড়ে গেছে" needs the person said with it, or it is the phone.
    said: ['drown', 'drowned', 'drowning', 'পানিতে ডুব', 'পানিতে ডোবা', 'পানিতে ডুইব', 'ডুবে গেছে', 'ডুবে গিয়েছে', 'ডুবে যাচ্ছে', 'ডুইবা গে', 'ডুইব্যা গে', 'পুকুরে পড়', 'পুকুরে পইড়', 'পুকুরে ডুব', 'পুকুর থেকে তুল', 'পুকুর থেইকা তুল', 'পানি থেকে তুল', 'পানি থেইকা তুল', 'খালে পড়', 'খালে পইড়', 'নদীতে পড়', 'নদীতে পইড়',
      'ডোবায় পড়', 'ডোবায় পইড়', 'কুয়ায় পড়', 'বালতিতে পড়', 'বালতির পানিতে', 'বাচ্চা…পানিতে পড়', 'বাচ্চা…পানিতে পইড়', 'ছেলে…পানিতে পড়', 'মেয়ে…পানিতে পড়', 'পোলা…পানিতে পইড়', 'মাইয়া…পানিতে পইড়', 'মানুষ…পানিতে পড়', 'panite dube', 'panite dub', 'dube geche', 'dube gese', 'duiba gese', 'pukure por*', 'pukure poi*',
      'pukur e por*', 'pukure dub*', 'pukur theke tul*', 'khale por*', 'nodite por*', 'baccha…panite por*', 'baccha…panite poi*', 'chele…panite por*', 'meye…panite por*', 'pola…panite poi*', 'fell in the pond', 'fell into the pond', 'fell in a pond', 'fell into a pond', 'fell in the river', 'fell into the river', 'fell in the water', 'fell into the water',
      'fell into water', 'fell in water', 'fell in the canal', 'pulled…from the water', 'pulled…out of the water', 'pulled…from the pond', 'pulled…out of the pond'],
    loose: ['ডুবে', 'ডোবা', 'dube'],
  },
  electric_shock: {
    said: ['electrocuted', 'electric shock', 'electric current', 'কারেন্ট লেগেছে', 'কারেন্ট ধরেছে', 'কারেন্টে$', 'কারেন্ট শক', 'কারেন্টের শক', 'শক খেয়েছে', 'শক লেগেছে',
      'ইলেকট্রিক শক', 'বৈদ্যুতিক শক', 'বিদ্যুৎস্পৃষ্ট', 'বিদ্যুতের শক', 'কারেন্ট…ধর', 'কারেন্টে…ধর', 'কারেন্ট…লাগ', 'কারেন্ট…লেগ', 'got a shock', 'got shock', 'got…shock', 'current…shock', 'touched…wire', 'কারেন্ট…শক', 'electric…shock', 'current legeche', 'current lagse',
      'current e shock', 'current…dhor*', 'current…lag*', 'current…leg*', 'karent…dhor*', 'karent legeche', 'shock kheyeche', 'shok kheyeche'],
    loose: ['কারেন্ট', 'বিদ্যুৎ', 'বিদ্যুত', 'শক', 'shock', 'current', 'electric'],
  },
  snake_bite: {
    // "সাপ" in its own forms only: "সাপ্তাহিক" is weekly.
    said: ['snake', 'snakes', 'snakebite', 'সাপ$', 'সাপে$', 'সাপের$', 'সাপটা$', 'স্নেক', 'shap…kam*', 'shape…kam*', 'shaper…kam*', 'sap…kam*', 'sape…kam*', 'shap…ket*', 'shape…ket*', 'shape…kat*',
      'sap…kat*', 'sape…kat*', 'shap…kat*', 'sap…ket*', 'sape…ket*'],
    loose: ['কামড়', 'bite', 'shap', 'shape', 'sap'],
  },
  heatstroke: { said: ['heatstroke', 'heat stroke', 'হিট স্ট্রোক', 'হিটস্ট্রোক', 'hit stroke'], loose: ['গরম', 'heat'] },
  seizure: { said: ['seizure', 'seizures', 'fits', 'convulsion', 'convulsions', 'খিঁচুনি', 'মৃগী', 'khichuni', 'kichuni', 'khicuni', 'mrigi'], loose: ['fit'] },
  burns: {
    said: ['burn', 'burns', 'burnt', 'burned', 'scald', 'scalded', 'পোড়া', 'পুড়ে', 'পুড়ছে', 'ঝলসে', 'pure geche', 'pure gese', 'pure gelo', 'pure gache', 'agune pure', 'agune pora'],
    loose: ['আগুন', 'pora', 'agun', 'ফোসকা', 'ফোস্কা', 'blister', 'blisters', 'foska'],
  },
  fracture: {
    said: ['fracture', 'fractured', 'broken bone', 'broken arm', 'broken leg', 'broken hand', 'arm…broken', 'hand…broken', 'leg…broken', 'bone…broken', 'হাড়$…ভেঙ', 'হাড়$…ভাঙ', 'হাড়ের$…ভেঙ', 'হাত$…ভেঙ', 'হাত$…ভাঙ',
      'হাতটা$…ভেঙ', 'হাতটা$…ভাঙ', 'হাতের$…ভেঙ', 'পা$…ভেঙ', 'পা$…ভাঙ', 'পায়ের$…ভেঙ', 'হাত$…ব্রোকেন', 'পা$…ব্রোকেন', 'হাড়$…ব্রোকেন', 'ফ্র্যাকচার', 'ফ্রাকচার', 'ফ্রেকচার', 'har bhenge', 'har venge', 'haar bhenge', 'har bhanga', 'hat bhenge', 'pa bhenge',
      'hat…bheng*', 'hat…veng*', 'haat…bheng*', 'haat…veng*', 'hat…bhang*', 'hat…vang*', 'pa…bheng*', 'pa…veng*', 'har…veng*', 'har…bheng*'],
    loose: ['হাড়$', 'ভাঙা', 'ভেঙে', 'ভেঙ্গে', 'broken', 'bhenge', 'venge'],
  },
  fainting: {
    said: ['faint', 'fainted', 'fainting', 'unconscious', 'passed out', 'senseless', 'অজ্ঞান', 'অচেতন', 'জ্ঞান হার', 'জ্ঞান নেই', 'জ্ঞান নাই', 'বেহুঁশ', 'হুঁশ নেই', 'হুঁশ নাই', 'সেন্সলেস', 'সেন্স নেই', 'সেন্স নাই',
      'oggan', 'ogyan', 'ogan', 'behush', 'sense nai', 'sense nei', 'senseless'],
    loose: [],
  },
};
/* "রোদে গাড়ি চালাইয়া মাথা ঘুরাইতেছে", "rod e khelte giye pore gese": the sun or the heat, and somebody overcome by it. A headache alone is not enough. */
const IN_THE_SUN = hears(['রোদ', 'রৌদ্র', 'কড়া গরমে', 'প্রচণ্ড গরমে', 'প্রচন্ড গরমে', 'অতিরিক্ত গরমে', 'বেশি গরমে', 'in the sun', 'under the sun', 'hot sun', 'too much heat', 'rod e', 'rode', 'roude', 'rodre', 'rodde', 'roddur*']);
const OVERCOME = hears(['মাথা ঘুর', 'মাথা ঘোর', 'মাথা চক্কর', 'মাথাটা ঘুর', 'মাথা…ঘুর', 'চোখে ঝাপসা', 'ঝাপসা দেখ', 'অজ্ঞান', 'জ্ঞান হার', 'বেহুঁশ', 'পড়ে গে', 'পড়ে গি', 'পইড়া গে', 'ঢলে পড়', 'লুটিয়ে', 'ঘাম বন্ধ', 'dizzy', 'fainted', 'faint', 'collapsed', 'collapse', 'passed out', 'unconscious', 'blurred', 'fell down', 'confused',
  'matha ghur*', 'matha gur*', 'matha…ghur*', 'oggan', 'pore gese', 'pore geche', 'pore gelo', 'poira gese', 'behush', 'jhapsa']);
const GUIDES = firstAidGuides.map((guide) => {
  const { said = [], loose = [] } = GUIDE_WORDS[guide.id] || {};
  return { guide, said: hears([guide.title, guide.translations.bn.title, ...said]), loose: hears(loose) };
});
/* A loose word has another sense beside these: a dog's bite is no snake's, "রক্ত পরীক্ষা" is a test, "গলা ভাঙা" a hoarse voice, "শরীর গরম" a fever. A
   thorn ("কাঁটা") is folded into the word for a cut, so it is looked for as it was written. */
const OTHER_SENSE = {
  snake_bite: hears(['কুকুর', 'কুত্তা', 'কুত্তায়', 'বিড়াল', 'বিলাই', 'বানর', 'বান্দর', 'শিয়াল', 'শেয়াল', 'ইঁদুর', 'বেজি', 'গরু', 'ঘোড়া', 'মানুষ', 'বাচ্চায়', 'পোকা', 'মৌমাছি', 'মউমাছি', 'বোলতা', 'ভিমরুল', 'ভীমরুল', 'পিঁপড়া', 'পিপড়া', 'মশা', 'মাছি', 'বিছা', 'বিচ্ছু', 'জোঁক', 'মাকড়', 'ছারপোকা', 'কেন্নো',
    'dog', 'dogs', 'cat', 'monkey', 'fox', 'rat', 'human', 'insect', 'insects', 'bee', 'wasp', 'ant', 'ants', 'mosquito', 'mosquitoes', 'scorpion', 'spider', 'bug', 'kukur*', 'kutta*', 'biral*', 'bilai*', 'banor*', 'bandor*', 'shiyal*', 'indur*', 'poka*', 'moumachi*', 'bolta*', 'pipra*', 'mosha*', 'bicchu*']),
  bleeding: hears(['চাপ', 'রক্তচাপ', 'পরীক্ষা', 'টেস্ট', 'গ্রুপ', 'শূন্য', 'রক্তশূন্য', 'রক্তস্বল্পতা', 'স্বল্পতা', 'কমে গে', 'কম$', 'দান', 'রক্তদান', 'রক্ত দিতে', 'রক্ত দিব', 'রক্ত লাগ', 'চোখ', 'কান$', 'কানে', 'কানের', 'জমছ', 'জমসে', 'জমে', 'জমাট',
    'pressure', 'sugar', 'test', 'group', 'donate', 'donation', 'count', 'anemia', 'anaemia', 'hair', 'eye', 'ear', 'porikkha', 'porikha', 'chok*', 'chokh*', 'kan', 'kaner', 'kane', 'jomat']),
  fracture: hears(['গলা', 'ঘুম', 'স্বর', 'মন$', 'মনটা', 'জ্বর', 'voice', 'sleep', 'heart', 'gola', 'ghum', 'mon']),
  heatstroke: hears(['শরীর', 'শরীল', 'শইল', 'গা$', 'গাও', 'গায়ে', 'কপাল', 'মাথা', 'হাত', 'পেট', 'র‍্যাশ', 'ঘামাচি', 'পানি', 'তেল', 'চা$', 'ভাত', 'rash', 'body', 'forehead', 'burn', 'pad', 'water', 'oil', 'sorir', 'shorir', 'shoril', 'soril', 'ga', 'gaye', 'pani', 'ghamachi']),
};
const A_THORN = /কাঁটা/;
const NOT_LOOSELY = (id, said, text) => Boolean(OTHER_SENSE[id]?.(said)) || (id === 'bleeding' && A_THORN.test(String(text).normalize('NFC')));
/* "Fits of cough" are no seizure. */
const NOT_A_SEIZURE = /\bfits? of (?:cough|laugh|sneez|anger|rage|cry)\w*/g;
/* "প্রস্রাবে জ্বালা পোড়া" is a burning feeling, not a burn, and so are "my chest burns after eating" and "burning when I pass urine". */
const NOT_A_BURN = new RegExp(`${fold('জ্বালা পোড়া')}|\\b(?:chest|heart|stomach|urine|throat)(?: is| are)? burn\\w*|\\bburn\\w*(?= (?:when|while|after|during|in my|in the|sensation|feeling|urine|urinat\\w*)\\b)|\\bfeel\\w* burn\\w*|\\bburning(?: sensation| feeling| problem)`, 'g');

/* "জ্বরে গা পুড়ে যাচ্ছে" is a high fever, and so is "গা পুড়ে যাচ্ছে" alone: the body, or the forehead, and not a thing that
   burnt it. With a fire, hot water or hot oil in the sentence it is a burn after all. */
const FEVER_SAID = hears(['জ্বর', 'জর$', 'জরে$', 'ফিভার', 'টেম্পারেচার', 'তাপমাত্রা', 'fever', 'temperature', 'jor', 'jore', 'jorer', 'jwor', 'jhor', 'jor e']);
const SOMETHING_HOT = hears(['আগুন', 'গরম পানি', 'গরম তেল', 'গরম চা', 'গরম ভাত', 'গরম ডাল', 'গরম দুধ', 'তেলে', 'চুলা', 'মাড়', 'ইস্ত্রি', 'আয়রন', 'সিলিন্ডার', 'কয়েল', 'সিগারেট', 'এসিড', 'agun', 'gorom pani', 'gorom tel', 'gorom cha', 'chula', 'fire', 'hot water', 'hot oil', 'hot tea', 'boiling', 'stove', 'iron', 'flame', 'acid']);
/* "হাতে গরম তেল পড়ছে", "গরম পানি ছিটকা লাগছে", "hot tea spilled on her leg": the hot thing, and that it came down on somebody. "গরম পানি খাওয়ার
   পরে" and "গরম তেল মালিশ" have the first and not the second: "পড়ে" alone is written like "পরে", so it counts only with what follows it. */
const HOT_THING = hears(['গরম তেল', 'গরম পানি', 'গরম জল', 'গরম চা', 'গরম কফি', 'গরম দুধ', 'গরম ডাল', 'গরম ভাত', 'গরম মাড়', 'গরম ফেন', 'ভাতের মাড়', 'ভাতের ফেন', 'গরম ঝোল', 'গরম তরকারি', 'গরম স্যুপ', 'গরম কড়াই', 'গরম পাতিল', 'গরম পাতিলা', 'গরম ডেকচি', 'গরম খুন্তি',
  'গরম ইস্ত্রি', 'গরম আয়রন', 'ইস্ত্রি', 'সাইলেন্সার', 'সাইলেন্সর', 'ফুটন্ত', 'ফুটানো', 'এসিড$', 'এসিডে$', 'এসিডটা', 'অ্যাসিড$', 'অ্যাসিডে$', 'gorom tel', 'gorom pani', 'gorom panir', 'gorom cha', 'gorom dudh', 'gorom dal', 'gorom bhat', 'gorom vat', 'gorom mar', 'gorom korai*', 'gorom patil*', 'istri*', 'silencer',
  'hot oil', 'hot water', 'hot tea', 'hot coffee', 'hot milk', 'hot soup', 'hot food', 'hot pan', 'hot iron', 'boiling water', 'boiling oil', 'boiling', 'acid']);
const CAME_DOWN = hears(['পড়েছ', 'পড়ছ', 'পড়সে', 'পড়তেছ', 'পড়ে গে', 'পড়ে গি', 'পড়ে যা', 'পড়ে হাত', 'পড়ে পা$', 'পড়ে পু', 'পড়ে জ্ব', 'পড়ে লাল', 'পড়ে ফো', 'পড়লে', 'পড়ল$', 'পড়লো$', 'পড়িছে', 'পড়ি গে', 'পইড়া', 'পইড়্যা', 'পইজ্জে', 'পড়ি গিয়ে', 'ফেলে দি', 'ফালাই', 'ফেলাই', 'উল্টে', 'উল্টায়', 'উল্টাইয়া',
  'ছিট', 'ছিটা', 'ছলকে', 'ছলকা', 'ঢাইলা', 'ঢেলে পড়', 'ঢাললো', 'লাগছে', 'লাগসে', 'লেগেছে', 'লেগে গে', 'লাইগা', 'লাগি গে', 'ছ্যাকা', 'ছেকা', 'ছ্যাঁকা',
  'porse', 'porche', 'poreche', 'porece', 'porchhe', 'porlo', 'porle', 'portese', 'pore ge*', 'pore gi*', 'pore hat*', 'pore pa', 'pore jol*', 'pore pur*', 'pore lal', 'poira*', 'poyra', 'poriya', 'chit*', 'chhit*', 'sit ka', 'sitka*', 'dhaila*', 'ulta*', 'lagse', 'lagche', 'legeche', 'legese', 'lege ge*', 'cheka*', 'chheka*', 'chaka*',
  'splash*', 'spill*', 'spilt', 'fell on', 'fell over', 'fell onto', 'fell all', 'poured', 'dropped', 'touched', 'on my', 'on his', 'on her', 'on the baby']);
const SCALD = hears(['ছ্যাঁকা খাই', 'ছ্যাঁকা খেয়ে', 'ছ্যাঁকা লাগ', 'ছ্যাঁকা লেগে', 'ছেঁকা খাই', 'ছেঁকা খেয়ে', 'ছেঁকা লাগ', 'ছেঁকা লেগে', 'তেলের ছিটা', 'তেলের ছিটকা', 'তেল ছিটকে', 'তেল ছিটকা', 'তেল ছিইটা', 'teler chit*', 'tel chit*', 'cheka kh*', 'cheka lag*', 'cheka leg*', 'chheka kh*', 'chheka lag*']);
/* To drink it, to wash or rub with it, or asked for: no burn. */
const HOT_ON_PURPOSE = hears(['মালিশ', 'মাখ', 'মাখলে', 'সেঁক', 'সেক', 'শেক', 'গার্গল', 'কুলকুচি', 'গোসল', 'ভাপ', 'খাই$', 'খাচ্ছি', 'খাওয়ার', 'খাবো', 'খাব$', 'খেলে', 'খাইলে', 'খেয়ে', 'malish', 'massage', 'gargle', 'gosol', 'shek', 'sek', 'khai', 'khaile', 'khele', 'kheye', 'drink', 'drinking', 'bath']);
/* "গরম ভাত খেতে ভালো লাগছে না": how it is liked, and not that it touched somebody. */
const IS_LIKED = new RegExp(`(?:^| )(?:${['ভালো', 'ভাল', 'খারাপ', 'মজা', 'কেমন', 'খেতে', 'খাইতে'].map(fold).join('|')}|valo|bhalo|kharap|moja|kemon|khete|khaite) (?:${fold('লাগ')}|lag|leg)[^ ]*`, 'g');
const isScald = (said) => SCALD(said) || (HOT_THING(said) && CAME_DOWN(said.replace(IS_LIKED, ' ')) && !HOT_ON_PURPOSE(said));
const THE_BODY = 'গা|গাও|গায়ে|গাটা|গাডা|শরীর|শরীল|শইল|দেহ|কপাল|মাথা|হাত পা|ga|gaa|gao|gaye|gata|sorir|shorir|shoril|soril|body|matha|kopal|forehead|head';
const BURNING = 'পুড়ে|পুইড়া|পুড়ি|পুড়ছে|পুড়তেছে|পুড়তাছে|পুড়তেসে|pure|puira|puirra|pura|purtese|purche|purtase|burn|burning|burnt';
const words = (list) => list.split('|').map(fold).join('|');
const HOT_BODY = new RegExp(`(?:^| )(?:${words(THE_BODY)})[^ ]*(?: [^ ]+){0,3}? (?:${words(BURNING)})(?= |$)`, 'g');
const GOING_ON = new RegExp(`(?:^| )(?:${words(THE_BODY)})[^ ]*(?: [^ ]+){0,3}? (?:(?:${words('পুড়ে|পুইড়া|পুড়ি|pure|puira|puirra|pura')}) (?:${words('যা')}|ja|jay|jai)[^ ]*|(?:${words('পুড়ছে|পুড়তেছে|পুড়তাছে|purtese|purche|purtase')}|burning))(?= |$)`, 'g');
const FEVER_BURNS = /\bburning (?:up|with (?:a )?(?:high )?(?:fever|temperature))\b/g;
const notAFever = (said) => (SOMETHING_HOT(said) ? said : said.replace(FEVER_BURNS, ' ').replace(FEVER_SAID(said) ? HOT_BODY : GOING_ON, ' '));

/**
 * The first-aid guide these words ask for, or null. `loose`: said on the first-aid screen, where a single everyday
 * word is enough. `added`: the guides the clinic put in, which are named by their titles.
 */
export function guideNamed(text, { loose = false, added = [] } = {}) {
  const folded = fold(text);
  // Read as it was said, and with its English words in English letters: "হাত বার্ন হয়ে গেছে", "হাত ফ্র্যাকচার হইছে".
  const readings = [...new Set([folded, asEnglish(folded)])].map((reading) => notAFever(reading.replace(NOT_A_BURN, ' ').replace(NOT_A_SEIZURE, ' ')).replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!readings.length) return null;
  const said = readings[0];
  if (readings.some((reading) => IN_THE_SUN(reading) && OVERCOME(reading))) return GUIDES.find((g) => g.guide.id === 'heatstroke').guide;
  if (isScald(folded)) return GUIDES.find((g) => g.guide.id === 'burns').guide;
  const guides = isNoWound(text) ? GUIDES.filter((g) => g.guide.id !== 'bleeding') : GUIDES; // "press on the wound" is no answer to a nosebleed
  const own = guides.find((g) => readings.some((reading) => g.said(reading))) || (loose && !needsHelpNow(text) && !isBeyondVeda(text) ? guides.find((g) => readings.some((reading) => g.loose(reading) && !NOT_LOOSELY(g.guide.id, reading, text))) : null);
  if (own) return own.guide;
  return added.find((g) => hears([g.title, g.translations?.bn?.title].filter(Boolean))(said)) || null;
}

/* ---------- conditions ---------- */
/** The one condition these words mean, or null when several fit ("pain"). `database`: where to look, Veda's own by default. */
export function conditionNamed(words, database) {
  const matches = searchConditions(words, { limit: 2, database });
  return findExactCondition(words, database) || (matches.length === 1 ? matches[0] : null);
}

/* "Pain" is spelled many ways in English letters and two ways in Bangla; the search reads them as one, and so does a sentence. */
const PAIN_SPELLINGS = /(^|[^a-z])(?:beta|batha|byatha|bytha|byetha|byata|bedona|bedna)(?![a-z])/g;
const plainWords = (text) => text.replace(PAIN_SPELLINGS, '$1betha').replaceAll('ব্যাথা', 'ব্যথা').replace(/[^\p{L}\p{M}\d]+/gu, ' ').replace(/\s+/g, ' ').trim();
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

const BOIL_WORDS = ['ফোঁড়া', 'ফোড়া', 'ফোঁড়া', 'বিষফোঁড়া', 'boil', 'boils', 'abscess', 'phora', 'fora', 'fura', 'bishfora', 'bishphora'];
const A_BOIL = hears(BOIL_WORDS);
const A_BOIL_AT = terms(BOIL_WORDS);
/**
 * For speech: the condition a person named and where in their words, or null. Its name, or another word for it, alone
 * or inside a sentence. Unlike a typed search it does not guess from the start of a word: "না" is not "নাক দিয়ে পানি".
 */
export function conditionSaid(text, database) {
  const exact = findExactCondition(text, database);
  if (exact) return { condition: exact, at: 0 };
  const boil = A_BOIL(fold(text)) || A_BOIL(asEnglish(fold(text))) ? searchable(database).find((c) => (c.family || c.id) === 'abscess_boil') : null;
  if (boil) return { condition: boil, at: Math.max(0, A_BOIL_AT(fold(text))) }; // "পিঠে একটা ফোঁড়া উঠছে, বহুত ব্যথা" is no pain in the back
  const named = plainWords(norm(text)).length >= 3 ? nameMatches(text, database) : [];
  if (named.length === 1) return { condition: named[0], at: 0 };
  const found = mentioned(text, database);
  // The way it is said aloud: with words in between, or with the English word in a Bangla sentence (complaints.js).
  const spoken = complaintSaid(text);
  const family = spoken && searchable(database).find((c) => (c.family || c.id) === spoken.family);
  if (family) {
    const at = fold(text).split(' ').slice(0, spoken.at).join(' ').length;
    if (!found || at < found.at) return { condition: family, at };
  }
  return found ? { condition: found.condition, at: found.at } : null;
}

/** A second, different condition named in the same sentence ("জ্বর আর কাশি দুইটাই আছে"), or null. Only one that is joined to the first with "and". */
export function alsoNamed(text, first, database) {
  const parts = fold(text).split(/ (?:আর|এবং|সাথে|সঙ্গে|and|with|ar|r|sathe) /);
  if (parts.length < 2) return null;
  const familyOf = (condition) => condition.family || condition.id;
  for (const part of parts) {
    const found = conditionSaid(part, database)?.condition;
    if (found && familyOf(found) !== familyOf(first)) return found;
  }
  return null;
}

/* ---------- ages ---------- */
const AGE_LABELS = new Map(AGE_GROUPS.flatMap((group) => [[norm(group.en), group.id], [norm(group.bn), group.id]]));
const YEARS = `years?|yrs?|yo|bochor|bochhor|bosor|bochorer|bosorer|${['বছর', 'বছরের', 'বৎসর', 'ইয়ার', 'ইয়ার্স', 'ইয়ারস'].map(fold).join('|')}`;
const MONTHS = `months?|mash|masher|${['মাস', 'মাসের', 'মান্থ', 'মান্থস'].map(fold).join('|')}`;
const DAYS = `days?|weeks?|din|diner|shoptaho|soptaho|sopta|hopta|${['দিন', 'দিনের', 'সপ্তাহ', 'সপ্তাহের', 'হপ্তা', 'হপ্তার', 'উইক'].map(fold).join('|')}`;
/* How long something has lasted, or how long ago it was, is not how old the person is: "আমার পাঁচ বছর ধরে গ্যাস্ট্রিক", "তিন দিন
   ধরে বাচ্চার জ্বর", "gastric for 5 years". A dose depends on the age, so these are taken out before one is looked for. */
const COUNTED = '(?:\\d+(?:\\.\\d+)? )*\\d+(?:\\.\\d+)?'; // "দুই তিন দিন" is one stretch of time
const ANY_TIME = `(?:${YEARS}|${MONTHS}|${DAYS})`;
const SINCE = ['ধরে', 'ধইরা', 'ধইরে', 'ধরি', 'ধরিয়া', 'যাবত', 'যাবৎ', 'থেকে', 'থেইকা', 'থাইকা', 'থিকা', 'হতে', 'আগে', 'আগের', 'dhore', 'dhoira', 'dhoria', 'dore', 'theke', 'thaika', 'theika', 'jabot', 'age', 'agey', 'ago', 'now', 'already'].map(fold).join('|');
const A_PERSON_AFTER = '(?! (?:old|of age|child|baby|boy|girl|kid|son|daughter))';
const HOW_LONG = new RegExp(`(?:^| )(?:${COUNTED} ?${ANY_TIME}(?: ${fold('বয়স')})? (?:${SINCE})(?= |$)|(?:for|since|last|past|${['গত', 'বিগত', 'লাস্ট'].map(fold).join('|')}|goto)(?: the)?(?: last| past)? ${COUNTED} ?${ANY_TIME}(?= |$)${A_PERSON_AFTER})`, 'g');
/* "পাঁচ বছর হইছে গ্যাস্ট্রিক", "বাচ্চার জ্বর তিন দিন হলো": said by itself this may be an age, inside a sentence it is how long. */
const HAS_LASTED = new RegExp(`(?:^| )${COUNTED} ?${ANY_TIME} (?:${['হলো', 'হল', 'হইলো', 'হইল', 'হইছে', 'হইসে', 'হয়েছে', 'হয়ে গেছে', 'হয়', 'holo', 'hoilo', 'hoise', 'hoiche', 'hoyeche', 'hoy'].map(fold).join('|')})(?= |$)`, 'g');
/* "পাঁচ বছরের গ্যাস্ট্রিক", "৩ মাসের কাশি": the years are the illness's. A child of five has a fever, but nobody a fever of five years, so
   with years this holds for what lasts for years; with months, weeks and days for any complaint. */
const LASTS_FOR_YEARS = ['গ্যাস', 'গেস', 'এসিড', 'অ্যাসিড', 'ব্যথা', 'ব্যাথা', 'বাত', 'হাঁপানি', 'শ্বাসকষ্ট', 'মাইগ্রেন', 'এলার্জি', 'অ্যালার্জি', 'ডায়াবেটিস', 'প্রেসার', 'সমস্যা', 'রোগ', 'অসুখ', 'চুলকানি', 'কোমর', 'হাঁটু', 'পিঠ', 'মাথা', 'ঘুম', 'টেনশন', 'কোষ্ঠ', 'পুরান', 'পুরনো', 'পুরোনো', 'gas', 'asthma', 'hapani', 'migraine', 'allergy', 'diabet', 'pressure',
  'problem', 'somossa', 'komor', 'back', 'knee', 'pain', 'betha', 'batha', 'puran', 'old gas', 'old pain'].map(fold).join('|');
const ANY_ILLNESS = `${LASTS_FOR_YEARS}|${['জ্বর', 'কাশি', 'সর্দি', 'ঠান্ডা', 'ডায়রিয়া', 'পাতলা', 'বমি', 'পেট', 'গলা', 'fever', 'jor', 'cough', 'kashi', 'cold', 'sordi', 'diarrh', 'loose', 'vomit', 'bomi', 'pet', 'gola', 'throat', 'stomach'].map(fold).join('|')}`;
const OF_AN_ILLNESS = new RegExp(`(?:^| )(?:${COUNTED} ?(?:${YEARS}) (?=${LASTS_FOR_YEARS})|${COUNTED} ?(?:${MONTHS}|${DAYS}) (?=${ANY_ILLNESS}))`, 'g');
const AGE_SAID = hears(['বয়স', 'বয়েস', 'age', 'aged', 'old', 'boyosh', 'boyos', 'boyes']);
const WITH_UNIT = new RegExp(`(?:^| )(\\d+(?:\\.\\d+)?) ?(${YEARS}|${MONTHS})(?= |$)`);
/* Bangla letters in a pattern are written the way `norm` writes them, or "য়" would not be found. */
const AFTER_CUE = new RegExp(String.raw`(?:^| )(?:বয়স|বয়েস|এজ|age|aged|boyosh|boyos|boyes)(?: [^\d ]+){0,2} (\d+(?:\.\d+)?)(?= |$)`.normalize('NFC'));
/* "১৮ প্লাস", "আঠারোর বেশি", "over 18": the way the last age group is written on the screen ("18+ years") is read aloud. */
const AND_OVER = new RegExp(String.raw`(?:^| )(\d{2})(?:র|এর| এর| er)? (?:plus|প্লাস|বেশি|উপরে|ওপরে|উর্ধ্বে|ঊর্ধ্বে|পার|beshi|upore|par)(?= |$)|(?:^| )(?:over|above) (\d{2})(?= |$)`.normalize('NFC'));
/* "নয়ের মতো হবে", "দশের কাছাকাছি": a number with the ending that goes with "about". "আঠারোর বেশি" keeps its "বেশি". */
const ABOUT = new RegExp(`(^| )(\\S+?)(?:ের|র)? (${['মতো', 'মত', 'মতন', 'কাছাকাছি', 'বেশি', 'উপরে', 'ওপরে', 'moto', 'mto'].map(fold).join('|')})(?= |$)`);
const MORE_THAN = new Set(['বেশি', 'উপরে', 'ওপরে'].map(fold));
const MAY_BE = new RegExp(` (?:${['হবে', 'হইব', 'হইবো', 'হতে পারে', 'বোধহয়', 'মনে হয়', 'hobe', 'hoibo'].map(fold).join('|')})$`);
const LAST_NUMBER = /(?:^| )(\d+(?:\.\d+)?)$/;
const DAYS_OLD = new RegExp(`(?:^| )\\d+ ?(?:${DAYS})(?= |$)`);
const ONLY_DAYS = new RegExp(`^\\d+ ?(?:${DAYS})$`);
const A_BABY = hears(['baby', 'infant', 'newborn', 'old', 'age', 'বয়স', 'বাচ্চা', 'শিশু', 'বেবি', 'নবজাতক', 'baccha', 'bacha', 'babu', 'বাবু', 'boyosh', 'boyos']);
const TEMPERATURE_WORD = hears(['temperature', 'temp', 'fever', 'degree', 'degrees', 'fahrenheit', 'celsius', 'জ্বর', 'তাপমাত্রা', 'তাপ', 'ডিগ্রি', 'টেম্পারেচার', 'ফারেনহাইট', 'jor']);
const AGE_WORDS = [
  [hears(['newborn', 'নবজাতক']), 'newborn'],
  [hears(['teen', 'teens', 'teenager', 'কিশোর']), 'teen'],
  [hears(['adult', 'adults', 'grown', 'senior', 'elder', 'elderly', 'প্রাপ্তবয়স্ক', 'বয়স্ক', 'বড় মানুষ', 'বড়দের', 'বড়রা', '^বড়', 'বৃদ্ধ', 'boro manush']), 'adult'],
  // A baby may be under 7 months, for whom Veda has nothing, so the months are asked.
  [hears(['baby', 'babies', 'infant', 'toddler', 'বেবি', 'কোলের']), 'which-baby'],
  [hears(['child', 'children', 'kid', 'kids', 'son', 'daughter', 'শিশু', 'বাচ্চা', 'ছেলে', 'মেয়ে', 'baccha*', 'bacha*', 'chele', 'cheler', 'meye', 'meyer', 'shishu', 'shishur']), 'which-child'],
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
  const about = fold(text).replace(MAY_BE, '').replace(ABOUT, (whole, lead, word, than) => (NUMBER_WORDS.has(word) || /^\d+$/.test(word) ? `${lead}${NUMBER_WORDS.get(word) ?? word}${MORE_THAN.has(than) ? ` ${than}` : ''}` : whole));
  let said = numbersToDigits(about).replace(HOW_LONG, ' ');
  // Not the answer to "how old?", and no word for age in it: then "তিন দিন হলো" and "পাঁচ বছরের গ্যাস্ট্রিক" are how long, too.
  if (!AGE_SAID(said)) said = said.replace(OF_AN_ILLNESS, ' ').replace(bare ? /$^/ : HAS_LASTED, ' ');
  said = said.replace(/\s+/g, ' ').trim();
  const unit = said.match(WITH_UNIT);
  // Two numbers in a row are not one age ("3 8 years"): better to ask again than to take the second.
  if (unit && /\d$/.test(said.slice(0, unit.index))) return '';
  if (unit) return groupOf(Number(unit[1]) * (new RegExp(`^(${MONTHS})$`).test(unit[2]) ? 1 : 12));
  const cue = said.match(AFTER_CUE);
  if (cue) return groupOf(Number(cue[1]) * 12);
  const over = said.match(AND_OVER);
  if (over && Number(over[1] || over[2]) >= 18) return 'adult';
  if ((DAYS_OLD.test(said) && A_BABY(said)) || (bare && ONLY_DAYS.test(said))) return 'newborn';
  const last = said.match(LAST_NUMBER);
  if (bare && last && !last[1].includes('.') && Number(last[1]) < 95 && !TEMPERATURE_WORD(said)) return groupOf(Number(last[1]) * 12);
  return AGE_WORDS.find(([has]) => has(said))?.[1] || '';
}
