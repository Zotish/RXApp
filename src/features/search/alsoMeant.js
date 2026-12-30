/* What the words in a search box mean when they are no condition's name: a first-aid guide, the emergency number, a kind of
   doctor. The rules are the voice assistant's, so that writing "সাপে কেটেছে" finds what saying it does. No React here. */
import { doctorKindSaid } from '../doctors/spoken.js';
import { conditionById, searchConditions } from '../conditions/conditionSearch.js';
import { conditionSaid, guideNamed, isEmergency } from '../voice/commands.js';
import { eitherSaid, isAComplaint, isBeyondVeda } from '../voice/complaints.js';

/**
 * What to show for `text`, typed to find a symptom: { conditions, guide, urgent, doctor }.
 *   conditions  by name first; otherwise the one a sentence names, or the two that "পেট খারাপ" can be
 *   guide       the first-aid guide these words ask for, or null
 *   urgent      the emergency number belongs on top: an ambulance matter, or one Veda has no page for (pain in the chest)
 *   doctor      a kind of doctor (doctorTypes.js) or 'any', when Veda has nothing on the complaint itself; else ''
 * `database`: the conditions to look in; `added`: the guides the clinic put in.
 */
export function alsoMeant(text, { database, added = [] } = {}) {
  const typed = String(text || '').trim();
  if (typed.length < 2) return { conditions: typed ? searchConditions(typed, { limit: 99, database }) : [], guide: null, urgent: false, doctor: '' };
  const byName = searchConditions(typed, { limit: 99, database });
  const urgent = isEmergency(typed) || isBeyondVeda(typed);
  // One everyday word ("রক্ত") asks for a guide only when no condition is called so.
  const guide = guideNamed(typed, { loose: !byName.length, added });
  let conditions = byName;
  if (!byName.length && !urgent && !guide) {
    const said = conditionSaid(typed, database)?.condition;
    conditions = said ? [said] : (eitherSaid(typed) || []).map((id) => conditionById(id, database)).filter(Boolean);
  }
  const doctor = conditions.length || guide ? '' : doctorKindSaid(typed) || (urgent || isAComplaint(typed) ? 'any' : '');
  return { conditions, guide, urgent, doctor };
}
