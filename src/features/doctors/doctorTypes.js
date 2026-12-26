/* The kinds of doctor Veda points people to. Shared by the app, the admin panel and the API (plain data, no React).
   `words` recognise a doctor's typed specialization when the admin has not chosen a kind for them. The kinds are
   listed from the particular to the general and the first one that fits is taken, so "General Surgery" is a surgeon
   and "Respiratory Medicine" a chest specialist, not a medicine specialist.
   The Bangla names are the usual ones on signboards; the clinic's doctor should read them once. */
export const DOCTOR_TYPES = [
  { id: 'child', en: 'Child specialist', bn: 'শিশু বিশেষজ্ঞ', words: /pa?ediatr|child|neonat|শিশু/i },
  { id: 'skin', en: 'Skin specialist', bn: 'চর্মরোগ বিশেষজ্ঞ', words: /dermat|skin|চর্ম/i },
  { id: 'ent', en: 'ENT specialist (ear, nose, throat)', bn: 'নাক-কান-গলা (ইএনটি) বিশেষজ্ঞ', words: /\bent\b|otolaryng|otorhino|ear,? nose|নাক/i },
  { id: 'chest', en: 'Chest specialist', bn: 'বক্ষব্যাধি বিশেষজ্ঞ', words: /chest|respirat|pulmon|বক্ষ/i },
  { id: 'gastro', en: 'Stomach and liver specialist', bn: 'পরিপাকতন্ত্র ও লিভার বিশেষজ্ঞ', words: /gastro|hepat|liver|পরিপাক|লিভার/i },
  { id: 'urine', en: 'Kidney and urine specialist', bn: 'কিডনি ও মূত্ররোগ বিশেষজ্ঞ', words: /urolog|nephro|kidney|কিডনি|মূত্র/i },
  { id: 'nerve', en: 'Neurologist (nerve specialist)', bn: 'স্নায়ুরোগ বিশেষজ্ঞ', words: /neuro|স্নায়ু/i },
  { id: 'mind', en: 'Psychiatrist (mental health)', bn: 'মানসিক রোগ বিশেষজ্ঞ', words: /psychiat|psycholog|\bmental|মানসিক|মনোরোগ/i },
  { id: 'bone', en: 'Orthopaedic (bone and joint) specialist', bn: 'হাড় ও জোড়া (অর্থোপেডিক) বিশেষজ্ঞ', words: /orthop|bone|joint|rheumat|physical medicine|হাড়|অর্থোপ/i },
  { id: 'heart', en: 'Heart specialist', bn: 'হৃদরোগ বিশেষজ্ঞ', words: /cardi|heart|হৃদ/i },
  { id: 'diabetes', en: 'Diabetes and hormone specialist', bn: 'ডায়াবেটিস ও হরমোন বিশেষজ্ঞ', words: /diabet|endocrin|hormon|ডায়াবেটিস|হরমোন/i },
  { id: 'women', en: 'Gynaecologist', bn: 'স্ত্রীরোগ বিশেষজ্ঞ (গাইনি)', words: /gyn|obstet|স্ত্রী|গাইনি/i },
  { id: 'eye', en: 'Eye specialist', bn: 'চক্ষু বিশেষজ্ঞ', words: /ophthal|\beye\b|চক্ষু|চোখ/i },
  { id: 'dental', en: 'Dentist', bn: 'দন্ত চিকিৎসক', words: /\bdent|দন্ত|দাঁত/i },
  { id: 'surgery', en: 'Surgeon', bn: 'সার্জারি বিশেষজ্ঞ', words: /surg|সার্জ/i },
  { id: 'medicine', en: 'Medicine specialist', bn: 'মেডিসিন বিশেষজ্ঞ', words: /medicine|physician|general practi|family|\bgp\b|মেডিসিন/i },
];
export const DOCTOR_TYPE_IDS = DOCTOR_TYPES.map((kind) => kind.id);
const BY_ID = new Map(DOCTOR_TYPES.map((kind) => [kind.id, kind]));

export const isDoctorType = (id) => BY_ID.has(id);
/** The name of a kind in the person's language; '' for a kind that does not exist. */
export const doctorTypeName = (id, language) => (BY_ID.has(id) ? BY_ID.get(id)[language === 'bn' ? 'bn' : 'en'] : '');

/** The kind of a doctor in the list: the one the admin chose, otherwise what their typed specialization says, otherwise null. */
export const kindOfDoctor = (doctor) => (BY_ID.has(doctor?.doctor_type)
  ? doctor.doctor_type
  : DOCTOR_TYPES.find((kind) => kind.words.test(doctor?.specialization || ''))?.id || null);

/** The name without what its brackets explain, for a button: "ENT specialist". */
export const doctorTypeShort = (id, language) => doctorTypeName(id, language).replace(/\s*\([^)]*\)/g, '').trim();

const BANGLA_LETTERS = /[\u0980-\u09FF]/;
/** The line under a doctor's name, in the reader's language. Their specialization is typed once, in English or in
    Bangla; `said` is that text as the app can put it ("General medicine" has its own Bangla). While it is still in the
    other language, the name of the doctor's kind stands in for it, which Veda has in both. */
export function specialityOf(doctor, language, said = doctor?.specialization) {
  const kind = doctorTypeName(kindOfDoctor(doctor), language);
  const typed = String(said || '').trim();
  if (!typed) return kind;
  return BANGLA_LETTERS.test(typed) === (language === 'bn') ? typed : kind || typed;
}

/** "ent,medicine" from an address → the kinds it names, each once. */
export const kindsFrom = (text) => [...new Set(String(text || '').split(',').map((part) => part.trim()).filter((id) => BY_ID.has(id)))];
