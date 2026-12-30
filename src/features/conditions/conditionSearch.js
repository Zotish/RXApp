/* =============================================
   VEDA - Condition search
   Pure helpers shared by the home page and the symptom checker.
   ============================================= */
import { conditionDatabase, getLocalized } from '../../data/medicalData.js';
import { BANGLISH } from './banglish.js';
import { PLAIN_ENGLISH } from './plainEnglish.js';
import { SPOKEN_BANGLA } from './spokenBangla.js';

export const AGE_GROUPS = [
  { id: 'infant', en: '7 months – 2 years', bn: '৭ মাস – ২ বছর' },
  { id: 'child_s', en: '3–8 years', bn: '৩–৮ বছর' },
  { id: 'child', en: '9–13 years', bn: '৯–১৩ বছর' },
  { id: 'teen', en: '14–17 years', bn: '১৪–১৭ বছর' },
  { id: 'adult', en: '18+ years', bn: '১৮+ বছর' },
];

export const ageLabel = (id, language) => {
  const group = AGE_GROUPS.find((g) => g.id === id);
  return group ? group[language === 'bn' ? 'bn' : 'en'] : '';
};

/** Bangla letters such as ড় and য় can be typed as one character or two; NFC makes both the same. */
export const norm = (s) => String(s || '').normalize('NFC').toLowerCase().trim();

/** Only the "primary" entry of each condition family is searchable; ages resolve later. */
export const searchable = (database = conditionDatabase) => database.filter((c) => !c.family || c.familyPrimary);

/** Other words people use for a condition: the clinic's own list, Bangla typed in English letters, plain English, and Bangla as it is spoken. */
export const aliasesOf = (c) => [
  ...(c.matchSymptoms || []), ...(BANGLISH[c.family || c.id] || []), ...(PLAIN_ENGLISH[c.family || c.id] || []), ...(SPOKEN_BANGLA[c.family || c.id] || []),
].map(norm);

/* "Pain" is spelled many ways in English letters (betha, beta, byatha…) and two ways in Bangla. They are one word,
   so the search reads them as one spelling. */
const PAIN = /(^|[^a-z])(?:beta|batha|byatha|bytha|byetha|byata|bedona|bedna)(?![a-z])/g;
const searchKey = (text) => norm(text).replace(PAIN, '$1betha').replaceAll('ব্যাথা', 'ব্যথা');

/** A text as its words alone: "Low Back Pain (LBP)" → "low back pain lbp". */
const plain = (text) => text.replace(/[^\p{L}\p{M}\d]+/gu, ' ').trim();
/** Whether the text has these words, from the start of a word: "pain" is in "Back Pain", "bp" is not in "(LBP)". */
const hasWords = (text, words) => words !== '' && ` ${plain(text)}`.includes(` ${words}`);

const SEARCHED = new WeakMap();
/** What a condition is searched by: its two names and its other words, as the search reads them. */
function searchedBy(c) {
  if (!SEARCHED.has(c)) SEARCHED.set(c, { en: searchKey(c.name), bn: searchKey(c.translations?.bn?.name), aliases: aliasesOf(c).map(searchKey) });
  return SEARCHED.get(c);
}

/** How many slips turn one word into the other: a letter added, dropped or swapped for another, or two neighbours changing places. */
function slips(a, b) {
  let before = null;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (before && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row;
    row = next;
  }
  return row[b.length];
}

/* How many slips a typed word is forgiven: one from six letters, two from ten, none in a shorter word.
   One letter makes another word of a short one: "rash" is not "kash" (a cough), "hater betha" is a hand and
   "hatur betha" a knee, and "ambul" on its way to "ambulance" is not "ambol" (acidity). */
const forgiven = (word) => (word.length < 6 ? 0 : word.length < 10 ? 1 : 2);

/** The slips between what was typed and a name, word by word. Infinity when a word is further off than it is forgiven,
    or begins with another letter: a slip is rarely in the first letter, and another word often differs just there. */
function slipsBetween(typed, known) {
  if (typed.length !== known.length) return Infinity;
  let total = 0;
  for (let i = 0; i < typed.length; i += 1) {
    if (typed[i] === known[i]) continue;
    const allowed = forgiven(typed[i]);
    if (!allowed || typed[i][0] !== known[i][0] || Math.abs(typed[i].length - known[i].length) > allowed) return Infinity;
    const off = slips(typed[i], known[i]);
    if (off > allowed) return Infinity;
    total += off;
  }
  return total;
}

/** Conditions whose name or other word is a spelling slip away ("feverr", "hedache", "patla paykana"), nearest first. */
function nearMisses(q, database) {
  const typed = plain(q).split(' ');
  const found = [];
  for (const c of searchable(database)) {
    const { en, bn, aliases } = searchedBy(c);
    const off = Math.min(...[en, bn, ...aliases].map((known) => slipsBetween(typed, plain(known).split(' '))));
    if (Number.isFinite(off)) found.push({ c, off });
  }
  return found.sort((x, y) => x.off - y.off).map((f) => f.c);
}

