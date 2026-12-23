/* =============================================
   VEDA - Condition search
   Pure helpers shared by the home page and the symptom checker.
   ============================================= */
import { conditionDatabase, getLocalized } from '../../data/medicalData.js';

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

/**
 * Ranked search over condition names (English + Bangla) and their aliases.
 * Earlier tiers win outright so "fever" never lists conditions that merely mention it.
 */
export function searchConditions(query, { limit = 8, database = conditionDatabase } = {}) {
  const q = norm(query);
  if (!q) return [];

  const tiers = [[], [], [], [], [], []];
  for (const c of searchable(database)) {
    const en = norm(c.name);
    const bn = norm(c.translations?.bn?.name);
    const aliases = (c.matchSymptoms || []).map(norm);

    if (en === q || bn === q) tiers[0].push(c);
    else if (en.startsWith(q) || bn.startsWith(q)) tiers[1].push(c);
    else if (aliases.includes(q)) tiers[2].push(c);
    else if (en.includes(q) || bn.includes(q)) tiers[3].push(c);
    else if (aliases.some((a) => a.startsWith(q))) tiers[4].push(c);
    else if (aliases.some((a) => a.includes(q))) tiers[5].push(c);
  }
  const best = tiers.find((tier) => tier.length > 0) || [];
  return best.slice(0, limit);
}

/** Exact name / alias match, used for voice input and ?q= links. */
export function findExactCondition(query, database = conditionDatabase) {
  const q = norm(query);
  if (!q) return null;
  return searchable(database).find((c) => {
    if (norm(c.name) === q || norm(c.translations?.bn?.name) === q) return true;
    return (c.matchSymptoms || []).some((a) => norm(a) === q);
  }) || null;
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
