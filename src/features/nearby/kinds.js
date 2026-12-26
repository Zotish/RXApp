/* What each kind of place (placeRules.js KINDS) is called: one of them, and a list of them. No React. */
export const KIND_NAMES = {
  hospital: ['Hospital', 'Hospitals'],
  clinic: ['Clinic', 'Clinics'],
  'health-centre': ['Health centre', 'Health centres'],
  'community-clinic': ['Community clinic', 'Community clinics'],
  diagnostic: ['Diagnostic centre', 'Diagnostic centres'],
};

/** The kind a place is drawn as (its colour and small picture, veda.css .kind-…): a place saved long ago, or of a
    kind this app does not know, is drawn as a hospital, which is also what it is called. */
export const markOf = (type) => (Object.hasOwn(KIND_NAMES, type ?? '') ? type : 'hospital');
