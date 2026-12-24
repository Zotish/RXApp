/* =============================================
   VEDA - Condition search
   Pure helpers shared by the home page and the symptom checker.
   ============================================= */
import { conditionDatabase, getLocalized } from '../../data/medicalData.js';
import { BANGLISH } from './banglish.js';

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

/** Other words people use for a condition: the clinic's own list, and Bangla typed in English letters. */
export const aliasesOf = (c) => [...(c.matchSymptoms || []), ...(BANGLISH[c.family || c.id] || [])].map(norm);

/** How many single-letter slips (a letter added, dropped or swapped for another) turn one word into the other. */
function slips(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Conditions whose name or other word is one slip away ("feverr", "hedache"); two for long words. */
function nearMisses(q, database) {
  if (q.length < 4) return [];
  const allowed = q.length < 8 ? 1 : 2;
  const found = [];
  for (const c of searchable(database)) {
    const words = [norm(c.name), norm(c.translations?.bn?.name), ...aliasesOf(c)].filter((w) => Math.abs(w.length - q.length) <= allowed);
    const off = Math.min(...words.map((w) => slips(q, w)));
    if (off <= allowed) found.push({ c, off });
  }
  return found.sort((a, b) => a.off - b.off).map((f) => f.c);
}

/**
 * Ranked search over condition names (English + Bangla) and the other words people use.
 * Names come first: "fever" lists Fever, then Dengue Fever. Other words are only used when
 * no name fits, best kind of match first, so "fever" never lists conditions that merely mention it.
 * Last of all, a spelling slip is forgiven.
 */
export function searchConditions(query, { limit = 8, database = conditionDatabase } = {}) {
  const q = norm(query);
  if (!q) return [];

  const byName = [[], [], []]; // is the name, starts it, is inside it
  const byAlias = [[], [], []]; // is another word for it, starts one, starts a word inside one
  for (const c of searchable(database)) {
    const en = norm(c.name);
    const bn = norm(c.translations?.bn?.name);
    const aliases = aliasesOf(c);

    if (en === q || bn === q) byName[0].push(c);
    else if (en.startsWith(q) || bn.startsWith(q)) byName[1].push(c);
    else if (en.includes(q) || bn.includes(q)) byName[2].push(c);
    else if (aliases.includes(q)) byAlias[0].push(c);
    else if (aliases.some((a) => a.startsWith(q))) byAlias[1].push(c);
    else if (aliases.some((a) => ` ${a}`.includes(` ${q}`))) byAlias[2].push(c); // from the start of a word: "bone" is not in "breakbone"
  }
  const named = byName.flat();
  const found = named.length ? named : byAlias.find((tier) => tier.length > 0) || nearMisses(q, database);
  return found.slice(0, limit);
}

/** Exact name / alias match, used for voice input and ?q= links. */
export function findExactCondition(query, database = conditionDatabase) {
  const q = norm(query);
  if (!q) return null;
  return searchable(database).find((c) => norm(c.name) === q || norm(c.translations?.bn?.name) === q || aliasesOf(c).includes(q)) || null;
}

export const conditionName = (condition, language) =>
  getLocalized(condition, 'name', language) || condition?.name || '';

/** Links may point at one age's entry; the family's main entry covers every age. */
export function conditionById(id, database = conditionDatabase) {
  const match = database.find((c) => c.id === id);
  if (!match?.family) return match || null;
  return database.find((c) => c.family === match.family && c.familyPrimary) || match;
}

/** What the API stores for a check. */
export const checkEntry = ({ condition, name, age }) => ({
  symptoms: [name], matched_conditions: [name], follow_up_answers: { age_group: age, condition_id: condition },
});
