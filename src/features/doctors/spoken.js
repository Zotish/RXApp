/* A doctor asked for by voice: the kind of doctor, or a doctor's name. Plain data, no React.
   Doctors' names are kept in English letters and a name spoken in Bangla is written in Bangla letters, so the two
   are compared by their consonants alone (words.js): "রহমান" and "Rahman" are both r-h-m-n. */
import { timesIn } from '../voice/times.js';
import { consonants, fold, hears } from '../voice/words.js';
import { DOCTOR_TYPE_IDS, kindOfDoctor } from './doctorTypes.js';

export { consonants };

/* What people say for each kind (doctorTypes.js), from the particular to the general like the kinds themselves. */
const KIND_WORDS = {
  child: ['child', 'children', 'kids', 'baby', 'paediatric', 'pediatric', 'paediatrics', 'pediatrics', 'pediatrician', 'paediatrician', 'শিশু', 'বাচ্চা', 'বাবু', 'চাইল্ড', 'বেবি', 'পেডিয়াট্রিক', 'shishu', 'sishu', 'baccha', 'bacchar',
    'baccar', 'bachar', 'babur'],
  skin: ['চুল পড়', 'চুল উঠ', 'চুলকা', 'এলার্জি', 'অ্যালার্জি', 'র‍্যাশ', 'ব্রণ', 'মেছতা', 'brun', 'broun', 'bron', 'broner', 'pimple*', 'mechta', 'chul por*', 'chul uth*', 'chulka*', 'alergi*', 'allergi*', 'allergy', 'hair fall*', 'hair loss', 'losing hair', 'rash', 'rashes', 'acne', 'chormo', 'skin', 'dermatology', 'dermatologist', 'চর্ম', 'ত্বক', 'স্কিন', 'চামড়া'],
  ent: ['কানে$', 'কানের$', 'কান দ', 'নাকের$', 'kan', 'kane', 'kaner', 'naker', 'ear', 'ears', 'nose', 'ent', 'ear nose throat', 'নাক কান গলা', 'ইএনটি', 'কান$', 'নাক$'],
  chest: ['chest', 'lung', 'lungs', 'বক্ষ', 'ফুসফুস'],
  gastro: ['gastric', 'gastrik', 'gestric', 'গ্যাস্ট্রিক', 'গ্যাসের', 'gas er', 'gaser', 'gastro', 'gastroenterology', 'liver', 'stomach', 'লিভার', 'গ্যাস্ট্রো', 'পরিপাক', 'পেটের'],
  urine: ['kidney', 'urology', 'urologist', 'nephrology', 'কিডনি', 'মূত্র', 'ইউরোলজি'],
  nerve: ['neuro', 'neurology', 'neurologist', 'nerve', 'স্নায়ু', 'নিউরো', 'নার্ভ'],
  mind: ['মন খারাপ', 'টেনশন', 'কাউন্সেলর', 'counsellor', 'counselor', 'mon kharap', 'tension', 'depression', 'depressed', 'psychiatrist', 'psychiatry', 'mental', 'মানসিক', 'মনোরোগ', 'সাইকিয়াট্রি'],
  // "হাড়" as a whole word: with ড় heard as র it would also begin "হার্ট".
  bone: ['bone', 'bones', 'orthopaedic', 'orthopedic', 'orthopaedics', 'orthopedics', 'হাড়$', 'হাড়ের$', 'হাড়ে$', 'অর্থোপেডিক'],
  // "হৃদরোগ" is often heard as two words.
  heart: ['বুক ধড়ফড়', 'বুক ধরফর', 'বুক ধড়পড়', 'buk dhor*', 'buk dhar*', 'palpitation*', 'heart', 'cardiology', 'cardiologist', 'cardiac', 'হৃদরোগ', 'হৃদ রোগ', 'হার্ট', 'হৃদয়', 'কার্ডিওলজি', 'কার্ডিওলজিস্ট', 'hridrog', 'hridoy', 'hrid rog'],
  diabetes: ['diabetis', 'diabetic*', 'daybetis', 'diabates', 'সুগার', 'থাইরয়েড', 'thyroid', 'diabetes', 'hormone', 'endocrinology', 'ডায়াবেটিস', 'হরমোন'],
  women: ['প্রেগন', 'গর্ভ', 'মাসিক', 'পিরিয়ড', 'পোয়াতি', 'pregnan*', 'period', 'periods', 'masik', 'gaini', 'gainy', 'gyni', 'gorbho*', 'gorvo*', 'gynaecology', 'gynecology', 'gynaecologist', 'gynecologist', 'gynae', 'gyne', 'women', 'গাইনি', 'স্ত্রীরোগ', 'স্ত্রী রোগ', 'গাইনোকোলজি', 'মহিলা'],
  eye: ['chokh', 'chok', 'chokher', 'choker', 'chokhe', 'choke', 'eye', 'eyes', 'চোখ', 'চক্ষু'],
  dental: ['dat', 'dater', 'date betha', 'dat er', 'danter', 'daat', 'daater', 'toothache', 'dentist', 'dental', 'tooth', 'teeth', 'দাঁত', 'দন্ত', 'ডেন্টাল', 'ডেন্টিস্ট'],
  surgery: ['surgeon', 'surgery', 'সার্জারি', 'সার্জন', 'অপারেশন'],
  medicine: ['medicine', 'physician', 'general', 'মেডিসিন', 'জেনারেল', 'সাধারণ'],
};
const KINDS = DOCTOR_TYPE_IDS.map((id) => [id, hears(KIND_WORDS[id] || [])]);

