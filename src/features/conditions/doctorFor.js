/* Which kind of doctor to see for a condition.
   For Veda's own conditions this is a FIRST DRAFT from common practice, for the clinic's doctor to check. The doctor
   decides: in the admin panel, a condition named exactly like one of these can name another kind, and that one counts
   (clinicShape.js). A condition the clinic added itself only has what the clinic chose.
   The first kind is where to start; a second one is offered as "or". A child under 14 starts with the child specialist. */
import { isDoctorType } from '../doctors/doctorTypes.js';

const CHILD_FIRST = ['child'];
/** By condition family (medicalData). `child` is only given where a child has a second kind to go to. */
export const OWN_DOCTORS = {
  constipation: { adult: ['medicine'] },
  oral_candidiasis_mouth: { adult: ['medicine'] },
  oral_candidiasis_tongue: { adult: ['medicine'] },
  aphthous_ulcer: { adult: ['medicine'] },
  jaundice: { adult: ['medicine', 'gastro'] },
  bronchial_asthma: { adult: ['chest', 'medicine'] },
  common_cold: { adult: ['medicine'] },
  headache: { adult: ['medicine', 'nerve'] },
  vertigo: { adult: ['medicine', 'ent'] },
  oedema: { adult: ['medicine'] },
  anxiety_depression: { adult: ['mind'] },
  insomnia: { adult: ['medicine', 'mind'] },
  low_back_pain: { adult: ['bone', 'medicine'] },
  fever: { adult: ['medicine'] },
  chicken_pox: { adult: ['medicine', 'skin'] },
  diarrhoea: { adult: ['medicine'] },
  nausea_vomiting: { adult: ['medicine'] },
  abdominal_pain: { adult: ['medicine'] },
  cough: { adult: ['medicine', 'chest'] },
  uti: { adult: ['medicine', 'urine'] },
  nocturnal_enuresis: { adult: ['urine', 'medicine'] },
  sore_throat: { adult: ['medicine', 'ent'] },
  acute_tonsillitis: { adult: ['ent', 'medicine'], child: ['child', 'ent'] },
  abscess_boil: { adult: ['surgery', 'medicine'], child: ['child', 'surgery'] },
  scabies: { adult: ['skin'], child: ['child', 'skin'] },
  tenia_corporis: { adult: ['skin'], child: ['child', 'skin'] },
  gastritis: { adult: ['medicine', 'gastro'] },
  dengue_fever: { adult: ['medicine'] },
  knee_joint_pain: { adult: ['bone', 'medicine'] },
};

const CHILD_AGES = new Set(['infant', 'child_s', 'child']); // under 14; from 14 the adult's doctor is suggested
export const isChildAge = (age) => CHILD_AGES.has(age);

/** Veda's own suggestion for a family: { adult: [...], child: [...] }, or null for a family it does not know. */
export const ownDoctors = (family) => {
  const own = OWN_DOCTORS[family];
  return own ? { adult: own.adult, child: own.child || CHILD_FIRST } : null;
};

/**
 * The kinds of doctor to suggest, the one to start with first; [] when nothing is known.
 * `chosen`: what the clinic set for this condition in the admin panel, { adult, child } (either may be empty).
 */
export function doctorKinds({ family, age, chosen = null }) {
  const child = isChildAge(age);
  const picked = child ? chosen?.child : chosen?.adult;
  if (isDoctorType(picked)) return [picked];
  const own = ownDoctors(family);
  if (!own) return [];
  return child ? own.child : own.adult;
}
