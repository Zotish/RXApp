/* A doctor asked for by voice: the kind of doctor, or a doctor's name. Plain data, no React.
   Doctors' names are kept in English letters and a name spoken in Bangla is written in Bangla letters, so the two
   are compared by their consonants alone: "রহমান" and "Rahman" are both r-h-m-n. */
import { fold, hears } from '../voice/words.js';
import { DOCTOR_TYPE_IDS } from './doctorTypes.js';

/* What people say for each kind (doctorTypes.js), from the particular to the general like the kinds themselves. */
const KIND_WORDS = {
  child: ['child', 'children', 'kids', 'paediatric', 'pediatric', 'paediatrics', 'pediatrics', 'pediatrician', 'শিশু', 'বাচ্চা', 'পেডিয়াট্রিক', 'shishu', 'baccha'],
  skin: ['skin', 'dermatology', 'dermatologist', 'চর্ম', 'ত্বক', 'স্কিন', 'চামড়া'],
  ent: ['ent', 'ear nose throat', 'নাক কান গলা', 'ইএনটি', 'কান$', 'নাক$'],
  chest: ['chest', 'lung', 'lungs', 'বক্ষ', 'ফুসফুস'],
  gastro: ['gastro', 'gastroenterology', 'liver', 'stomach', 'লিভার', 'গ্যাস্ট্রো', 'পরিপাক', 'পেটের'],
  urine: ['kidney', 'urology', 'urologist', 'nephrology', 'কিডনি', 'মূত্র', 'ইউরোলজি'],
  nerve: ['neuro', 'neurology', 'neurologist', 'nerve', 'স্নায়ু', 'নিউরো', 'নার্ভ'],
  mind: ['psychiatrist', 'psychiatry', 'mental', 'মানসিক', 'মনোরোগ', 'সাইকিয়াট্রি'],
  // "হাড়" as a whole word: with ড় heard as র it would also begin "হার্ট".
  bone: ['bone', 'bones', 'orthopaedic', 'orthopedic', 'orthopaedics', 'orthopedics', 'হাড়$', 'হাড়ের$', 'হাড়ে$', 'অর্থোপেডিক'],
  // "হৃদরোগ" is often heard as two words.
  heart: ['heart', 'cardiology', 'cardiologist', 'cardiac', 'হৃদরোগ', 'হৃদ রোগ', 'হার্ট', 'হৃদয়', 'কার্ডিওলজি'],
  diabetes: ['diabetes', 'hormone', 'endocrinology', 'ডায়াবেটিস', 'হরমোন'],
  women: ['gynaecology', 'gynecology', 'gynaecologist', 'gynecologist', 'gynae', 'gyne', 'women', 'গাইনি', 'স্ত্রীরোগ', 'স্ত্রী রোগ', 'গাইনোকোলজি', 'মহিলা'],
  eye: ['eye', 'eyes', 'চোখ', 'চক্ষু'],
  dental: ['dentist', 'dental', 'tooth', 'teeth', 'দাঁত', 'দন্ত', 'ডেন্টাল', 'ডেন্টিস্ট'],
  surgery: ['surgeon', 'surgery', 'সার্জারি', 'সার্জন', 'অপারেশন'],
  medicine: ['medicine', 'physician', 'general', 'মেডিসিন', 'জেনারেল', 'সাধারণ'],
};
const KINDS = DOCTOR_TYPE_IDS.map((id) => [id, hears(KIND_WORDS[id] || [])]);

/** The kind of doctor these words ask for (an id from doctorTypes.js), or null. */
export const doctorKindSaid = (text) => { const said = fold(text); return KINDS.find(([, has]) => has(said))?.[0] || null; };

const SOUND = {
  ক: 'k', খ: 'k', গ: 'g', ঘ: 'g', চ: 'c', ছ: 'c', জ: 'j', ঝ: 'j', য: 'j', ট: 't', ঠ: 't', ত: 't', থ: 't', ৎ: 't', ড: 'd', ঢ: 'd', দ: 'd', ধ: 'd',
  ন: 'n', ণ: 'n', ঙ: 'n', ঞ: 'n', 'ং': 'n', প: 'p', ফ: 'f', ব: 'b', ভ: 'b', ম: 'm', র: 'r', ল: 'l', শ: 's', ষ: 's', স: 's', হ: 'h',
};
const TITLES = new Set(['dr', 'doctor', 'prof', 'professor', 'md', 'sir', 'madam', 'ডাক্তার', 'ডক্টর', 'ডা', 'প্রফেসর', 'অধ্যাপক', 'সাহেব', 'স্যার', 'ম্যাডাম', 'আপা'].map(fold));
/** Whether a name was said at all, and not only "ডাক্তার". */
export const hasName = (text) => fold(text).split(' ').some((word) => word && !TITLES.has(word));

/** One word of a name as its consonants: "রহমান" and "Rahman" → "rhmn". Vowels are written too many ways to compare. */
export function consonants(word) {
  const text = fold(word).replace(/য\u09bc/g, ''); // য় is a glide between vowels, not a consonant
  const latin = text
    .replace(/chh|ch/g, 'C').replace(/c/g, 'k').replace(/C/g, 'c') // "ch" is চ; a "c" alone sounds like k
    .replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/jh/g, 'j').replace(/th/g, 't').replace(/dh/g, 'd').replace(/ph/g, 'f').replace(/bh/g, 'b').replace(/sh/g, 's')
    .replace(/v/g, 'b').replace(/z/g, 'j').replace(/q/g, 'k').replace(/x/g, 'ks');
  return [...latin].map((letter) => SOUND[letter] ?? (/[bcdfghjklmnprst]/.test(letter) ? letter : '')).join('').replace(/(.)\1+/g, '$1');
}

/**
 * The doctors whose name was said: every word said (but "Dr.", "ডাক্তার") is a word of the name, or sounds like one.
 * Several doctors can fit ("রহমান"); the screen then shows them all.
 */
export function doctorsNamed(text, doctors) {
  const said = fold(text).split(' ').filter((word) => word && !TITLES.has(word));
  const heard = said.map((word) => ({ word, sound: consonants(word) })).filter(({ sound }) => sound);
  if (!heard.length) return [];
  return doctors.filter((doctor) => {
    const words = fold(doctor.name).split(' ').filter((word) => !TITLES.has(word));
    const sounds = words.map(consonants);
    return heard.every(({ word, sound }) => words.includes(word) || sounds.includes(sound));
  });
}