/** The kind of doctor these words ask for (an id from doctorTypes.js), or null. */
export const doctorKindSaid = (text) => { const said = fold(text); return KINDS.find(([, has]) => has(said))?.[0] || null; };

const TITLES = new Set(['dr', 'doctor', 'prof', 'professor', 'md', 'sir', 'madam', 'ডাক্তার', 'ডক্টর', 'ডা', 'প্রফেসর', 'অধ্যাপক', 'সাহেব', 'স্যার', 'ম্যাডাম', 'আপা'].map(fold));
/** Whether a name was said at all, and not only "ডাক্তার". */
export const hasName = (text) => fold(text).split(' ').some((word) => word && !TITLES.has(word));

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

/**
 * The doctors a search box finds: by a part of the name, the speciality or the degrees as they are written, by the kind of doctor
 * ("হার্ট"), or by a name typed in the other alphabet, from its beginning on: "ইভ" and "ইভা" both find Dr. Eva Rahman.
 * `lineOf(doctor)`: the speciality as the list shows it.
 */
export function doctorsTyped(text, doctors, lineOf = () => '') {
  const typed = fold(text).trim();
  if (!typed) return doctors;
  const kind = doctorKindSaid(text);
  const words = typed.split(' ').filter((word) => !TITLES.has(word)).map((word) => ({ word, sound: consonants(word), vowelFirst: startsWithAVowel(word) }));
  if (!words.length) return doctors; // "ডাক্তার"
  const named = (doctor) => {
    const parts = fold(doctor.name).split(' ').filter((part) => !TITLES.has(part));
    return words.every(({ word, sound, vowelFirst }) => parts.some((part) => part.startsWith(word)
      || (startsWithAVowel(part) === vowelFirst && (sound ? consonants(part).startsWith(sound) && (sound.length > 1 || consonants(part).length === 1) : vowelFirst))));
  };
  return doctors.filter((doctor) => fold(`${doctor.name} ${lineOf(doctor)} ${doctor.specialization || ''} ${doctor.qualification || ''}`).includes(typed)
    || (kind && kindOfDoctor(doctor) === kind) || named(doctor));
}

/* Bangla endings on a name: "হাসানরে", "হাসানের কাছে", "ইভাকে". */
const NAME_ENDINGS = ['েরটা', 'েরটি', 'রটা', 'রটি', 'েরে', 'ের', 'কে', 'রে', 'র', 'টা'].map(fold);
/* Everyday words that sound like a name when only the consonants are compared: "আমার" and Omar, "নাম" and Naim. */
const NO_NAME = new Set(['আমার', 'আমারে', 'আমাকে', 'আমি', 'আমাদের', 'তোমার', 'নাম', 'নামে', 'সময়', 'সময়ে', 'জন্য', 'কাছে', 'সাথে', 'করো', 'করেন', 'করে', 'কর', 'করুন', 'দেখান', 'দেখাও', 'দাও', 'দেন', 'দিন', 'রোগী', 'রোগীর', 'চাই', 'লাগবে', 'একটা', 'টাকা', 'বুক', 'মা', 'মার', 'মায়ের', 'আম্মা', 'আম্মার', 'বাবা', 'ভাই', 'আজ', 'আজকে', 'কাল', 'কালকে',
  'amar', 'amake', 'ami', 'nam', 'name', 'somoy', 'time', 'jonno', 'kache', 'kase', 'sathe', 'koro', 'koren', 'kore', 'korun', 'dekhan', 'dekhao', 'dao', 'den', 'din', 'chai', 'lagbe', 'ekta', 'taka', 'book', 'ma', 'mar', 'mayer', 'amma', 'baba', 'bhai', 'vai', 'aj', 'ajke', 'kal', 'kalke', 'with', 'for', 'my', 'me', 'on', 'at', 'an', 'a', 'the', 'i', 'to', 'want', 'need', 'please', 'mother', 'father', 'son'].map(fold));
const startsWithAVowel = (word) => /^[aeiouঅআইঈউঊএঐওঔ]/.test(word);
/**
 * The doctors named inside a sentence, among days, times and orders: "শিশু ডাক্তার নাবিল হাসানরে বৃহস্পতিবার সন্ধ্যা সাতটায় বুক করো".
 * Those with the most words of their name said; [] when none was named.
 */
export function doctorsIn(text, doctors) {
  const spoken = fold(timesIn(text)?.rest ?? text).split(' ').filter((word) => word && !TITLES.has(word) && !NO_NAME.has(word) && !KINDS.some(([, has]) => has(word)));
  const forms = spoken.flatMap((word) => [word, ...NAME_ENDINGS.filter((end) => word.endsWith(end) && word.length - end.length >= 2).map((end) => word.slice(0, -end.length))]).filter((word) => !NO_NAME.has(word));
  const heard = forms.map((word) => ({ word, sound: consonants(word) }));
  const isNamed = (name) => {
    const sound = consonants(name);
    // One consonant alone ("Eva", "Mou") says little: then the word must also be short and begin the same way.
    return heard.some((said) => said.word === name || (sound.length >= 2 ? said.sound === sound : sound && said.sound === sound && said.word.length <= 4 && startsWithAVowel(said.word) === startsWithAVowel(name)));
  };
  let most = 0;
  let found = [];
  for (const doctor of doctors) {
    const said = fold(doctor.name).split(' ').filter((word) => word && !TITLES.has(word) && isNamed(word)).length;
    if (said && said >= most) { found = said > most ? [doctor] : [...found, doctor]; most = said; }
  }
  return found;
}
