/* What a typed or spoken command names: a screen, a call for help, a first-aid guide, a condition, an age.
   Plain data so it can be tested; understand.js puts these together.
   Bangla first, because Veda is for Bangladesh. Each list has Bangla as it is spoken, the English words people mix
   into Bangla as the recogniser writes them ("ডক্টর", "ক্লিনিক"), Bangla typed in English letters ("daktar"), and English. */
import { firstAidGuides } from '../../data/firstAidGuides.js';
import { AGE_GROUPS, aliasesOf, findExactCondition, nameMatches, norm, searchable, searchConditions } from '../conditions/conditionSearch.js';
import { complaintSaid } from './complaints.js';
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
  '999$', 'nine nine nine', 'triple nine', 'নয় নয় নয়', 'নাইন নাইন নাইন', 'ট্রিপল নাইন', 'ambulance', 'ambulence', 'ambulans', 'fire service', 'police',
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
const CALL = hears(['call', 'phone', 'কল', 'ফোন']);
const HEAT_STROKE = /heat ?stroke|hit stroke|হিট ?স্ট্রোক/g;
const withoutHeatStroke = (text) => fold(text).replace(HEAT_STROKE, ' '); // heat stroke has its own guide

/** Words that ask for the emergency call itself: "ambulance", "999", "বাঁচাও". */
export const callsForHelp = (text) => CALL_FOR_HELP(withoutHeatStroke(text));

/** Words that mean a call for help, not a screen: "ambulance", "999", "emergency". `firstAid`: said on a first-aid screen. */
export function isEmergency(text, { firstAid = false } = {}) {
  const said = withoutHeatStroke(text);
  return CALL_FOR_HELP(said) || SERIOUS(said) || (firstAid && CALL(said));
}

/* ---------- first aid ---------- */
/* Other words for a first-aid guide. `loose` ones are single everyday words ("রক্ত", "গরম"): they count only on the
   first-aid screen, where the person was asked what happened. Elsewhere "রক্ত পরীক্ষা" is a blood test. */
