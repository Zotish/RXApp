/* Looking a place up by what somebody types or says. Every word is looked for by itself, in the name and in the area, in either
   alphabet and in any order: "স্কয়ার হাসপাতাল" finds "Square Hospitals Ltd.", "barisal medical" the medical college in Barishal, and
   "Comilla" what the lists call Cumilla. No React here. */
import { wordSound } from './nameSounds.js';
import { plainName } from './placeRules.js';

/* Letters that are written one way or the other: "নিউরোলজী" and "নিউরোলজি", "ডায়াগনষ্টিক" and "ডায়াগনস্টিক". */
const EITHER_WAY = new Map([['\u09c0', '\u09bf'], ['\u09c2', '\u09c1'], ['ঈ', 'ই'], ['ঊ', 'উ'], ['ণ', 'ন'], ['ষ', 'স'], ['শ', 'স'], ['\u0981', ''], ['\u09ce', 'ত'], ['\u0983', '']]);
const isBangla = (word) => /[\u0980-\u09ff]/.test(word);
const evened = (word) => (isBangla(word) ? Array.from(word.replace(/ড\u09bc|ঢ\u09bc/g, 'র'), (letter) => EITHER_WAY.get(letter) ?? letter).join('') : word);

/* One thing under several names: a town with an old and a new name, and what every such place is called, in both alphabets and as it is
   often misspelt. The first is what the others are read as. */
const ONE_THING = [
  'chattogram চট্টগ্রাম chittagong chottogram ctg চট্রগ্রাম চিটাগাং চিটাগং চিটাগাঙ', 'cumilla কুমিল্লা comilla', 'jashore যশোর jessore যশোহর', 'bogura বগুড়া bogra', 'barishal বরিশাল barisal',
  'netrokona নেত্রকোনা netrakona নেত্রকোণা', 'moulvibazar মৌলভীবাজার maulvibazar', 'jhalokathi ঝালকাঠি jhalokati jhalokathi jhalakathi', 'mymensingh ময়মনসিংহ',
  'hospital হাসপাতাল হসপিটাল হসপিটালস হস্পিটাল হাসপাতালের hospitals hospitel hospitol haspatal haspital hospital', 'medical মেডিকেল মেডিক্যাল মেডিকাল মেডিকল medicel medikel medikal',
  'college কলেজ কলেজের colege collage', 'clinic ক্লিনিক ক্লিনিকের clinics clinik klinik', 'diagnostic ডায়াগনস্টিক ডায়াগনোস্টিক ডায়াগনিস্টিক ডায়াগনস্টিকস diagnostics diagonostic diagonistic diagnostick',
  'centre সেন্টার কেন্দ্র center', 'community কমিউনিটি comunity', 'complex কমপ্লেক্স', 'health স্বাস্থ্য সাস্থ্য হেলথ shastho sasthya', 'general জেনারেল', 'sadar সদর shadar', 'eye চক্ষু চোখ চোখের আই chokkhu chokku chakkhu chokhu chokher chokh',
  'child শিশু শিশুদের বাচ্চাদের বাচ্চার shishu shisu children childrens bacchader', 'mental মানসিক সাইকিয়াট্রিক psychiatric manosik manoshik manosh', 'heart হার্ট হার্টের হৃদরোগ cardiac', 'kidney কিডনি কিডনির kidnir', 'cancer ক্যান্সার ক্যানসার ক্যান্সারের',
  'maternity মাতৃসদন ম্যাটারনিটি matrisadan matrisodon', 'diabetic ডায়াবেটিক ডায়াবেটিস ডায়াবেটিসের diabetes diabetics', 'orthopaedic অর্থোপেডিক পঙ্গু orthopedic ponggu pongu', 'tb টিবি যক্ষ্মা যক্ষা tuberculosis', 'dental ডেন্টাল দাঁতের দন্ত dentist tooth', 'burn বার্ন',
].map((names) => names.normalize('NFC').split(' ').map(evened));
const READ_AS = new Map(ONE_THING.flatMap(([as, ...names]) => names.map((name) => [name, as])));
const SMALL_WORDS = new Set(['and', 'the', 'of', 'in', 'at', 'er', 'ltd', 'limited', 'pvt', 'ও', 'এর', 'এন্ড', 'এ্যান্ড', 'অ্যান্ড', 'লি', 'লিমিটেড', 'প্রা'].map((word) => evened(word.normalize('NFC'))));

const splitWords = (text) => String(text || '').normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
const compared = new Map(); // a word as it stands in a name → as it is compared; '' for one that says nothing
const asCompared = (word) => {
  let as = compared.get(word);
  if (as === undefined) { const even = evened(word); as = SMALL_WORDS.has(even) ? '' : READ_AS.get(even) || even; compared.set(word, as); }
  return as;
};
/** The words of a name as they are compared. */
const wordsOf = (text) => splitWords(text).map(asCompared).filter(Boolean);
const HYPHENED = /[\p{L}\p{M}]+[-\u2010-\u2013][\p{L}\p{M}]+/gu; // "Ad-din" is also looked for as "addin"

