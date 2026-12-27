/* How words are compared when a person speaks or types a command. Plain helpers, no React.
   The recogniser and people's own spelling differ in small ways that mean nothing: a chandrabindu left out
   (খিঁচুনি → খিচুনি), ড় heard as র (পড়ছে → পরছে), a long vowel for a short one (জরুরী → জরুরি). `fold` writes both
   sides the same way. It is for commands only: two conditions differ by a chandrabindu alone (মুখে ঘা, মুখে ঘাঁ), so
   the condition search keeps its own, stricter comparison. */
import { norm } from '../conditions/conditionSearch.js';

/** Bangla digits as the usual ones: ৫ → 5. */
export const digits = (text) => String(text ?? '').replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x9e6);

const POINT = '\ue000'; // stands in for the point inside a number while the punctuation is taken out
/** What was said, written one way: small letters, usual digits, single spaces, no punctuation. */
export const fold = (text) => digits(norm(text))
  .replace(/\u200c|\u200d|\u0981/g, '') // joiners a keyboard adds, and the chandrabindu
  .replace(/[ডঢ]\u09bc/g, 'র')
  .replace(/\u09c0/g, '\u09bf').replace(/\u09c2/g, '\u09c1').replaceAll('ঈ', 'ই').replaceAll('ঊ', 'উ')
  .replace(/(\d)\.(\d)/g, `$1${POINT}$2`) // 102.5 stays one number
  .replace(/[^\p{L}\p{M}\d\ue000]+/gu, ' ').replaceAll(POINT, '.')
  .replace(/\s+/g, ' ')
  .trim();

const LATIN = /[a-z]/;

/**
 * A list of words to listen for → a function that says where the first of them is in what was said (folded), or -1.
 * A Bangla word is found from the start of a word, because Bangla adds endings (সাপ → সাপে, সাপের); an English one
 * only as a whole word, so "heartburn" is not a burn. In the list: `word$` must be a whole word (হোম is not হোমিওপ্যাথি),
 * `word*` may have an ending in English letters too ("kam*" for "kamor", "kamrese"), `^words` must be all that was
 * said, and `a…b` needs both, in that order ("গলায়…আটকে" for "গলায় খাবার আটকে গেছে").
 */
export function terms(list) {
  const compiled = list.map((raw) => {
    const all = raw.startsWith('^');
    const parts = (all ? raw.slice(1) : raw).split('…').map((part) => {
      const mark = part.endsWith('$') || part.endsWith('*') ? part.at(-1) : '';
      const text = fold(mark ? part.slice(0, -1) : part);
      return { text, whole: mark === '$' || (mark !== '*' && LATIN.test(text)) };
    });
    return { all, parts };
  });
  return (said) => {
    let first = -1;
    const padded = ` ${said} `;
    for (const { all, parts } of compiled) {
      let at = -1;
      if (all) at = said === parts[0].text ? 0 : -1;
      else {
        let from = 0;
        for (const { text, whole } of parts) {
          const found = padded.indexOf(whole ? ` ${text} ` : ` ${text}`, from);
          if (found < 0) { at = -1; break; }
          if (at < 0) at = found;
          from = found + text.length + 1;
        }
      }
      if (at >= 0 && (first < 0 || at < first)) first = at;
    }
    return first;
  };
}

/** The same, as yes or no. */
export const hears = (list) => { const at = terms(list); return (said) => at(said) >= 0; };

/* ---------- yes and no ---------- */
const NO = hears(['না$', 'নাহ$', 'নয়$', 'থাক$', 'বাতিল', 'দরকার নেই', 'লাগবে না', 'no', 'nope', 'nah', 'not', 'don t', 'dont', 'cancel', 'never', 'na', 'thak', 'batil']);
const YES = hears(['হ্যাঁ$', 'হা$', 'জি$', 'জ্বি$', 'হুম$', 'অবশ্যই', 'ঠিক আছে', 'আচ্ছা$', 'করো$', 'করুন$', 'করে দাও', 'হবে$', 'চাই$',
  'yes', 'yeah', 'yep', 'yup', 'ok', 'okay', 'sure', 'ha', 'hae', 'hyan', 'ji', 'jee', 'thik ache', 'accha', 'koro']);

/**
 * 'yes', 'no', or '' when neither was said. A "no" anywhere wins: "জি না", "লগ আউট করো না" and "না, ঠিক আছে" are
 * all a no, although each has a word that alone means yes.
 */
export function yesNo(text) {
  const said = fold(text);
  if (!said) return '';
  if (NO(said)) return 'no';
  return YES(said) ? 'yes' : '';
}

/* ---------- numbers said as words ---------- */
const BANGLA_NUMBERS = [
  '', 'এক', 'দুই|দু', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
  'এগারো|এগার', 'বারো|বার', 'তেরো|তের', 'চৌদ্দ|চোদ্দ', 'পনেরো|পনের', 'ষোলো|ষোল', 'সতেরো|সতের', 'আঠারো|আঠার', 'উনিশ', 'বিশ|কুড়ি',
  'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'ত্রিশ|তিরিশ',
  'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ', 'চল্লিশ',
  'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ', 'পঞ্চাশ',
  'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট', 'ষাট',
  'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর', 'সত্তর',
  'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি', 'আশি',
  'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই', 'নব্বই',
  'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই', 'একশ|একশো',
];
const ENGLISH_NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const ENGLISH_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };

