/* Typed or spoken commands → where to go. Plain data so it can be tested.
   Checked in order, so more specific phrases come first. */
import { firstAidGuides } from '../../data/firstAidGuides.js';
import { conditionDatabase } from '../../data/medicalData.js';
import { aliasesOf, conditionName, findExactCondition, norm, searchable, searchConditions } from '../conditions/conditionSearch.js';

const ROUTES = [
  [/follow.?up|ফলো.?আপ/, '/follow-ups'],
  [/reminder|রিমাইন্ডার/, '/reminders'],
  [/today|care task|আজ/, '/my-health/today'],
  [/family(?! medicine)|পরিবার/, '/family'],
  [/health report|স্বাস্থ্য রিপোর্ট/, '/report'],
  [/document|নথি/, '/documents'],
  [/journal|ডায়েরি/, '/my-health/journal'],
  [/first ?aid|প্রাথমিক চিকিৎসা|ফার্স্ট এইড/, '/first-aid'],
  [/nearby|hospital|হাসপাতাল|কাছাকাছি/, '/nearby'],
  [/\bbook\b|booking|বুক কর|বুকিং/, '/teleconsultation'],
  [/appointment|অ্যাপয়েন্টমেন্ট/, '/appointments'],
  [/doctor|ডাক্তার|চিকিৎসক/, '/teleconsultation'],
  [/body map|body area|বডি ম্যাপ|শরীর/, '/body-map'],
  [/history|ইতিহাস/, '/history'],
  [/language|ভাষা/, '/profile/language'],
  [/voice alert|ভয়েস অ্যালার্ট/, '/settings/voice-alerts'],
  [/setting|সেটিংস/, '/settings'],
  [/chamber|চেম্বার/, '/chamber'],
  [/my health|আমার স্বাস্থ্য/, '/my-health'],
  [/profile|প্রোফাইল/, '/profile'],
  [/\bhome\b|হোম/, '/'],
  [/symptom|লক্ষণ|উপসর্গ/, '/symptom-checker'],
].map(([pattern, path]) => [new RegExp(norm(pattern.source)), path]);

/** The screen a command asks for, or null. Does not look at conditions. */
export function screenForCommand(text) {
  const said = norm(text);
  return ROUTES.find(([pattern]) => pattern.test(said))?.[1] || null;
}

/** The one condition these words mean, or null when several fit ("pain"). `database`: where to look, Veda's own by default. */
export function conditionNamed(words, database) {
  const matches = searchConditions(words, { limit: 2, database });
  return findExactCondition(words, database) || (matches.length === 1 ? matches[0] : null);
}

/** The condition named first in a sentence: "I have fever and cough" → Fever. */
export function conditionIn(sentence) {
  const named = conditionNamed(sentence);
  if (named) return named;
  const said = norm(sentence);
  let best = null;
  for (const condition of searchable()) {
    const names = [condition.name, condition.translations?.bn?.name, ...aliasesOf(condition)]
      .map((name) => norm(name).replaceAll('_', ' ')).filter((name) => name.length > 2);
    for (const name of names) {
      // Whole words in English; Bangla adds endings to a word ("জ্বরের").
      const at = /[a-z]/.test(name) ? ` ${said.replace(/[^\p{L}\p{M}\d]+/gu, ' ')} `.indexOf(` ${name} `) : said.indexOf(name);
      if (at >= 0 && (!best || at < best.at || (at === best.at && name.length > best.length))) best = { condition, at, length: name.length };
    }
  }
  return best?.condition || null;
}

const word = (pattern) => new RegExp(norm(pattern.source));
const AGE_WORDS = [
  [word(/newborn|নবজাতক/), 'newborn'],
  [word(/infant|baby|toddler/), 'infant'],
  [word(/teen|কিশোর/), 'teen'],
  [word(/adult|grown|senior|elder|বয়স্ক/), 'adult'],
  [word(/child|kid|শিশু|বাচ্চা/), 'which-child'],
];
const AGE_NUMBER = word(/(\d+)\s*(?:\+|[–-]\s*\d+)?\s*(year|yr|বছর|month|মাস|$)/);