/* ---------- the places ---------- */
const kept = new WeakMap(); // worked out once for each place: a search typed letter by letter goes through tens of thousands of places every time
const areas = new Map(); // one area stands behind hundreds of places
const together = (words) => ` ${[...new Set(words)].join(' ')} `;
function areaOf(place) {
  const key = `${place.area || ''}|${place.area_bn || ''}|${place.also || ''}`;
  let area = areas.get(key);
  if (!area) {
    const inBangla = wordsOf(place.area_bn);
    // A part of the area whose Bangla name nobody has written down stands there in Latin letters.
    area = { text: together([...wordsOf(`${place.area || ''} ${place.also || ''}`), ...inBangla]), latinOnly: inBangla.filter((word) => !isBangla(word) && !READ_AS.has(word)) };
    areas.set(key, area);
  }
  return area;
}
function textsOf(place) {
  let texts = kept.get(place);
  if (!texts) {
    const names = `${place.name || ''} ${place.name_bn || ''}`;
    const joined = /[-\u2010-\u2013]/.test(names) ? (names.match(HYPHENED) || []).flatMap((word) => wordsOf(word.replace(/[-\u2010-\u2013]/g, ''))) : [];
    const name = ` ${[...wordsOf(names), ...joined].join(' ')} `;
    const [bangla, latin] = [isBangla(names), /[a-z]/i.test(names)];
    texts = { name, area: areaOf(place), alphabet: bangla && latin ? 'both' : bangla ? 'bangla' : 'latin' };
    kept.set(place, texts);
  }
  return texts;
}

/* ---------- one word against another ---------- */
const sounds = new Map(); // each word is sounded out once
const soundOf = (word) => { let sound = sounds.get(word); if (sound === undefined) { sound = wordSound(word); sounds.set(word, sound); } return sound; };
const VOWELS = { 'া': 'a', আ: 'a', 'ি': 'i', ই: 'i', 'ু': 'u', উ: 'u', 'ে': 'e', এ: 'e', 'ো': 'o', ও: 'o', অ: 'o', 'ৈ': 'i', 'ৌ': 'u' };
const vowelsOf = (word) => (isBangla(word) ? [...word].map((letter) => VOWELS[letter] || '').join('') : word.replace(/oo/g, 'u').replace(/ee/g, 'i').replace(/y/g, 'i').replace(/[^aeiou]/g, ''));
const inOrder = (few, many) => { let at = 0; for (const letter of many) if (letter === few[at]) at += 1; return at >= few.length; };
const beginsWithVowel = (word) => /^[aeiouআইউএওঅঐঔ]/.test(word);
/** Whether a word in Bangla and one in Latin letters are one name. Bangla leaves some vowels unwritten, but not the order of those it writes. */
function sameInBoth(a, b) {
  const sound = soundOf(a);
  if (sound.length < 2 || sound !== soundOf(b) || beginsWithVowel(a) !== beginsWithVowel(b)) return false;
  return isBangla(a) ? inOrder(vowelsOf(a), vowelsOf(b)) : inOrder(vowelsOf(b), vowelsOf(a));
}
/** One letter changed, added, left out, or two that changed places: "medicel", "maulvibazar", "modren". */
function oneLetterOff(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let from = 0;
  while (from < a.length && a[from] === b[from]) from += 1;
  let [endA, endB] = [a.length, b.length];
  while (endA > from && endB > from && a[endA - 1] === b[endB - 1]) { endA -= 1; endB -= 1; }
  const [left, right] = [endA - from, endB - from];
  return Math.max(left, right) <= 1 || (left === 2 && right === 2 && a[from] === b[from + 1] && a[from + 1] === b[from]);
}

/** One typed word, made ready to be looked for. */
function asTyped(word) {
  const forms = [READ_AS.get(word) || word];
  // While it is still being typed: "হাসপা" is on its way to হাসপাতাল, "comil" to Comilla.
  if (word.length >= 3) for (const [as, ...names] of ONE_THING) if (!forms.includes(as) && names.some((name) => name.startsWith(word))) forms.push(as);
  const bangla = isBangla(word);
  const known = new Map(); // the same few thousand words come back in every place
  const verdict = (other, test) => { let is = known.get(other); if (is === undefined) { is = test(word, other); known.set(other, is); } return is; };
  return { word, begins: forms.map((form) => ` ${form}`), bangla, verdict };
}
const begins = (typed, text) => typed.begins.some((form) => text.includes(form));
/** 2: by its letters, 1: by its sound where the place has no name in the alphabet that was typed, 0: not at all. */
function foundIn(typed, { name, area, alphabet }) {
  if (begins(typed, name)) return 2;
  if (begins(typed, area.text)) return 2;
  if (alphabet === (typed.bangla ? 'latin' : 'bangla') && name.split(' ').some((word) => word && typed.verdict(word, sameInBoth))) return 1;
  return typed.bangla && area.latinOnly.some((word) => typed.verdict(word, sameInBoth)) ? 1 : 0;
}
/** For words that nothing has as they stand: one letter off, or written together or apart ("lab aid", "coxs bazar"). */
const nearlyIn = (typed, { name, area }) => begins(typed, name) || begins(typed, area.text)
  || (typed.word.length >= 4 && (`${name}${area.text}`.replace(/ /g, '').includes(typed.word) || `${name}${area.text}`.split(' ').some((word) => word.length >= 4 && typed.verdict(word, oneLetterOff))))
  || (typed.word.length === 3 && name.replace(/ /g, '').includes(typed.word));

