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
/* "ক্যান্সেল করো" and "বাদ দাও" are a no: the word for stopping decides, not the "করো" after it. */
const NO = hears(['নায়$', 'থাউক', 'থাকুক$', 'nay', 'thauk', 'পরে$', 'দাঁড়াও', 'দাঁড়ান', 'থামো', 'থামেন', 'ভুল', 'এখনই না', 'later', 'wait', 'mistake', 'wrong', 'hold on', 'pore koro', 'pore korbo', 'vul', 'bhul', 'না$', 'নাহ$', 'নয়$', 'থাক$', 'বাতিল', 'বাদ দাও', 'বাদ দিন', 'বাদ দে', 'ক্যান্সেল', 'ক্যানসেল', 'দরকার নেই', 'দরকার নাই', 'লাগবে না', 'চাই না', 'এখন না', 'পরে করব', 'পরে করবো',
  'no', 'nope', 'nah', 'not', 'don t', 'dont', 'cancel', 'never', 'leave it', 'skip', 'na', 'thak', 'batil', 'bad dao', 'dorkar nai', 'dorkar nei', 'lagbe na']);
/* A yes by itself, in the ways it is said across the country: "হ", "জে", "আইচ্ছা", "ঠিকাছে". */
const YES_ITSELF = ['হ্যাঁ$', 'হা$', 'হ$', 'হয়ো$', 'অয়$', '^হয়', 'জি$', 'জ্বি$', 'জে$', 'জ্বে$', 'হুম$', 'হু$', 'অবশ্যই', 'ঠিক আছে', 'ঠিক আসে', 'ঠিকাছে', 'ঠিকাসে', 'আচ্ছা$', 'আইচ্ছা$', 'ওকে$', 'ওকেই$',
  'yes', 'yeah', 'yep', 'yup', 'ok', 'okay', 'sure', 'go ahead', 'do it', 'confirm', 'proceed', 'please do', 'ha', 'haa', 'haan', 'hae', 'hyan', 'hya', 'ho', 'hum', 'hmm', 'ji', 'jee', 'jii', 'thik ache', 'thik ase', 'thikache', 'thikase', 'accha', 'acha', 'aicha', 'aiccha', 'oke'];
/* A yes that is an order: "করো", "করেন", "দিয়ে দেন". */
const YES_AS_AN_ORDER = ['করো$', 'করুন$', 'করেন$', 'করে দ', 'কইরা দ', 'করি দ', 'কইরা ফালা', 'করে ফেল', 'দিয়ে দ', 'দিয়া দ', 'হবে$', 'চাই$', 'চাপো$', 'চাপুন$', 'চাপেন$', 'চাপ দ', 'koro', 'koren', 'korun', 'kore dao', 'kore den', 'kore dio', 'koira den', 'koira dao', 'kori deo', 'chapo', 'chapen'];
const YES = hears([...YES_ITSELF, ...YES_AS_AN_ORDER]);
const SAYS_YES = hears(YES_ITSELF);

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

/**
 * The same, for a question before something that cannot be taken back. "আচ্ছা" and "accha" are a yes only when that is all
 * that was said ("আচ্ছা দেখি কী হয়" is thinking aloud), and a long sentence is not an answer unless it begins with a yes.
 */