const GUIDE_WORDS = {
  choking: {
    said: ['choke', 'choked', 'choking', 'stuck…throat', 'throat…stuck', 'শ্বাসরোধ', 'চোকিং', 'গলায়…আটক', 'গলাতে…আটক', 'গলায়…বেঁধ', 'গলায়…বিঁধ', 'শ্বাসনালী…আটক', 'খাবার…আটক',
      'golay…atk*', 'golai…atk*', 'golay…aatk*', 'golai…aatk*', 'gola…atk*', 'golay…badh*'],
    loose: ['দম বন্ধ', 'দম আটকে', 'আটকে গেছে', 'atke geche'],
  },
  bleeding: {
    said: ['bleeding', 'bleed', 'bleeds', 'রক্তপাত', 'রক্তক্ষরণ', 'রক্ত পড়ছে', 'রক্ত পড়তেছে', 'রক্ত পড়া', 'রক্ত বের', 'রক্ত ঝর', 'রক্ত বন্ধ হচ্ছে না',
      'রক্ত…বন্ধ কর', 'রক্তটা…বন্ধ কর', 'stop the blood', 'stop the bleeding', 'stop bleeding', 'blood…stop*', 'cut…blood', 'deep cut', 'cut my finger', 'cut my hand', 'finger…cut', 'রক্ত…বন্ধ হচ্ছে না', 'রক্ত…বন্ধ হয় না', 'রক্ত…থামে না', 'রক্ত…থামতেছে না', 'rokto…bondho', 'rokto…tham*', 'কেটে ফেল', 'কেটে গেছে', 'কেটে গিয়েছে', 'কেটে গেল', 'কেটে রক্ত', 'রক্ত…পড়ছ', 'রক্ত…পড়তেছ', 'রক্ত…ঝর', 'রক্ত…বের হ', 'রক্ত…থামছ', 'অনেক রক্ত', 'ব্লিডিং', 'lot of blood', 'blood…coming', 'rokto porche', 'rokto porse',
      'rokto pore', 'rokto ber', 'roktopat', 'rokto…porch*', 'rokto…porse', 'rokto…porte*', 'kete geche', 'kete gese', 'kete gelo', 'kete gece'],
    loose: ['রক্ত', 'কাটা', 'blood', 'cut', 'rokto'],
  },
  drowning: {
    said: ['drown', 'drowned', 'drowning', 'পানিতে ডুব', 'পানিতে ডোবা', 'ডুবে গেছে', 'ডুবে গিয়েছে', 'ডুবে যাচ্ছে', 'panite dube', 'panite dub', 'dube geche', 'dube gese'],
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
    loose: ['আগুন', 'pora', 'agun'],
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
const GUIDES = firstAidGuides.map((guide) => {
  const { said = [], loose = [] } = GUIDE_WORDS[guide.id] || {};
  return { guide, said: hears([guide.title, guide.translations.bn.title, ...said]), loose: hears(loose) };
});
/* "প্রস্রাবে জ্বালা পোড়া" is a burning feeling, not a burn, and so are "my chest burns after eating" and "burning when I pass urine". */
const NOT_A_BURN = new RegExp(`${fold('জ্বালা পোড়া')}|\\b(?:chest|heart|stomach|urine|throat)(?: is| are)? burn\\w*|\\bburn\\w*(?= (?:when|while|after|during|in my|in the|sensation|feeling|urine|urinat\\w*)\\b)|\\bfeel\\w* burn\\w*|\\bburning(?: sensation| feeling| problem)`, 'g');

/**
 * The first-aid guide these words ask for, or null. `loose`: said on the first-aid screen, where a single everyday
 * word is enough. `added`: the guides the clinic put in, which are named by their titles.
 */
export function guideNamed(text, { loose = false, added = [] } = {}) {
  const folded = fold(text);
  // Read as it was said, and with its English words in English letters: "হাত বার্ন হয়ে গেছে", "হাত ফ্র্যাকচার হইছে".
  const readings = [...new Set([folded, asEnglish(folded)])].map((reading) => reading.replace(NOT_A_BURN, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!readings.length) return null;
  const said = readings[0];
  const own = GUIDES.find((g) => readings.some((reading) => g.said(reading))) || (loose ? GUIDES.find((g) => readings.some((reading) => g.loose(reading))) : null);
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
const WITH_UNIT = new RegExp(`(?:^| )(\\d+(?:\\.\\d+)?) ?(${YEARS}|${MONTHS})(?= |$)`);
/* Bangla letters in a pattern are written the way `norm` writes them, or "য়" would not be found. */
const AFTER_CUE = new RegExp(String.raw`(?:^| )(?:বয়স|বয়েস|এজ|age|aged|boyosh|boyos|boyes)(?: [^\d ]+){0,2} (\d+(?:\.\d+)?)(?= |$)`.normalize('NFC'));
/* "১৮ প্লাস", "আঠারোর বেশি", "over 18": the way the last age group is written on the screen ("18+ years") is read aloud. */
const AND_OVER = new RegExp(String.raw`(?:^| )(\d{2})(?:র|এর| এর| er)? (?:plus|প্লাস|বেশি|উপরে|ওপরে|উর্ধ্বে|ঊর্ধ্বে|beshi|upore)(?= |$)|(?:^| )(?:over|above) (\d{2})(?= |$)`.normalize('NFC'));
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
  const over = said.replace(/(\S+?)(?:ের|র) (?=বেশি|উপরে|ওপরে)/, (whole, word) => (NUMBER_WORDS.has(word) ? `${NUMBER_WORDS.get(word)} ` : whole)).match(AND_OVER);
  if (over && Number(over[1] || over[2]) >= 18) return 'adult';
  if (DAYS_OLD.test(said) && A_BABY(said)) return 'newborn';
  const last = said.match(LAST_NUMBER);
  if (bare && last && !last[1].includes('.') && Number(last[1]) < 95 && !TEMPERATURE_WORD(said)) return groupOf(Number(last[1]) * 12);
  return AGE_WORDS.find(([has]) => has(said))?.[1] || '';
}
