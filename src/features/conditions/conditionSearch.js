/* =============================================
   VEDA - Condition search & check recording
   Pure helpers shared by the home page and the symptom checker.
   ============================================= */
import { conditionDatabase, getLocalized } from '../../data/medicalData.js';

export const AGE_GROUPS = [
  { id: 'infant', en: '7 mo – 2 yrs', bn: '৭ মাস – ২ বছর' },
  { id: 'child_s', en: '3 – 8 yrs', bn: '৩ – ৮ বছর' },
  { id: 'child', en: '9 – 13 yrs', bn: '৯ – ১৩ বছর' },
  { id: 'teen', en: '14 – 17 yrs', bn: '১৪ – ১৭ বছর' },
  { id: 'adult', en: 'Adult (18+)', bn: 'প্রাপ্তবয়স্ক (১৮+)' },
];

export const ageLabel = (id, language) => {
  const group = AGE_GROUPS.find((g) => g.id === id);
  return group ? group[language === 'bn' ? 'bn' : 'en'] : '';
};

const norm = (s) => String(s || '').toLowerCase().trim();

/** Only the "primary" entry of each condition family is searchable; ages resolve later. */
const searchable = (database) => database.filter((c) => !c.family || c.familyPrimary);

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

/** Save a completed check to the API (best effort) and to this device. */
export function recordCheck(resolved, ageId, language, logToServer) {
  const name = conditionName(resolved, language);
  const entry = {
    symptoms: [name],
    matched_conditions: [name],
    follow_up_answers: { age_group: ageId, condition_id: resolved.id },
  };
  if (typeof logToServer === 'function') {
    Promise.resolve(logToServer(entry)).catch(() => { /* offline is fine */ });
  }
  try {
    const prev = JSON.parse(localStorage.getItem('veda_local_history') || '[]');
    prev.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      condition_id: resolved.id,
      condition_name: name,
      matched_conditions: [name],
      follow_up_answers: { age_group: ageId },
      created_at: new Date().toISOString(),
    });
    localStorage.setItem('veda_local_history', JSON.stringify(prev.slice(0, 50)));
  } catch { /* storage unavailable */ }
}
