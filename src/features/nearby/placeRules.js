/* Which map entries count as a hospital or clinic for Nearby, and how their names are tidied (no React, no data).
   The script that builds the country list and the live map search both use these rules, so the two never disagree. */

const BANGLA = /[\u0980-\u09ff]/;
const LATIN_WORD = /[A-Za-z]{2}/;

/** Letters and digits only, in lower case: "Square Hospitals Ltd." and "square hospitals ltd" are the same name. */
export const plainName = (name) => String(name || '').normalize('NFC').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/* Mappers tag many things as a clinic or hospital that a sick person should not be sent to. */
const NOT_FOR_PEOPLE = /veterinar|animal|livestock|\bpet\b|\bvet\b|প্রাণী|পশু/i;
const NOT_GENERAL_CARE = new RegExp([
  'hijama', 'cupping', 'homeo', 'unani', 'herbal', 'ayurved', 'হোমিও', 'হিজামা', 'ইউনানী', // other systems of medicine
  'beauty', 'parlou?r', 'slimming', 'cosmetic', 'laser skin', // looks, not illness
  'dent[ae]l', 'dantal', 'dentist', 'ডেন্টাল', 'দাঁতের', 'দন্ত', 'physio', 'ফিজিও', // their own kind of practice
  'pharmacy', 'pharma\\b', 'ফার্মেসি', 'ফার্মেসী', 'medicine? corner', 'medical hall', 'মেডিকেল হল', 'drug house', 'optic', 'blood bank', // shops and stores
  'information cent', 'supply chain', 'head office', // offices
].join('|'), 'i');
/* One room, ward or building of a hospital that has its own entry. Some of these words are also part of real names
   ("5 No Ward Community Clinic", "City Hospital, Block E"), so those only count when nothing says it is a place of care. */
const ALWAYS_A_PART = /\b(opd|icu|ccu|nicu|bldg|buding|main gate|gate no)\b/i;
const OFTEN_A_PART = /\b(ward|block|department|dept|outdoor|indoor|building|extension|cabin|canteen|morgue|hostel|dormitory)\b/i;
const PLACE_OF_CARE = /hospital|clinic|cent(re|er)|complex|health|হাসপাতাল|হসপিটাল|ক্লিনিক|কেন্দ্র|স্বাস্থ্য/i;

/** Mapped as a clinic by mistake, unless its name says it is one after all ("School Health Clinic"). */
const SOMETHING_ELSE = /\b(school|madrasah?|mosque|masjid|office|guest house|hotel|restaurant|shop|store|market)\b|^road\b|বিদ্যালয়|মসজিদ|মাদ্রাসা/i;
/** A few letters typed to fill the name box: "tyu", "ghdgn". Short names in capitals are real ("BRAC", "CRP"). */
const TYPED_ANYTHING = /^[a-z]{1,5}$/;

/* One doctor's own consulting room ("Dr. Md. Rezaul Karim", "Dr Nighat Rahman Chamber"): no place to walk into when ill.
   A hospital named after a doctor ("Dr. M R Khan Shishu Hospital") says what it is, and stays. */
const A_DOCTORS_NAME = /^(prof|pro|dr|doctor)\b|^(ডাঃ|ডা\.|ডা |ডাক্তার|অধ্যাপক)/i;
const A_DOCTORS_ROOM = /ch[ae]mber|চেম্বার/i;
const SAYS_WHAT_IT_IS = /medical college|nursing|maternity|institute|foundation|diagnos|মেডিকেল কলেজ|নার্সিং/i;

/** Should a place with this name be listed? Nameless places are not: nobody could ask for them or check them. */
export function isCarePlace(name) {
  const said = String(name || '').trim();
  if (said.length < 3 || TYPED_ANYTHING.test(said)) return false;
  if (NOT_FOR_PEOPLE.test(said) || NOT_GENERAL_CARE.test(said) || ALWAYS_A_PART.test(said)) return false;
  if (A_DOCTORS_ROOM.test(said) || (A_DOCTORS_NAME.test(said) && !PLACE_OF_CARE.test(said) && !SAYS_WHAT_IT_IS.test(said))) return false;
  return PLACE_OF_CARE.test(said) || !(OFTEN_A_PART.test(said) || SOMETHING_ELSE.test(said));
}

const LONG_NAME = 48;
/** What kind of place it is, written after the name by whoever copied it from a listing: "Alif General Hospital, Hospital". */
const KIND_ONLY = /^((government|general|private|children'?s|eye|specialized|medical|public) )?(hospital|clinic|medical clinic|medical cent(re|er)|diagnostic cent(re|er)|health consultant|doctor|hospital department|os)$/i;
/**
 * Some names carry the address too: "South Point Hospital, Agrabad Access Rd, Chotopool, Chattogram".
 * A name that is long, or has two commas or more, is cut at its first comma (the second, when the first part is only
 * a few letters, as in "ICDDR, B …"), and what follows is handed back as `rest`. A short name with one comma is left
 * alone: "Sadar Hospital, Natore" needs its town.
 */
export function tidyName(name) {
  const parts = String(name || '').replace(/\s+/g, ' ').split(',').map((p) => p.trim()).filter(Boolean);
  const named = parts.filter((part, i) => i === 0 || !KIND_ONLY.test(part));
  const full = named.join(', ');
  if (named.length < 2 || (full.length <= LONG_NAME && named.length < 3)) return { name: full, rest: '' };
  const take = named[0].length < 8 && named.length > 2 ? 2 : 1;
  return { name: named.slice(0, take).join(', '), rest: named.slice(take).join(', ') };
}

// Two letters make a word. In Bangla a vowel sign may stand between them: "হোম" is হ, a sign, ম.
const NAME_WORDS = (part) => part.split(' ').filter((w) => /\p{L}\p{M}*\p{L}/u.test(w)).length;
/**
 * "ABC Eye Hospital এবিসি চক্ষু হাসপাতাল" and "Mukti Clinic(মুক্তি ক্লিনিক)" hold one name twice. Gives each script its
 * own name when both halves are real names (two words or more); otherwise the name stays whole under the script it
 * starts in.
 */
export function splitScripts(name) {
  const full = String(name || '').replace(/\s+/g, ' ').trim();
  if (!BANGLA.test(full)) return { latin: full, bangla: '' };
  if (!LATIN_WORD.test(full)) return { latin: '', bangla: full };
  const banglaFirst = full.search(BANGLA) < full.search(/[A-Za-z]/);
  const turn = full.search(banglaFirst ? /[A-Za-z]/ : BANGLA);
  // Brackets, dashes and slashes between the two halves belong to neither name.
  const edge = /^[\s()[\]/|,;:–-]+|[\s()[\]/|,;:–-]+$/g;
  const [a, b] = [full.slice(0, turn).replace(edge, ''), full.slice(turn).replace(edge, '')];
  const oneScript = (part, bangla) => (bangla ? !LATIN_WORD.test(part) : !BANGLA.test(part));
  if (NAME_WORDS(a) >= 2 && NAME_WORDS(b) >= 2 && oneScript(a, banglaFirst) && oneScript(b, !banglaFirst)) {
    return banglaFirst ? { latin: b, bangla: a } : { latin: a, bangla: b };
  }
  return banglaFirst ? { latin: '', bangla: full } : { latin: full, bangla: '' };
}