export function plainAnswer(text) {
  const said = fold(text);
  const answer = yesNo(said);
  if (answer !== 'yes' || said.split(' ').length === 1) return answer;
  const rest = said.replace(ACCHA, ' ').replace(/\s+/g, ' ').trim();
  if (rest !== said && yesNo(rest) !== 'yes') return '';
  // An order alone is an answer only when nothing else was said with it: "ডাক্তার বুক করো", while the app asks "really
  // delete this?", is another wish and no yes.
  if (!SAYS_YES(said)) return said.split(' ').every((word) => IN_AN_ANSWER.has(word)) ? 'yes' : '';
  return said.split(' ').length <= 4 || PLAIN_YES(said.split(' ')[0]) ? 'yes' : '';
}
/* What stands around a yes that is an order: "তাহলে করে দেন ভাই". */
const IN_AN_ANSWER = new Set(['করো', 'করুন', 'করেন', 'করে', 'কইরা', 'করি', 'দাও', 'দেন', 'দিন', 'দিয়েন', 'দিও', 'দিয়ে', 'দিয়া', 'ফেলো', 'ফেলেন', 'ফালান', 'ফালাও', 'হবে', 'চাই', 'চাপো', 'চাপুন', 'চাপেন', 'চাপ', 'তাহলে', 'তাইলে', 'এটা', 'এইটা', 'ওইটা', 'ওটা', 'সেটা', 'এখন', 'এখনই', 'তো',
  'ভাই', 'আপা', 'আপু', 'প্লিজ', 'একটু', 'আমি', 'হ্যাঁ', 'তাই', 'সেটাই', 'এটাই', 'সব', 'koro', 'koren', 'korun', 'kore', 'koira', 'kori', 'dao', 'den', 'dio', 'deo', 'chapo', 'chapen', 'tahole', 'taile', 'eta', 'ota', 'eita', 'oita', 'ekhon', 'to', 'bhai', 'vai', 'apa', 'please', 'plz'].map(fold));
const ACCHA = new RegExp(`(?:^| )(?:${fold('আচ্ছা')}|${fold('আইচ্ছা')}|accha|acha|aicha|aiccha)(?= |$)`, 'g');
const PLAIN_YES = hears(['হ্যাঁ$', 'হা$', 'হ$', 'জি$', 'জ্বি$', 'জে$', 'yes', 'yeah', 'ok', 'okay', 'sure', 'ha', 'ho', 'ji']);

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
/* English numbers as Bangla speakers say them and the recogniser writes them in Bangla letters: "ফাইভ ইয়ার্স", "থার্টি ফাইভ". */
const SPOKEN_ENGLISH_NUMBERS = { ওয়ান: 1, টু: 2, থ্রি: 3, ফোর: 4, ফাইভ: 5, সিক্স: 6, সেভেন: 7, এইট: 8, নাইন: 9, টেন: 10, ইলেভেন: 11, টুয়েলভ: 12, থার্টিন: 13, ফোর্টিন: 14, ফিফটিন: 15,
  সিক্সটিন: 16, সেভেনটিন: 17, এইটিন: 18, নাইনটিন: 19, টুয়েন্টি: 20, থার্টি: 30, ফোর্টি: 40, ফরটি: 40, ফিফটি: 50, সিক্সটি: 60, সেভেন্টি: 70, এইটি: 80, নাইনটি: 90 };

/** Every number word, folded, with its value. Exported so a test can check that no two numbers share a word. */
export const NUMBER_WORDS = new Map();
BANGLA_NUMBERS.forEach((words, value) => words.split('|').filter(Boolean).forEach((word) => NUMBER_WORDS.set(fold(word), value)));
ENGLISH_NUMBERS.forEach((word, value) => { if (word) NUMBER_WORDS.set(word, value); });
Object.entries(ENGLISH_TENS).forEach(([word, value]) => NUMBER_WORDS.set(word, value));
const SPOKEN_TENS = new Set();
Object.entries(SPOKEN_ENGLISH_NUMBERS).forEach(([word, value]) => { NUMBER_WORDS.set(fold(word), value); if (value >= 20) SPOKEN_TENS.add(fold(word)); });

/* These are also everyday words ("জ্বর নয়", "দুই বার", "this one"), so they count as a number only before a unit or
   when they are all that was said. */
const ALSO_WORDS = new Set(['নয়', 'বার', 'দু', 'one', 'টু', 'ফোর', 'টেন'].map(fold)); // "সেভ টু হিস্ট্রি", "ফোর" in a name
const UNIT = new RegExp(`^(${'বছর|বছরের|বৎসর|মাস|মাসের|ইয়ার|ইয়ার্স|ইয়ারস|মান্থ|মান্থস|year|years|yr|yrs|month|months|bochor|bochhor|bosor|mash|টা|টায়|পিএম|এএম|পি|এ|pm|am'.split('|').map(fold).join('|')})$`);
/* Half and quarter years, as Bangla says them: দেড় (1½), আড়াই (2½), সাড়ে তিন (3½), পৌনে দুই (1¾), সোয়া দুই (2¼). */
const WHOLE_HALVES = new Map([['দেড়', 1.5], ['আড়াই', 2.5]].map(([word, value]) => [fold(word), value]));
const PART_BEFORE = new Map([['সাড়ে', 0.5], ['পৌনে', -0.25], ['সোয়া', 0.25]].map(([word, value]) => [fold(word), value]));
/* The same typed in English letters, only before a number that is an hour or an age: "sare 12 ta", and not "share 2 reports". */
const TYPED_PART = new Map([['sare', 0.5], ['share', 0.5], ['saare', 0.5], ['shaare', 0.5], ['sarhe', 0.5], ['sade', 0.5], ['poune', -0.25], ['pone', -0.25], ['ponee', -0.25], ['soya', 0.25], ['sowa', 0.25], ['showa', 0.25], ['shoa', 0.25]]);