/**
 * Ranked search over condition names (English + Bangla) and the other words people use.
 * Names come first: "fever" lists Fever, then Dengue Fever. Other words are only used when
 * no name fits, best kind of match first, so "fever" never lists conditions that merely mention it.
 * Words are found from their start, never from their middle. Last of all, a spelling slip in a longer word is forgiven.
 */
export function searchConditions(query, { limit = 8, database = conditionDatabase } = {}) {
  const q = searchKey(query);
  if (!q) return [];
  const words = plain(q);

  const byName = [[], [], []]; // is the name, starts it, starts a word inside it
  const byAlias = [[], [], []]; // is another word for it, starts one, starts a word inside one
  for (const c of searchable(database)) {
    const { en, bn, aliases } = searchedBy(c);

    if (en === q || bn === q) byName[0].push(c);
    else if (en.startsWith(q) || bn.startsWith(q)) byName[1].push(c);
    else if (hasWords(en, words) || hasWords(bn, words)) byName[2].push(c);
    else if (aliases.includes(q)) byAlias[0].push(c);
    else if (aliases.some((a) => a.startsWith(q))) byAlias[1].push(c);
    else if (aliases.some((a) => hasWords(a, words))) byAlias[2].push(c); // "bone" is not in "breakbone"
  }
  const named = byName.flat();
  const found = named.length ? named : byAlias.find((tier) => tier.length > 0) || nearMisses(q, database);
  return found.slice(0, limit);
}

/** A name and what its brackets add are two names: "Oedema (Swelling)" → "oedema", "swelling". */
const namesIn = (name) => [name.replace(/\([^)]*\)/g, ' '), ...[...name.matchAll(/\(([^)]*)\)/g)].map((m) => m[1])].map(plain).filter(Boolean);
/** Conditions whose own name is these words or begins with them as whole words: "dengue" names "Dengue Fever". Other
    words for a condition do not count, and neither does a word inside a name: "পানি" is not "হাত-পা-মুখে পানি আসা". */
export function nameMatches(query, database = conditionDatabase) {
  const words = plain(searchKey(query));
  if (!words) return [];
  return searchable(database).filter((c) => { const { en, bn } = searchedBy(c); return [...namesIn(en), ...namesIn(bn)].some((name) => name === words || name.startsWith(`${words} `)); });
}

/** Exact name / alias match, used for voice input and ?q= links. */
export function findExactCondition(query, database = conditionDatabase) {
  const q = searchKey(query);
  if (!q) return null;
  return searchable(database).find((c) => { const by = searchedBy(c); return by.en === q || by.bn === q || by.aliases.includes(q); }) || null;
}

export const conditionName = (condition, language) =>
  getLocalized(condition, 'name', language) || condition?.name || '';

/** What a condition is called in an address: its family ("fever"), which every age shares and which reads as a word.
    A condition's own id names the clinic's source page and one age ("fever_photo34_18_"). */
export const conditionKey = (condition) => condition?.family || condition?.id || '';

/** The condition an address names: by its family, or by the id of one age's entry, as older links and saved checks have it.
    The family's main entry covers every age. */
export function conditionById(id, database = conditionDatabase) {
  if (!id) return null;
  const match = database.find((c) => c.id === id) || database.find((c) => c.family === id);
  if (!match?.family) return match || null;
  return database.find((c) => c.family === match.family && c.familyPrimary) || match;
}

/** What the API stores for a check. */
export const checkEntry = ({ condition, name, age }) => ({
  symptoms: [name], matched_conditions: [name], follow_up_answers: { age_group: age, condition_id: condition },
});

/* What three conditions were called in Bangla until December 2026: a reminder that was saved then still finds its condition. */
const CALLED_BEFORE = new Map([
  ['মাথা ব্যাথা', 'headache'], ['মুখে ঘাঁ (ওরাল ক্যান্ডিডিয়াসিস)', 'oral_candidiasis_mouth'], ['জিহ্বা ঘাঁ (ওরাল ক্যান্ডিডিয়াসিস)', 'oral_candidiasis_tongue'],
].map(([name, id]) => [norm(name), id]));
/** The condition a medicine reminder was set for, in the language the app is in now: it was saved as a name in the one of that day. */
export function conditionNamed(saved, language) {
  const name = norm(saved);
  const condition = name && (conditionDatabase.find((c) => norm(c.name) === name || norm(c.translations?.bn?.name) === name) || conditionById(CALLED_BEFORE.get(name)));
  return condition ? conditionName(condition, language) : saved || '';
}
