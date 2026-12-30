/* Names by their sound, for scripts/build-hospitals.mjs: is a name in Bangla the same name as one in Latin letters,
   and are two spellings one name? No data here. */
import { SPELT_NOW, wordSound } from '../src/features/nearby/nameSounds.js';

export { SPELT_NOW };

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
    const sound = wordSound(word);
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
