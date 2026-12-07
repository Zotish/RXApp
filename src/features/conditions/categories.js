/* Condition categories for browsing on the Check symptoms page.
   Plain data (no React) so it can be tested in Node. Every primary condition
   in medicalData must appear in exactly one category; a test checks this. */

export const CATEGORIES = [
  { id: 'fever', en: 'Fever', bn: 'জ্বর',
    conditions: ['Fever', 'Dengue Fever', 'Chicken Pox', 'Jaundice'] },
  { id: 'cold', en: 'Cold & cough', bn: 'সর্দি-কাশি',
    conditions: ['Common Cold', 'Cough', 'Sore Throat', 'Acute Tonsillitis', 'Bronchial Asthma'] },
  { id: 'stomach', en: 'Stomach', bn: 'পেট',
    conditions: ['Diarrhoea', 'Nausea & Vomiting', 'Abdominal Pain', 'Gastritis / Acidity', 'Constipation'] },
  { id: 'skin', en: 'Skin', bn: 'ত্বক',
    conditions: ['Scabies', 'Tenia Corporis (Ringworm)', 'Abscess / Boil'] },
  { id: 'mouth', en: 'Mouth', bn: 'মুখ',
    conditions: ['Aphthous Ulcer', 'Oral Candidiasis (Mouth)', 'Oral Candidiasis (Tongue)'] },
  { id: 'pain', en: 'Pain', bn: 'ব্যথা',
    conditions: ['Headache', 'Low Back Pain (LBP)', 'Knee Joint Pain', 'Oedema (Swelling)'] },
  { id: 'mind', en: 'Mind & sleep', bn: 'মন ও ঘুম',
    conditions: ['Anxiety & Depression', 'Insomnia', 'Vertigo'] },
  { id: 'urine', en: 'Urine', bn: 'প্রস্রাব',
    conditions: ['Urinary Tract Infection (UTI)', 'Nocturnal Enuresis (Bedwetting)'] },
];

const BY_NAME = new Map(CATEGORIES.flatMap((c) => c.conditions.map((name) => [name, c])));

/** The category a condition belongs to (by its English name), or null. */
export const categoryOf = (condition) => BY_NAME.get(condition?.name) || null;