/**
 * What was said (folded) with its number words as digits: "দুই বছর" → "2 বছর", "একবছর" → "1 বছর",
 * "one and a half years" → "1.5 years". The recogniser writes small numbers as words and large ones as digits.
 * A number is only ever a whole word: সাতাশ (27) is never read as সাত (7).
 */
const TYPED_NUMBERS = { ek: 1, dui: 2, tin: 3, char: 4, pach: 5, panch: 5, choy: 6, soy: 6, chhoy: 6, sat: 7, shat: 7, at: 8, aat: 8, noy: 9, dosh: 10, dos: 10, egaro: 11, baro: 12 };
const TYPED_NUMBER = Object.keys(TYPED_NUMBERS).join('|');
/* "pach bosor", "sokal atta e", "8 tay": Bangla typed in English letters. "at" and "char" are English words too, so these
   are numbers only right before the word for o'clock or for years, or joined to it ("atta"). */
const typedNumbers = (text) => text
  .replace(new RegExp(`(^| )(${TYPED_NUMBER})(?:t|tt)?(?:a|ay|ar|ai)(?= e | a |$| )`, 'g'), (whole, lead, word) => `${lead}${TYPED_NUMBERS[word]} oclock`)
  .replace(new RegExp(`(^| )(${TYPED_NUMBER}) (?=ta |tay |tar |ta$|tay$|bochor|bochhor|bosor|bochorer|bosorer|mash|masher)`, 'g'), (whole, lead, word) => `${lead}${TYPED_NUMBERS[word]} `)
  .replace(/(\d) ?(?:ta|tay|tar|tai|tayo|tao|tate|tateo)(?= |$)/g, '$1 oclock');

export function numbersToDigits(folded) {
  const text = typedNumbers(folded)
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
    const isWord = NUMBER_WORDS.has(token) && (!ALSO_WORDS.has(token) || tokens.length === 1 || UNIT.test(next || '') || next === 'half' || next === 'oclock');
    if (WHOLE_HALVES.has(token)) out.push(WHOLE_HALVES.get(token));
    else if (TYPED_PART.has(token) && /^\d+$/.test(next || '') && (tokens[i + 2] === 'oclock' || UNIT.test(tokens[i + 2] || ''))) {
      out.push(Number(next) + TYPED_PART.get(token));
      i += 1;
    }
    else if (PART_BEFORE.has(token) && next && (NUMBER_WORDS.has(next) || /^\d+$/.test(next))) {
      out.push((NUMBER_WORDS.get(next) ?? Number(next)) + PART_BEFORE.get(token));
      i += 1;
    } else if (isWord || /^\d+$/.test(token)) {
      let value = NUMBER_WORDS.get(token) ?? Number(token);
      let changed = isWord;
      if ((ENGLISH_TENS[token] || SPOKEN_TENS.has(token)) && NUMBER_WORDS.get(next) < 10) { value += NUMBER_WORDS.get(next); i += 1; changed = true; } // "twenty five", "থার্টি ফাইভ"
      if (tokens[i + 1] === 'half') { value += 0.5; i += 1; changed = true; }
      out.push(changed ? value : token); // digits stay as they were written: the "05" of "8:05" is five minutes, not "5"
    } else out.push(token);
  }
  return out.join(' ');
}

