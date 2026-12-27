/* Plain English for what a condition's own words already say ("ঘুম কম" → "no sleep"), because the English names are
   hard ones: Insomnia, Scabies, Oedema. Search words only: each list belongs to one condition family in medicalData.js.
   A list holds what the clinic's own Bangla words mean and nothing more: which condition a new symptom belongs to is
   for the clinic's doctor, who should also read these once.
   Whole phrases, not everyday words ("swollen feet", never "swollen" or "worried"): a spoken sentence is searched for
   them, and "my tonsils are swollen" is not about swollen feet. */
export const PLAIN_ENGLISH = {
  cough: ['coughing', 'dry cough', 'phlegm'],
  common_cold: ['colds', 'runny nose', 'running nose'],
  headache: ['head pain', 'head ache'],
  vertigo: ['dizzy', 'giddiness', 'head spinning'],
  abdominal_pain: ['stomach ache', 'stomachache', 'tummy ache', 'tummy pain', 'belly pain', 'belly ache'],
  diarrhoea: ['loose stool', 'loose stools', 'loose motions', 'watery stool'],
  constipation: ['constipated', 'hard stool', 'hard stools'],
  nausea_vomiting: ['nauseous', 'throwing up'],
  sore_throat: ['throat pain', 'throat ache'],
  scabies: ['itching', 'itchy', 'itch'],
  abscess_boil: ['boils'],
  insomnia: ['sleepless', 'sleeplessness', 'no sleep', 'not sleeping', 'lack of sleep', "can't sleep", 'cant sleep', 'cannot sleep'],
  anxiety_depression: ['anxious', 'depressed'],
  low_back_pain: ['backache', 'back ache', 'lower back pain', 'waist pain'],
  knee_joint_pain: ['knee ache'],
  oedema: ['swollen feet', 'swollen legs'],
  bronchial_asthma: ['asthmatic', 'breathing difficulty', 'difficulty breathing', 'shortness of breath', 'short of breath', 'breathless', 'breathlessness'],
  aphthous_ulcer: ['mouth ulcer', 'mouth ulcers', 'mouth sore', 'mouth sores'],
  nocturnal_enuresis: ['bed wetting', 'wetting the bed'],
};
