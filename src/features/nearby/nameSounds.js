/* A word by its consonants, the same for both scripts, so that a name typed in Bangla finds the place whose name is known in
   Latin letters only, and the other way round (searchNames.js). The builder of the country's places uses the same rule to tell
   that two spellings are one name (scripts/name-sounds.mjs). No data and no React here. */

/* Towns that are written two ways: a hospital named after one is the same hospital under either spelling. */
export const SPELT_NOW = { jessore: 'jashore', comilla: 'cumilla', chittagong: 'chattogram', chottogram: 'chattogram', barisal: 'barishal', bogra: 'bogura', netrakona: 'netrokona', maulvibazar: 'moulvibazar', jhalokati: 'jhalokathi' };

/* A name by its consonants, the same for both scripts: "নিউ ঢাকা মডার্ন ক্লিনিক" and "New Dhaka Modern Clinic" are both
   "n dk mdrn". Overture has a fifth of its names in Bangla only, and the registry spells one English word five ways
   in Bangla ("ডায়াগনস্টিক", "ডায়াগনষ্টিক", "ডায়গনিস্টিক"…); this is what lets such names be told to be one. */
const BANGLA_SOUNDS = { ক: 'k', খ: 'k', গ: 'g', ঘ: 'g', ঙ: 'ng', চ: 'c', ছ: 'c', জ: 'j', ঝ: 'j', ঞ: 'n', ট: 't', ঠ: 't', ড: 'd', ঢ: 'd', ণ: 'n', ত: 't', থ: 't', দ: 'd', ধ: 'd', ন: 'n',
  প: 'p', ফ: 'f', ব: 'b', ভ: 'b', ম: 'm', য: 'j', র: 'r', ল: 'l', শ: 's', ষ: 's', স: 's', হ: 'h', ৎ: 't', 'ং': 'ng', '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
const banglaSound = (word) => {
  let out = '';
  const letters = [...word.normalize('NFD')];
  letters.forEach((letter, i) => {
    if (letter === '\u09bc') return; // the dot under a letter
    const dotted = letters[i + 1] === '\u09bc';
    if (dotted && letter === 'য') return; // য় glides between vowels
    // Joined under another letter, য only colours the vowel ("ব্যারিস্টার", barrister) and ব is silent ("দ্বীন", din).
    const joined = letters[i - 1] === '\u09cd';
    if (joined && (letter === 'য' || (letter === 'ব' && !['ম', 'ব'].includes(letters[i - 2])))) return;
    out += dotted && (letter === 'ড' || letter === 'ঢ') ? 'r' : (BANGLA_SOUNDS[letter] || '');
  });
  return out;
};
/* In a Bangla name a "g" is always hard ("Bagerhat", "Begum"); only these English words have a soft one. */
const SOFT_G = { college: 'kolej', general: 'jeneral', surgical: 'sarjikal', surgery: 'sarjari', emergency: 'emarjensi', imaging: 'imejing', allergy: 'alarji', village: 'vilej', aged: 'ejed', gynae: 'gaine' };
const latinSound = (said) => (SOFT_G[said] || said).replace(/ch/g, 'C').replace(/ph/g, 'f').replace(/([kgstdbj])h/g, '$1').replace(/ck|q/g, 'k').replace(/x/g, 'ks').replace(/c(?=[eiy])/g, 's')
  .replace(/c/g, 'k').replace(/C/g, 'c').replace(/z/g, 'j').replace(/v/g, 'b').replace(/[aeiouyw]/g, '');
/** One word as it sounds, without its vowels and with doubled letters once: "Comilla", "Cumilla" and "কুমিল্লা" are all "kml". '' for a word of vowels only. */
export const wordSound = (word) => (/[\u0980-\u09ff]/.test(word) ? banglaSound(word) : latinSound(word)).replace(/(.)\1+/g, '$1');