/**
 * The places that have every one of these words in their name or area, as [{ place, rank }]. The lower `rank` is shown first:
 * 0 the name has the words one after the other, as typed; 1 a medical college in the town of "barisal medical"; 2 the words are there;
 * 3 only by sound, or nearly.
 */
export function findPlaces(list, words) {
  const said = wordsOf(words);
  if (!said.length || plainName(words).length < 3) return [];
  const typed = said.map(asTyped);
  const phrase = ` ${said.join(' ')}`;
  // "Dhaka medical" is the medical college there, and not "Dhaka Medical Services" next door.
  const college = said.length > 1 && said[said.length - 1] === 'medical';
  const rankOf = (name) => {
    if (said.length < 2) return 0;
    if (!college) return name.includes(phrase) ? 0 : 2;
    return name.includes(`${phrase} college`) ? 0 : name.includes(' medical college ') ? 1 : 2;
  };
  const found = [];
  for (const place of list) {
    const texts = textsOf(place);
    let least = 2;
    for (const one of typed) { least = Math.min(least, foundIn(one, texts)); if (!least) break; }
    if (!least) continue;
    found.push({ place, rank: least < 2 ? 3 : rankOf(texts.name) });
  }
  if (found.length || said[said.length - 1].length < 3) return found;
  return list.filter((place) => { const texts = textsOf(place); return typed.every((one) => nearlyIn(one, texts)); }).map((place) => ({ place, rank: 3 }));
}

/* ---------- a name inside a sentence (voice) ---------- */
/* Endings that are added to a name in a sentence: "মিরপুরের", "হালিশহরে", "ঢাকায়", "mirpurer". */
const ENDINGS = ['এর', 'ের', 'তে', 'য়', 'ে', 'র', 'er', 'te', 'e', 'r'].map((ending) => ending.normalize('NFC'));
const withoutEnding = (word) => [word, ...ENDINGS.filter((ending) => word.endsWith(ending) && word.length - ending.length >= 3).map((ending) => word.slice(0, -ending.length))];
/* What a place is, not which one: these words alone name nothing. */
const ANY_PLACE = new Set([...['hospital', 'medical', 'college', 'clinic', 'diagnostic', 'centre', 'complex', 'community', 'health', 'general', 'sadar'],
  ...['upazila', 'zila', 'union', 'district', 'road', 'private', 'doctor', 'new', 'সরকারি', 'বেসরকারি', 'উপজেলা', 'জেলা', 'ইউনিয়ন', 'বিভাগ', 'এলাকা', 'রোড', 'ডাক্তার', 'নতুন', 'নিউ', 'ভালো', 'বড়', 'ছোট'].map((word) => evened(word.normalize('NFC')))]);

/**
 * The name of a place or an area in what was said, as the words to search by: the longest run of words that some place has, and of two as
 * long the later one ("ঢাকার না, চিটাগাং হালিশহরে"). With `whole` everything that was said has to be the name. Null when there is none.
 */
export function nameSaid(list, words, { whole = false } = {}) {
  const said = splitWords(words).filter((word) => !SMALL_WORDS.has(evened(word))).slice(0, 12);
  if (!said.length) return null;
  const each = said.map((word) => {
    const forms = withoutEnding(word).map((form) => ({ shown: form, as: READ_AS.get(evened(form)) || evened(form) }));
    const places = new Map(); // place → which form of the word it has
    for (const place of list) {
      const { name, area } = textsOf(place);
      const form = forms.find(({ as }) => name.includes(` ${as} `) || area.text.includes(` ${as} `));
      if (form) places.set(place, form);
    }
    return { places, names: !forms.some(({ as }) => ANY_PLACE.has(as)) };
  });
  for (let size = said.length; size > (whole ? said.length - 1 : 0); size -= 1) {
    for (let from = said.length - size; from >= 0; from -= 1) {
      const run = each.slice(from, from + size);
      if (!run.some(({ names }) => names)) continue;
      const [first, ...others] = [...run].sort((a, b) => a.places.size - b.places.size);
      const place = [...first.places.keys()].find((one) => others.every(({ places }) => places.has(one)));
      if (place) return run.map(({ places }) => places.get(place).shown).join(' ');
    }
  }
  return null;
}
