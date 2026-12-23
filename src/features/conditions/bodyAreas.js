/* Body areas for "Search by body area". Plain data (no React) so it can be
   tested in Node: every condition must be reachable from at least one area.
   Conditions are named exactly as in medicalData. */

export const BODY_AREAS = [
  { id: 'head', label: 'Head',
    conditions: ['Headache', 'Fever', 'Dengue Fever', 'Common Cold', 'Vertigo', 'Insomnia', 'Anxiety & Depression',
      'Aphthous Ulcer', 'Oral Candidiasis (Mouth)', 'Oral Candidiasis (Tongue)'] },
  { id: 'neck', label: 'Neck', conditions: ['Sore Throat', 'Acute Tonsillitis'] },
  { id: 'chest', label: 'Chest', conditions: ['Cough', 'Bronchial Asthma', 'Common Cold', 'Gastritis / Acidity'] },
  { id: 'stomach', label: 'Stomach',
    conditions: ['Abdominal Pain', 'Diarrhoea', 'Nausea & Vomiting', 'Constipation', 'Gastritis / Acidity', 'Jaundice',
      'Urinary Tract Infection (UTI)', 'Nocturnal Enuresis (Bedwetting)'] },
  { id: 'back', label: 'Back & spine', conditions: ['Low Back Pain (LBP)'] },
  { id: 'skin', label: 'Skin', conditions: ['Scabies', 'Tenia Corporis (Ringworm)', 'Abscess / Boil', 'Chicken Pox', 'Jaundice'] },
  { id: 'limbs', label: 'Limbs', conditions: ['Knee Joint Pain', 'Oedema (Swelling)'] },
];

export const bodyArea = (id) => BODY_AREAS.find((a) => a.id === id) || null;

/** The voice assistant asks about arms and legs separately; both are "limbs" here. */
export const areaFromVoice = (name) => bodyArea({ arm: 'limbs', leg: 'limbs' }[name] || name);
