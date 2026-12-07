/* =============================================
   Prescription-only medicines (antibiotics)

   Bangladesh's Drugs and Cosmetics Act 2023 bans selling antibiotics without a
   registered doctor's prescription. Veda therefore never shows an antibiotic's
   dose, timing or duration. The app shows one "antibiotic: doctor's
   prescription needed" line instead, and the public API strips the dosing.

   Brands are the ones used in the condition data; each generic was checked
   against Bangladeshi drug indexes. Add new antibiotic brands here.
   Used by both the web app and the server, so keep it dependency-free.
   ============================================= */

export const ANTIBIOTIC_BRANDS = {
  cefotil: 'Cefuroxime',
  'cefotil plus': 'Cefuroxime + Clavulanic acid',
  doxin: 'Doxycycline',
  filmet: 'Metronidazole',
  flamyd: 'Metronidazole',
  fluclox: 'Flucloxacillin',
  zimax: 'Azithromycin',
};

// "Tab. Cefotil Plus 500mg" → "cefotil plus 500mg"; "Cefotil" → "cefotil".
const FORM_PREFIX = /^(tab|cap|syp|supp|susp|drop|drops|cream|gel|inha|inj|paste|powder|saline|soap|lotion)\.?\s+/i;

function normalise(name) {
  return String(name || '').trim().replace(FORM_PREFIX, '').toLowerCase();
}

const BRAND_PATTERN = new RegExp(
  `^(${Object.keys(ANTIBIOTIC_BRANDS).sort((a, b) => b.length - a.length).join('|')})\\b`,
);

/** True when a medicine name (with or without "Tab."/"Syp." etc.) is an antibiotic. */
export function isAntibiotic(name) {
  return BRAND_PATTERN.test(normalise(name));
}

/** Splits a medicine list into ones Veda may show with doses, and antibiotics. */
export function splitMedicines(medicines = []) {
  const shown = [];
  const antibiotics = [];
  for (const m of medicines) (isAntibiotic(m?.name) ? antibiotics : shown).push(m);
  return { shown, antibiotics };
}

/** Removes dosing details from antibiotics; other medicines are returned unchanged. */
export function redactAntibioticDoses(medicines = []) {
  return medicines.map((m) => (isAntibiotic(m?.name)
    ? { form: m.form, name: m.name, prescription_only: true }
    : m));
}