/**
 * The age said, as an id from AGE_GROUPS, or ''. Doses depend on it, so nothing is guessed:
 * "child" alone gives 'which-child', and a baby under 7 months 'newborn' (Veda has no guidance for them).
 */
export function ageIn(text) {
  const said = norm(text).replace(/[০-৯]/g, (digit) => digit.charCodeAt(0) - 0x9e6);
  const number = said.match(AGE_NUMBER);
  if (!number) return AGE_WORDS.find(([pattern]) => pattern.test(said))?.[1] || '';
  const inMonths = /^(month|মাস)/.test(number[2]);
  const months = Number(number[1]) * (inMonths ? 1 : 12);
  if (months > 120 * 12) return ''; // "call 999"
  if (months < 7) return 'newborn';
  return [[3, 'infant'], [9, 'child_s'], [14, 'child'], [18, 'teen']].find(([years]) => months < years * 12)?.[1] || 'adult';
}

const contains = (said, name) => said.includes(norm(name));
const spaced = (said) => ` ${said.replace(/[^\p{L}\p{M}\d]+/gu, ' ')} `;

/** Words that mean a call for help, not a screen: "ambulance", "999", "emergency". */
const EMERGENCY = word(/999|৯৯৯|ambulance|emergency|অ্যাম্বুলেন্স|এম্বুলেন্স|জরুরি|জরুরী/);
export const isEmergency = (text) => EMERGENCY.test(norm(text));

/* Other words for a first-aid guide. English ones must be whole words, so "heartburn" is not a burn. */
const GUIDE_WORDS = {
  choking: ['choke', 'choked', 'গলায় আটকে'],
  bleeding: ['bleeding', 'bleed', 'রক্তপাত', 'রক্তক্ষরণ', 'রক্ত পড়'],
  drowning: ['drown', 'drowned', 'ডুবে'],
  electric_shock: ['electrocuted', 'electric current', 'কারেন্ট'],
  snake_bite: ['snake', 'সাপ'],
  heatstroke: ['heatstroke'],
  seizure: ['seizure', 'fits', 'convulsion'],
  burns: ['burn', 'burnt', 'burned', 'scald', 'পোড়া', 'পুড়ে'],
  fracture: ['fracture', 'হাড় ভেঙ'],
  fainting: ['faint', 'fainted', 'অজ্ঞান'],
};

/** The first-aid guide these words ask for, or null. */
export function guideNamed(text) {
  const said = norm(text);
  if (!said) return null;
  const inWords = spaced(said);
  return firstAidGuides.find((g) => contains(said, g.title) || contains(said, g.translations.bn.title)
    || (GUIDE_WORDS[g.id] || []).some((w) => (/[a-z]/.test(w) ? inWords.includes(` ${w} `) : said.includes(norm(w))))) || null;
}

/**
 * Where a command leads: a screen, a first-aid guide, or a search for a condition.
 * `added`: the conditions the clinic put in, which are named like Veda's own.
 */
export function destinationFor(text, { added = [] } = {}) {
  const said = norm(text);
  if (!said) return null;
  const screen = screenForCommand(said);
  if (screen) return screen;
  const guide = guideNamed(said);
  if (guide) return `/first-aid/${guide.id}`;
  const database = added.length ? [...conditionDatabase, ...added] : undefined;
  const found = () => searchConditions(said, { limit: 1, database }).length > 0;
  // One condition, by its name or inside a sentence ("I have a fever"); otherwise whatever the search finds.
  const condition = conditionNamed(said, database) || (found() ? null : conditionIn(said));
  if (!condition && !found()) return null;
  const words = condition ? conditionName(condition, /[\u0980-\u09ff]/.test(said) ? 'bn' : 'en') : said;
  return `/symptom-checker?q=${encodeURIComponent(words)}`;
}