/** Every number word, folded, with its value. Exported so a test can check that no two numbers share a word. */
export const NUMBER_WORDS = new Map();
BANGLA_NUMBERS.forEach((words, value) => words.split('|').filter(Boolean).forEach((word) => NUMBER_WORDS.set(fold(word), value)));
ENGLISH_NUMBERS.forEach((word, value) => { if (word) NUMBER_WORDS.set(word, value); });
Object.entries(ENGLISH_TENS).forEach(([word, value]) => NUMBER_WORDS.set(word, value));

/* These are also everyday words ("জ্বর নয়", "দুই বার", "this one"), so they count as a number only before a unit or
   when they are all that was said. */
const ALSO_WORDS = new Set(['নয়', 'বার', 'দু', 'one'].map(fold));
const UNIT = /^(বছর|বছরের|বৎসর|মাস|মাসের|year|years|yr|yrs|month|months|bochor|bochhor|bosor|mash)$/;
/* Half and quarter years, as Bangla says them: দেড় (1½), আড়াই (2½), সাড়ে তিন (3½), পৌনে দুই (1¾), সোয়া দুই (2¼). */
const WHOLE_HALVES = new Map([['দেড়', 1.5], ['আড়াই', 2.5]].map(([word, value]) => [fold(word), value]));
const PART_BEFORE = new Map([['সাড়ে', 0.5], ['পৌনে', -0.25], ['সোয়া', 0.25]].map(([word, value]) => [fold(word), value]));

/**
 * What was said (folded) with its number words as digits: "দুই বছর" → "2 বছর", "একবছর" → "1 বছর",
 * "one and a half years" → "1.5 years". The recogniser writes small numbers as words and large ones as digits.
 * A number is only ever a whole word: সাতাশ (27) is never read as সাত (7).
 */
export function numbersToDigits(folded) {
  const text = folded
    .replace(/([\p{L}\p{M}\d]+?)(বছর|বছরের|মাস|মাসের)(?= |$)/gu, '$1 $2') // "একবছর"
    .replace(/\ba (year|month)\b/g, '1 $1')
    .replace(/\b1 (year|month) and a half\b/g, '1.5 $1')
    .replace(/\bhalf 1 year\b/g, '6 months')
    .replace(/\b(\w+) and a half\b/g, (whole, word) => (NUMBER_WORDS.has(word) || /^\d+$/.test(word) ? `${word} half` : whole));
  const tokens = text.split(' ');
  const out = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const next = tokens[i + 1];
    const isWord = NUMBER_WORDS.has(token) && (!ALSO_WORDS.has(token) || tokens.length === 1 || UNIT.test(next || '') || next === 'half');
    if (WHOLE_HALVES.has(token)) out.push(WHOLE_HALVES.get(token));
    else if (PART_BEFORE.has(token) && next && (NUMBER_WORDS.has(next) || /^\d+$/.test(next))) {
      out.push((NUMBER_WORDS.get(next) ?? Number(next)) + PART_BEFORE.get(token));
      i += 1;
    } else if (isWord || /^\d+$/.test(token)) {
      let value = NUMBER_WORDS.get(token) ?? Number(token);
      let changed = isWord;
      if (ENGLISH_TENS[token] && NUMBER_WORDS.get(next) < 10) { value += NUMBER_WORDS.get(next); i += 1; changed = true; } // "twenty five"
      if (tokens[i + 1] === 'half') { value += 0.5; i += 1; changed = true; }
      out.push(changed ? value : token); // digits stay as they were written: the "05" of "8:05" is five minutes, not "5"
    } else out.push(token);
  }
  return out.join(' ');
}

/* ---------- the sound of a word, whatever letters it is written in ---------- */
const SOUND = {
  ক: 'k', খ: 'k', গ: 'g', ঘ: 'g', চ: 'c', ছ: 'c', জ: 'j', ঝ: 'j', য: 'j', ট: 't', ঠ: 't', ত: 't', থ: 't', ৎ: 't', ড: 'd', ঢ: 'd', দ: 'd', ধ: 'd',
  ন: 'n', ণ: 'n', ঙ: 'n', ঞ: 'n', 'ং': 'n', প: 'p', ফ: 'f', ব: 'b', ভ: 'b', ম: 'm', র: 'r', ল: 'l', শ: 's', ষ: 's', স: 's', হ: 'h',
};
/**
 * One word as its consonants, the same for Bangla and for English letters: "রহমান" and "Rahman" → "rhmn",
 * "ফ্যামিলি" and "family" → "fml". Vowels are written too many ways to compare. This is how a name kept in English
 * letters is found when it is said in Bangla, and how a button of an English screen is found when its English
 * name is read aloud and the recogniser writes it in Bangla letters ("সেভ", "ডকুমেন্টস").
 */
export function consonants(word) {
  const text = fold(word).replace(/য\u09bc|\u09cdয/g, ''); // য় is a glide between vowels and য-ফলা colours a vowel ("ফ্যামিলি"): neither is a consonant
  const latin = text
    .replace(/^(?=hour|honest|heir)h/, '') // the few English words that begin with a silent h
    .replace(/tion/g, 'sn').replace(/dge?$/, 'j').replace(/ge$/, 'j').replace(/ng/g, 'n')
    .replace(/chh|ch/g, 'C').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/C/g, 'c') // "ch" is চ; a "c" alone sounds like k, or like s before e, i and y
    .replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/jh/g, 'j').replace(/th/g, 't').replace(/dh/g, 'd').replace(/ph/g, 'f').replace(/bh/g, 'b').replace(/sh/g, 's')
    .replace(/v/g, 'b').replace(/z/g, 'j').replace(/q/g, 'k').replace(/x/g, 'ks');
  return [...latin].map((letter) => SOUND[letter] ?? (/[bcdfghjklmnprst]/.test(letter) ? letter : '')).join('').replace(/(.)\1+/g, '$1');
}
