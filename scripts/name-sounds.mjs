/* Names by their sound, for scripts/build-hospitals.mjs: is a name in Bangla the same name as one in Latin letters,
   and are two spellings one name? No data here. */

/* Towns that are written two ways: a hospital named after one is the same hospital under either spelling. */
export const SPELT_NOW = { jessore: 'jashore', comilla: 'cumilla', chittagong: 'chattogram', chottogram: 'chattogram', barisal: 'barishal', bogra: 'bogura', netrakona: 'netrokona', maulvibazar: 'moulvibazar', jhalokati: 'jhalokathi' };

/** How many letters must be changed, added or taken away to turn one word into the other. */
function lettersApart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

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
/* The words every such place has, as they sound. */
const SOUNDS_EVERY_PLACE_HAS = new Set(['hsptl', 'hsptls', 'klnk', 'klnks', 'dgnstk', 'dgnstks', 'dgnsts', 'sntr', 'nd', 'lmtd', 'ltd', 'pbt', 'prbt', 'gnrl', 'jnrl', 'kmplks', 'knsltsn', 'knsltn', 'knsltnsj',
  'lb', 'lbrtr', 'ptlj', 'ptlg', 'srbs', 'srbss', 'hm', 'nrsng', 'spsljd', 'spslsd', 'spslst', 'bd', 'bds', 'sj', 'bst', 'hlt', 'st', 'pjl', 'th', 'of']);
/* Short forms written with a visarga, and one word that is all vowels in English and so would leave no sound. */
const WHOLE_WORDS = { 'লিঃ': 'ltd', 'প্রাঃ': 'pbt', 'ডাঃ': 'dr', 'মোঃ': 'md', 'আই': 'eye' };
export const soundOf = (name) => {
  const words = String(name || '').replace(/\([^)]*\)/g, ' ').normalize('NFC').toLowerCase().replace(/[’']s\b/g, 's').replace(/&/g, ' and ').split(/[^\p{L}\p{M}\p{N}ঃ]+/u).filter(Boolean);
  const sounds = words.map((said) => {
    if (WHOLE_WORDS[said]) return WHOLE_WORDS[said];
    const word = SPELT_NOW[said] || said; // "Chittagong" is Chattogram
    const sound = (/[\u0980-\u09ff]/.test(word) ? banglaSound(word) : latinSound(word)).replace(/(.)\1+/g, '$1');
    return sound || (/^[a-z]{2,}$/.test(word) ? word : ''); // "eye" has no consonant: it stands as it is
  }).filter((w) => w && !SOUNDS_EVERY_PLACE_HAS.has(w));
  return [...new Set(sounds)].join(' ');
};
/** Is one name the other with a word or two more ("Chittagong Medical College Hospital CMCH")? At least two words must be shared. */
export const soundsWithin = (a, b) => {
  const [few, many] = [a.sound.split(' '), b.sound.split(' ')].sort((x, y) => x.length - y.length);
  return few.filter((word) => word.length >= 3).length >= 2 && many.length - few.length <= 2 && few.every((word) => many.includes(word));
};
/** Do two names sound the same? Short ones must match to the letter; a long one may be a letter or two off. */
export const soundsAlike = (a, b, least = 4) => [a.sound, a.sound_bn].some((x) => x && x.length >= least && [b.sound, b.sound_bn].some((y) => y && y.length >= least
  && (x === y || (Math.min(x.length, y.length) >= 6 && lettersApart(x, y) <= (Math.min(x.length, y.length) >= 9 ? 2 : 1)))));
