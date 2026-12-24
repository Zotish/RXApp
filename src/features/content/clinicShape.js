/* What the clinic adds in the admin panel, turned into the shapes the screens already use (no React, no network).
   Bangla is only ever what the clinic typed: where they left it empty, the English lines are shown. */

import { isDoctorType } from '../doctors/doctorTypes.js';

export const CLINIC_PREFIX = 'clinic-';
const key = (name) => String(name || '').normalize('NFC').toLowerCase().trim();
const or = (lines, fallback) => (lines?.length ? lines : fallback || []);
/** The kinds of doctor the clinic chose for a condition: one for adults, one for children under 14; null where none. */
const chosenDoctors = (c) => ({
  adult: isDoctorType(c.doctor_type) ? c.doctor_type : null,
  child: isDoctorType(c.doctor_type_child) ? c.doctor_type_child : null,
});

/** A condition from the admin panel: guidance and warning signs, no medicines and no ages. */
export const clinicCondition = (c) => ({
  id: `${CLINIC_PREFIX}${c.id}`,
  clinic: true,
  name: c.name,
  description: c.description || '',
  matchSymptoms: c.match_symptoms || [],
  advice: c.primary_care || [],
  seekCare: c.when_to_see_doctor || [],
  doctors: chosenDoctors(c),
  translations: {
    bn: {
      name: c.name_bn || c.name,
      description: c.description_bn || c.description || '',
      advice: or(c.primary_care_bn, c.primary_care),
      seekCare: or(c.when_to_see_doctor_bn, c.when_to_see_doctor),
    },
  },
});

/** A first-aid guide from the admin panel. */
export const clinicGuide = (g) => ({
  id: `${CLINIC_PREFIX}${g.id}`,
  clinic: true,
  title: g.title,
  urgency: ['critical', 'high'].includes(g.urgency) ? 'critical' : 'moderate',
  steps: g.steps || [],
  translations: { bn: { title: g.title_bn || g.title, steps: or(g.steps_bn, g.steps) } },
});

/**
 * Sorts what the clinic added. An entry named exactly like one of Veda's own conditions only lends that condition
 * its warning signs (`warnings`) and its choice of doctor (`doctors`); every other entry is a condition of its own.
 */
export function shapeClinicContent({ conditions = [], guides = [] } = {}, ownNames = []) {
  const own = new Set(ownNames.map(key));
  const shaped = conditions.filter((c) => c?.id && c?.name).map(clinicCondition);
  return {
    conditions: shaped.filter((c) => !own.has(key(c.name))),
    warnings: Object.fromEntries(shaped
      .filter((c) => own.has(key(c.name)) && c.seekCare.length)
      .map((c) => [key(c.name), { en: c.seekCare, bn: c.translations.bn.seekCare }])),
    doctors: Object.fromEntries(shaped
      .filter((c) => own.has(key(c.name)) && (c.doctors.adult || c.doctors.child))
      .map((c) => [key(c.name), c.doctors])),
    guides: guides.filter((g) => g?.id && g?.title && g.steps?.length).map(clinicGuide),
  };
}

/** The clinic's warning signs for one of Veda's own conditions, in the person's language. */
export const seekCareFor = (content, name, language) => content?.warnings?.[key(name)]?.[language === 'bn' ? 'bn' : 'en'] || [];

/** The kinds of doctor the clinic chose for one of Veda's own conditions: { adult, child }, or null. */
export const chosenDoctorsFor = (content, name) => content?.doctors?.[key(name)] || null;