/* ---------- English words inside Bangla speech ---------- */
/* English words as Bangla speakers say them and as the recogniser writes them, in Bangla letters: "সেভ করো" is the
   Save button, "স্টমাক পেইন" is a stomach pain. One list for everything that is matched by its English word:
   the names of buttons and screens (controls.js), complaints (complaints.js) and first aid (commands.js).
   "বুক" is not here: it is the chest far more often than "book" (see asEnglish). */
const LOAN = new Map(Object.entries({
  রিলেশন: 'relationship', রিলেশনশিপ: 'relationship', ফাদার: 'father', মাদার: 'mother', ব্রাদার: 'brother', সিস্টার: 'sister', ডটার: 'daughter', ওয়াইফ: 'wife', হাজব্যান্ড: 'husband', হাজবেন্ড: 'husband', গার্ডিয়ান: 'guardian',
  // what is on a screen
  মাই: 'my', নিউ: 'new', সেভ: 'save', সেট: 'set', অ্যাড: 'add', এড: 'add', ডিলিট: 'delete', রিমুভ: 'remove', ক্লিয়ার: 'clear', ক্যানসেল: 'cancel', ক্যান্সেল: 'cancel', এডিট: 'edit', ক্লোজ: 'close', ব্যাক: 'back',
  নেক্সট: 'next', প্রিভিয়াস: 'previous', সার্চ: 'search', শেয়ার: 'share', ডাউনলোড: 'download', কনফার্ম: 'confirm', বুকিং: 'booking', লগইন: 'login', সাইন: 'sign', ইন: 'in', আউট: 'out', আপ: 'up',
  প্রোফাইল: 'profile', সেটিংস: 'setting', সেটিং: 'setting', রিমাইন্ডার: 'reminder', রিপোর্ট: 'report', হিস্ট্রি: 'history', ফ্যামিলি: 'family', ডকুমেন্ট: 'document', জার্নাল: 'journal', ম্যাপ: 'map', লিস্ট: 'list',
  কল: 'call', হোম: 'home', ডান: 'done', কন্টিনিউ: 'continue', ওকে: 'ok', সাবমিট: 'submit', আপলোড: 'upload', ফটো: 'photo', নোট: 'note', টাইটেল: 'title', নেম: 'name', জুম: 'zoom', অল: 'all', ভিউ: 'view', ট্রাই: 'try',
  এগেইন: 'again', টাইম: 'time', ডেট: 'date', টাইপ: 'type', স্ট্যাটাস: 'status', ল্যাঙ্গুয়েজ: 'language', ভয়েস: 'voice', অ্যালার্ট: 'alert', নোটিফিকেশন: 'notification', প্রাইভেসি: 'privacy', পাসওয়ার্ড: 'password',
  অ্যাকাউন্ট: 'account', অ্যাপয়েন্টমেন্ট: 'appointment', ফলো: 'follow', হেলথ: 'health', টুডে: 'today', ডক্টর: 'doctor', হসপিটাল: 'hospital', ক্লিনিক: 'clinic', ফার্স্ট: 'first', এইড: 'aid', লাইব্রেরি: 'library',
  অফলাইন: 'offline', চেকলিস্ট: 'checklist', প্ল্যান: 'plan', চেম্বার: 'chamber', পেশেন্ট: 'patient', শিডিউল: 'schedule', রিকোয়েস্ট: 'request', ডিরেকশন: 'direction', টু: 'to', ফর: 'for', অ্যান্ড: 'and',
  ওপেন: 'open', ক্লিক: 'click', সিলেক্ট: 'select', প্রেস: 'press', ক্রিয়েট: 'create', চেঞ্জ: 'change', ইউজ: 'use', হেল্প: 'help', স্টপ: 'stop', মাইক: 'mic', পেজ: 'page', মেইন: 'main', স্ক্রিন: 'screen', বাটন: 'button',
  অপশন: 'option', আইটেম: 'item', সেভড: 'saved', ফাইল: 'file', প্রেসক্রিপশন: 'prescription', টেস্ট: 'test', রেডিনেস: 'readiness', নিয়ারবাই: 'nearby', লোকেশন: 'location', নাম্বার: 'number', ফোন: 'phone',
  সেকেন্ড: 'second', থার্ড: 'third', লাস্ট: 'last', ইংলিশ: 'english', ডিটেইলস: 'details', ডিটেইল: 'details', মেম্বার: 'member', স্টেপ: 'step', রিড: 'read', স্ক্রল: 'scroll', ডাউন: 'down', লিসেনিং: 'listening',
  সার্ভিস: 'service', ইয়ার: 'year', ইয়ার্স: 'years', মান্থ: 'month', মান্থস: 'months', প্লাস: 'plus', এজ: 'age', অ্যাডাল্ট: 'adult', সিম্পটম: 'symptom', সিম্পটমস: 'symptoms', বক্স: 'box', বডি: 'body', পিকচার: 'picture',
  // what is wrong
  পেইন: 'pain', ফিভার: 'fever', টেম্পারেচার: 'temperature', কোল্ড: 'cold', কফ: 'cough', হেডেক: 'headache', স্টমাক: 'stomach', ভমিটিং: 'vomiting', ভমিট: 'vomit', ডায়রিয়া: 'diarrhoea', লুজ: 'loose', মোশন: 'motion',
  গ্যাস্ট্রিক: 'gastric', এসিডিটি: 'acidity', অ্যাসিডিটি: 'acidity', ইউরিন: 'urine', বার্নিং: 'burning', বার্ন: 'burn', বার্নস: 'burns', ব্লিডিং: 'bleeding', ব্লাড: 'blood', স্নেক: 'snake', বাইট: 'bite', ব্রোকেন: 'broken',
  ফ্র্যাকচার: 'fracture', ফ্রাকচার: 'fracture', ফ্রেকচার: 'fracture', সেন্সলেস: 'senseless', আনকনশাস: 'unconscious', ইলেকট্রিক: 'electric', শক: 'shock', স্লিপ: 'sleep', প্রবলেম: 'problem', চেস্ট: 'chest', হার্ট: 'heart',
  থ্রোট: 'throat', চাইল্ড: 'child', বেবি: 'baby', স্পেশালিস্ট: 'specialist', কার্ডিওলজিস্ট: 'cardiologist', ইমার্জেন্সি: 'emergency', ইমারজেন্সি: 'emergency', অ্যাম্বুলেন্স: 'ambulance', ট্যাবলেট: 'tablet',
  মেডিসিন: 'medicine', চোকিং: 'choking', ড্রাউনিং: 'drowning', অ্যাজমা: 'asthma', অ্যালার্জি: 'allergy', ইনফেকশন: 'infection', প্রেসার: 'pressure',
}).map(([said, english]) => [fold(said), english]));
const ENGLISH_WORDS = new Set(LOAN.values());
/** Whether a word in English letters is an English word of that list, and so no Bangla word typed in English letters. */
export const isEnglishWord = (word) => ENGLISH_WORDS.has(word);
/* Endings Bangla adds to a word, also to an English one: "হোমে", "রিপোর্টটা", "ডক্টরসে". Longest first. */
const LOAN_ENDINGS = ['গুলো', 'টাতে', 'টার', 'টা', 'টি', 'তে', 'ের', 'সে', 'ে', 'র', 'স'].map(fold);
/** The English word a Bangla-letter word stands for ("সেভ" → "save", "রিপোর্টটা" → "report"), or ''. */
export function loanWord(word) {
  if (LOAN.has(word)) return LOAN.get(word);
  const ending = LOAN_ENDINGS.find((end) => word.length > end.length + 1 && word.endsWith(end) && LOAN.has(word.slice(0, -end.length)));
  return ending ? LOAN.get(word.slice(0, -ending.length)) : '';
}
/* "বুক" is "book" only as a thing to do: "বুক করো", "বুক করে দাও". "বুকে ব্যথা" and "বুক জ্বালা" are the chest. */
const BOOKING_VERB = /^(কর|দাও|দিন|নাও|নিন|দিব|দিতে)/;
/** What was said (folded), with its English words written in English letters: "স্টমাক পেইন হচ্ছে" → "stomach pain হচ্ছে". */
export function asEnglish(folded) {
  const words = folded.split(' ');
  return words.map((word, i) => (word === 'বুক' && BOOKING_VERB.test(words[i + 1] || '') ? 'book' : loanWord(word) || word)).join(' ');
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
