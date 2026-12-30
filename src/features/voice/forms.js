/* The app's three short forms, filled by talking: a person of the family, a document, and the title of a note.

   People do not say a box and then its value. They say "আমার মা হয় উনি", "গত রবিবারে করাইছি", "নাম আব্বু, রিলেশন ফাদার, অ্যাড
   করে দাও". This file finds in such a sentence what each box of the form in front of them wants. What was not said stays as it is,
   and VoiceContext asks for the name when that is still missing.

   Plain data, no React. */
import { pastDateSaid } from './times.js';
import { standardBangla } from './dialect.js';
import { relationSaid } from './wishes.js';
import { asEnglish, fold, hears } from './words.js';

const nfc = (text) => text.normalize('NFC');
const wordSet = (list) => new Set(list.map(fold));
/* ---------- a name, inside a sentence ---------- */
const NAME_WORD = wordSet(['নাম', 'নামটা', 'নামডা', 'নামটি', 'নামে', 'নেম', 'name', 'nam', 'namta', 'naam', 'names']);
const TITLE_WORD = wordSet(['নাম', 'নামটা', 'শিরোনাম', 'শিরোনামে', 'টাইটেল', 'টাইটেলে', 'হেডিং', 'হেডিংয়ে', 'title', 'heading', 'nam', 'name', 'shironam']);
/* Between the word "name" and the name itself. */
const ORDER = wordSet(['দেন', 'দাও', 'দিন', 'দিয়েন', 'দিও', 'দিলাম', 'দিব', 'হলো', 'হল', 'হইলো', 'হইল', 'হবে', 'হইব', 'হইবো', 'হয়', 'অইলো', 'রাখেন', 'রাখো', 'রাখুন', 'লেখেন', 'লেখো', 'লিখেন', 'লিখো', 'লিখুন', 'বসাও', 'বসান', 'থাকবে', 'থাকব', 'করেন', 'করো', 'এর', 'er', 'is', 'to', 'as', 'be', 'should', 'will', 'write',
  'put', 'den', 'dao', 'din', 'diyen', 'holo', 'hoilo', 'hobe', 'hoibo', 'rakhen', 'rakho', 'likhen', 'likho', 'lekhen', 'lekho']);
/* What cannot be part of the name any more: the next box, or the order to add it. */
const NAME_ENDS = wordSet(['রিলেশন', 'রিলেশনশিপ', 'সম্পর্ক', 'সম্পর্কে', 'relation', 'relationship', 'somporko', 'shomporko', 'অ্যাড', 'এড', 'যোগ', 'সেভ', 'সংরক্ষণ', 'add', 'save', 'jog', 'বয়স', 'boyosh', 'boyos', 'age', 'ধরন', 'টাইপ', 'type', 'তারিখ', 'তারিখে', 'ডেট', 'date', 'tarikh',
  'একটা', 'ekta', 'প্রোফাইল', 'প্রোফাইলটা', 'profile', 'খুলে', 'খুলো', 'খোলো', 'খুলুন', 'khulo', 'kholo', 'আর', 'এবং', 'and', 'ar', 'লিখে', 'লেইখা', 'likhe', 'রেখে', 'রাখি', 'রাইখা', 'rekhe', 'উনি', 'সে', 'হয়', 'please', 'প্লিজ']);
/* After somebody's name: who that is, "নাম রাফি আমার ছোট ভাই ক্লাস থ্রিতে পড়ে". */
const NAME_IS_OVER = wordSet(['আমার', 'আমাদের', 'আমগো', 'আমরা', 'ওনার', 'উনার', 'তার', 'ওর', 'হের', 'যে', 'যিনি', 'amar', 'amader', 'onar', 'unar', 'tar', 'or', 'je', 'jini', 'my', 'our', 'his', 'her', 'who', 'is', 'she', 'he']);
const bareWord = (word) => word.replace(/^[,;:।."“”'(-]+|[,;:।."“”')?!-]+$/g, '');

/* A title is given only by an order that begins with it, or nearly: in "ডাক্তারের নাম রহিম" a note is being told, not named. */
const BEFORE_A_TITLE = wordSet(['উপরে', 'ওপরে', 'নোটের', 'নোটটার', 'এইটার', 'এটার', 'এর', 'এইডার', 'the', 'note', 'notes', 'its', 'upore', 'eitar', 'etar', 'noter']);

/** The name said after the word for it, and the sentence without it: { name, rest }. `name` is '' when none was said. */
export function nameIn(text, { title = false, paper = false } = {}) {
  const words = nfc(String(text || '')).trim().split(/\s+/);
  const keys = words.map((word) => fold(word));
  const at = keys.findIndex((key) => (title ? TITLE_WORD : NAME_WORD).has(key));
  if (at < 0 || (title && !keys.slice(0, at).every((key) => BEFORE_A_TITLE.has(key)))) return { name: '', rest: words.join(' ') };
  let from = at + 1;
  while (from < words.length && (ORDER.has(keys[from]) || !keys[from])) from += 1;
  let to = from;
  // A comma ends it as well: "নাম আব্বু, রিলেশন ফাদার".
  while (to < words.length && !NAME_ENDS.has(keys[to]) && !(to > from && !title && !paper && NAME_IS_OVER.has(keys[to]))) { to += 1; if (/[,;।]$/.test(words[to - 1])) break; }
  let name = words.slice(from, to).map(bareWord).filter(Boolean);
  while (name.length > 1 && ORDER.has(fold(name.at(-1)))) name = name.slice(0, -1); // "সুমাইয়া দেন"
  return { name: name.join(' '), rest: [...words.slice(0, at), ...words.slice(to)].join(' ') };
}

/* ---------- the answer to "what is your name?" ---------- */
/* What was asked for is a name, but people also say something else first: "বাংলায় দেখাও", "ফিরে যাও", "এইটা কি ফ্রি". That is done instead. */
const MAY_BE_A_NAME = new Set(['nothing', 'fill', 'fill-many', 'write', 'search', 'doctor-name', 'hospital-place', 'not-in-veda']);
const NEVER_A_NAME = new Set(['stop', 'emergency', 'answer']);
const BEFORE_MY_NAME = wordSet(['আমি', 'আমার', 'আমরা', 'জি', 'জ্বি', 'হ্যাঁ', 'আচ্ছা', 'ok', 'okay', 'yes', 'ji', 'ami', 'amar', 'i', 'am', 'im', "i'm", 'my', 'this', 'is', 'it', 'its']);
const AFTER_MY_NAME = wordSet(['বলছি', 'বলতেছি', 'বলতাছি', 'কইতাছি', 'লেখো', 'লেখেন', 'লিখো', 'লিখেন', 'লিখুন', 'দাও', 'দেন', 'দিন', 'হবে', 'হইব', 'হইবো', 'hobe', 'hoibo', 'bolchi', 'bolsi', 'boltesi', 'likho', 'likhen', 'lekho', 'lekhen', 'dao', 'den', 'here', 'speaking']);
const NOT_IN_A_NAME = hears(['না$', 'নাই$', 'নেই$', 'কি$', 'কী$', 'কেন', 'কিভাবে', 'কীভাবে', 'কোথায়', 'কোনটা', 'পারি', 'পারব', 'লিখতে', 'লিখব', 'লিখমু', 'লাগবে', 'লাগব', 'চাই$', 'হবে$', 'করব', 'করমু', 'ঘরে', 'বক্সে', 'আছে$', 'অ্যাকাউন্ট', 'একাউন্ট', 'account', 'ache', 'ase', 'na', 'nai', 'ki', 'keno', 'kivabe', 'kothay', 'pari', 'parbo', 'likhte', 'likhbo', 'lagbe', 'chai', 'not', 'no', 'dont', 'cannot', 'cant', 'what', 'how', 'where', 'why', 'want', 'can', 'box']);
const A_SALAM = new RegExp(`^(?!(?:${['আসসালামু', 'আসসালামুয়া', 'ওয়ালাইকুম', 'ওয়া', 'আস'].map(fold).join('|')}|as|assalamu|walaikum|wa) )[^ ]+ (?:${fold('সালাম')}|salam)(?: |$)`);
/** What was said for a name, without the words around it: "শিরিন হবে" → "শিরিন". '' when it is no name ("লিখতে পারি না"). */
export function nameAlone(said) {
  let words = nfc(String(said || '')).trim().split(/\s+/).map(bareWord).filter(Boolean);
  while (words.length > 1 && BEFORE_MY_NAME.has(fold(words[0]))) words = words.slice(1);
  while (words.length > 1 && AFTER_MY_NAME.has(fold(words.at(-1)))) words = words.slice(0, -1);
  return words.length && words.length <= 6 && !NOT_IN_A_NAME(fold(words.join(' '))) ? words.join(' ') : '';
}
/** The name in an answer to "আপনার পুরো নাম বলুন" ("আমার নাম শিরিন আক্তার", "শিরিন আক্তার বলছি"), or '' when it was something else. `kind`: what the sentence means by itself. */
export function nameTold(text, kind = 'nothing') {
  if (NEVER_A_NAME.has(kind)) return '';
  const told = nameIn(text).name;
  if (told) return nameAlone(told);
  // "আব্দুস সালাম" greets nobody.
  if (!MAY_BE_A_NAME.has(kind) && !(kind === 'chat' && A_SALAM.test(fold(text)))) return '';
  return nameAlone(text);
}
/** Whether a box takes somebody's name: "আমার নাম শিরিন" is written there as "শিরিন". */
export const takesAName = (field) => ['text', undefined].includes(field.type) && field.names.some((name) => /^(?:full name|name|profile name|নাম|পুরো নাম|প্রোফাইলের নাম)$/i.test(name));

/* ---------- what a box is, and the button under the form ---------- */
const boxAt = (screen, names) => screen.fields.findIndex((field) => field.names.some((name) => names.test(name)));
const buttonAt = (screen, names) => screen.controls.findIndex((control) => control.kind === 'button' && !control.disabled && control.names.some((name) => names.test(name)));
const optionOf = (field, names) => field.options.find((option) => option.names.some((name) => names.test(name)))?.names[0] || '';
const RELATIONS = { parent: /parent|বাবা-মা/i, family: /family member|পরিবারের সদস্য/i, care: /care recipient|দেখাশোনা/i };
/** The parts of the form for a person ('/family/new') or a document, as their places on the screen (-1: not there). */
export const formParts = (path, screen) => (path === '/family/new'
  ? { nameBox: boxAt(screen, /profile name|প্রোফাইলের নাম/i), relationBox: boxAt(screen, /relationship|সম্পর্ক/i), add: buttonAt(screen, /add profile|প্রোফাইল যোগ/i) }
  : { nameBox: boxAt(screen, /document name|নথির নাম/i), relationBox: -1, add: buttonAt(screen, /add document|নথি যোগ/i) });
/** The choice in the "Relationship" box for 'parent', 'family' or 'care'. */
export const relationOption = (field, relation) => optionOf(field, RELATIONS[relation]);
/* "রাখি দেন", "অ্যাড করে দাও", "হইছে এবার সেভ": the form is ready, or is to be sent with what was just said. */
const ADD_IT = hears(['যোগ', 'অ্যাড', 'এড$', 'সেভ', 'সংরক্ষণ', 'রেখে দ', 'রাখি দ', 'রাইখা দ', 'রাখেন', 'রাখো$', 'রাখুন', 'জমা কর', 'add', 'save', 'keep it', 'done', 'jog', 'rekhe d*', 'rakhi d*', 'raikha d*', 'rakhen', 'rakho', 'হয়ে গেছে', 'হইছে$', 'হইছে এবার', 'শেষ$', 'hoise', 'hoye geche', 'hoye gese']);
/* "অ্যাড করলে ওনার কাছে কি মেসেজ যাবে": what comes of it is asked, it is not told to be done. */
/* "28 december korano hoise" tells when the test was made, and not that the form is ready. */
const WAS_MADE = new RegExp(`(?:${['করানো', 'করা', 'করাইছি', 'টেস্ট', 'পরীক্ষা', 'তোলা', 'দেওয়া', 'দেয়া'].join('|')}|korano|kora|test|tola|dewa|deya) (?:হইছে|হয়েছে|হইসে|হয়েছিল|হইছিল|hoise|hoyeche|hoice|hoyechilo|hoisilo|hoichilo)`.normalize('NFC'), 'giu');
/* After the title of a note: "আর নিচে লেখো …", "and below write …". */
const BELOW_IT = new RegExp(`(?:^|[\\s,])(?:(?:${['নিচে', 'নীচে', 'ভিতরে', 'ভেতরে', 'নোটে', 'তারপর'].join('|')}|niche|vitore|below|under it|then|and)[\\s,]+)(?:${['লেখো', 'লেখেন', 'লেখ', 'লিখো', 'লিখেন', 'লিখুন', 'লিখে দাও', 'লিখে দেন', 'লেইখা দেন', 'লেইখা দাও'].join('|')}|likho|likhen|lekho|lekhen|likhe dao|likhe den|write)[\\s,:]+(.+)$`.normalize('NFC'), 'iu');
const IF_DONE = hears(['করলে', 'রাখলে', 'দিলে', 'korle', 'rakhle', 'dile', 'if']);
const REFUSED = hears(['না$', 'নাই$', 'লাগবে না', 'লাগব না', 'na', 'not', 'no', 'dont', 'without', 'ছাড়া', 'chara', 'lagbe na']);
const PICTURE = hears(['ছবি', 'ফটো', 'ক্যামেরা', 'ফাইল', 'আপলোড', 'গ্যালারি', 'photo', 'picture', 'camera', 'file', 'upload', 'chobi', 'chhobi', 'foto', 'gallery']);
const GIVES_IT = hears(['দিব', 'দিমু', 'দিতে চাই', 'দিতে চাচ্ছি', 'দেব', 'দিতাম চাই', 'তুলব', 'তুলমু', 'তুলতে চাই', 'তুলে দ', 'যোগ', 'অ্যাড', 'আপলোড', 'রাখব', 'রাখমু', 'রাখতে চাই', 'dibo', 'dimu', 'dite chai', 'debo', 'tulbo', 'tulmu', 'tulte chai', 'jog', 'add', 'upload', 'attach', 'rakhbo', 'rakhte chai', 'give', 'put', 'take']);
const ASKS_ABOUT_IT = hears(['কি$', 'কী$', 'নাকি$', 'কেন', 'কেমনে', 'কীভাবে', 'কিভাবে', 'ki', 'naki', 'keno', 'kemne', 'kivabe', 'kibhabe', 'how', 'why', 'must', 'do i', 'can i', 'have to']);
const LEFT_OUT = hears(['ছবি…লাগবে না', 'ছবি…লাগব না', 'ছবি…নাই', 'ছবি…নেই', 'ছবি ছাড়া', 'এমনিই', 'এমনেই', 'chobi…lagbe na', 'chobi…nai', 'chobi chara', 'emni*', 'no photo', 'without a photo', 'without photo', 'no picture']);

/* The box itself named with what goes into it ("প্রোফাইলের নামের বক্সে মা টাইপ করো") is written as it is said (controls.js), unless the next box or
   the order to add it follows. */
const NAMES_THE_BOX = hears(['প্রোফাইলের নাম', 'প্রোফাইল নেম', 'প্রোফাইল নাম', 'নথির নাম', 'ডকুমেন্ট নেম', 'ডকুমেন্টের নাম', 'বক্সে', 'বক্স', 'ঘরে', 'ফিল্ডে', 'profile name', 'document name', 'box', 'field', 'boxe']);
const NEXT_BOX = hears(['রিলেশন', 'সম্পর্ক', 'relation', 'relationship', 'somporko', 'shomporko', 'তারিখ', 'ডেট', 'date', 'tarikh', 'ধরন']);

const readings = (text) => { const said = fold(text); const plain = fold(standardBangla(text)); return [...new Set([said, asEnglish(said), plain, asEnglish(plain)])]; };
const speaksOf = (text, idea) => readings(text).some((reading) => idea(reading));

/* ---------- a document ---------- */
/* The kinds of the "Type" box, by what people call the paper. A prescription first: "ডাক্তারের দেওয়া ওষুধের কাগজ". */
const PAPERS = [
  [/prescription|প্রেসক্রিপশন/i, hears(['প্রেসক্রিপশন', 'প্রেসকিপশন', 'ওষুধের কাগজ', 'ওষুধের স্লিপ', 'ঔষধের কাগজ', 'ওষুধ লেখা', 'prescription', 'prescriptions', 'prescripsion', 'preskripson', 'oshudher kagoj', 'osudher kagoj', 'oshuder kagoj'])],
  [/visit summary|সাক্ষাতের/i, hears(['সাক্ষাতের', 'ভিজিটের', 'ছাড়পত্র', 'ডিসচার্জ', 'visit summary', 'discharge', 'charpotro'])],
  [/test report|পরীক্ষার/i, hears(['রিপোর্ট', 'টেস্ট', 'পরীক্ষা', 'এক্সরে', 'এক্স রে', 'ইসিজি', 'আল্ট্রা', 'সিবিসি', 'স্ক্যান', 'report', 'reports', 'test', 'tests', 'xray', 'x ray', 'ecg', 'ultra*', 'cbc', 'scan', 'mri', 'porikkha*', 'porikha*'])],
];
/* "রক্ত পরীক্ষা", "কিডনি টেস্ট", "CBC report": the paper's own name, when no other was given. */
const TEST_OF = `(?:রক্ত|রক্তের|ব্লাড|কিডনি|কিডনির|লিভার|লিভারের|সুগার|ডায়াবেটিস|ডায়াবেটিসের|থাইরয়েড|হার্টের|প্রস্রাব|প্রস্রাবের|ইউরিন|ডেঙ্গু|বুকের|চোখের|দাঁতের|পেটের|মাথার|সিবিসি|ইসিজি|আল্ট্রাসনো|blood|kidney|liver|sugar|diabetes|thyroid|heart|urine|dengue|chest|eye|cbc|ecg|rokto|rokter)`;
const NAMED_TEST = new RegExp(nfc(`(?:^|\\s)(${TEST_OF}\\s+(?:টেস্ট|পরীক্ষা|রিপোর্ট|এক্সরে|test|report|xray|x-ray|porikkha|porikha))`), 'iu');

const OF_SOMETHING_ELSE = hears(['ওষুধ', 'ঔষধ', 'অষুধ', 'বড়ি', 'ট্যাবলেট', 'সিরাপ', 'মেডিসিন', 'হাসপাতাল', 'হসপিটাল', 'ক্লিনিক', 'ডাক্তার', 'ডক্টর', 'রিপোর্ট', 'প্রেসক্রিপশন', 'কাগজ', 'নোট$', 'নোটগুলা', 'নোটগুলো', 'অ্যাপয়েন্টমেন্ট', 'সিরিয়াল', 'রিমাইন্ডার', 'হিস্ট্রি', 'ইতিহাস', 'oshudh*', 'osudh*', 'medicine', 'medicines', 'tablet*', 'syrup', 'hospital*', 'clinic', 'doctor*', 'daktar*', 'report*', 'prescription', 'note', 'notes', 'appointment', 'serial', 'reminder*', 'history']);

/**
 * What was said for the form that is open, as { kind: 'fill-many', fills, named, sure, press } or { kind: 'tap', index }, or null when it
 * was about something else. `named`: a name was said with it. `sure`: it is about this form even when an illness was named in the same
 * breath ("ডেঙ্গু টেস্ট করাইছি গতকাল"). `press`: the button to tap once the boxes are filled.
 */
const NO_BUT = /^(?:(?:না|নাহ|না না|no|na|nah)[\s,।]+)+(?=\S+[\s,]+\S)/iu;
export function formSaid(text, { path = '', screen, today = new Date() }) {
  if (!screen?.fields.length || screen.sheet) return null;
  text = String(text || '').normalize('NFC').replace(NO_BUT, ''); // "না, নাম হবে ব্লাড টেস্ট" puts right what the app has just said back
  const count = fold(text).split(' ').length;
  if (path.startsWith('/my-health/journal')) {
    const title = nameIn(text, { title: true }).name;
    const box = boxAt(screen, /^(?:title|শিরোনাম)(?: \(|$)/i);
    if (!title || box < 0 || count > 40) return null;
    // "টাইটেল দাও আম্মুর সুগার, আর নিচে লেখো ফাস্টিং ৯.২": the note itself is told with it.
    const body = nfc(text).match(BELOW_IT)?.[1]?.trim() || '';
    const note = body ? screen.fields.findIndex((field) => field.type === 'textarea') : -1;
    return body || count <= 14 ? { kind: 'fill-many', fills: [{ index: box, value: title }, ...(note >= 0 ? [{ index: note, value: body }] : [])], named: true, sure: true } : null;
  }
  const isFamily = path === '/family/new';
  if (!isFamily && path !== '/documents/new') return null;
  if (speaksOf(text, NAMES_THE_BOX) && !speaksOf(text, NEXT_BOX) && !speaksOf(text, ADD_IT)) return null;
  const name = nameIn(text, { paper: !isFamily });
  const fills = [];
  let sure = Boolean(name.name);
  const { nameBox, relationBox, add: press } = formParts(path, screen);
  if (isFamily) {
    // "নাম আব্বু" says who it is as well. What else is in the sentence comes first: "মেয়ের নাম সুমাইয়া", "রিলেশন ফাদার".
    const relation = relationSaid(name.rest) || relationSaid(name.name);
    if (!name.name && relation !== 'care' && speaksOf(text, OF_SOMETHING_ELSE)) return null; // "মায়ের রিপোর্ট দেখাও", "আব্বুরে হাসপাতালে নিতে হবে"
    if (name.name && nameBox >= 0) fills.push({ index: nameBox, value: name.name });
    if (relation && relationBox >= 0) fills.push({ index: relationBox, value: relationOption(screen.fields[relationBox], relation) });
    sure ||= relation === 'care'; // "আমার স্ত্রী অসুস্থ, ওনার দেখাশোনা আমিই করি" says who it is, and asks for no advice
  } else {
    // "chobi ta o dite chai", "রিপোর্টের ছবি তুলব": the button for a picture. "ছবি কি দিতেই হবে?" is a question.
    if (speaksOf(text, PICTURE) && !speaksOf(text, LEFT_OUT)) {
      const photo = buttonAt(screen, /photo or file|ছবি বা ফাইল/i);
      return photo >= 0 && count <= 10 && speaksOf(text, GIVES_IT) && !speaksOf(text, ASKS_ABOUT_IT) && !speaksOf(text, REFUSED) ? { kind: 'tap', index: photo, exact: false, picture: true } : null;
    }
    const kindBox = boxAt(screen, /^(?:type|ধরন)$/i);
    const dateBox = screen.fields.findIndex((field) => field.type === 'date');
    const paper = PAPERS.find(([, said]) => speaksOf(name.rest, said) || (!name.name && speaksOf(text, said)));
    const test = nfc(text).match(NAMED_TEST)?.[1];
    if (name.name && nameBox >= 0) fills.push({ index: nameBox, value: name.name });
    else if (test && nameBox >= 0 && !screen.fields[nameBox].value) fills.push({ index: nameBox, value: test });
    if (paper && kindBox >= 0) fills.push({ index: kindBox, value: optionOf(screen.fields[kindBox], paper[0]) });
    sure ||= Boolean(paper);
    const date = pastDateSaid(text, today);
    if (date && dateBox >= 0) fills.push({ index: dateBox, value: date });
  }
  const wantsIt = press >= 0 && speaksOf(text.replace(WAS_MADE, ' '), ADD_IT) && !speaksOf(text, IF_DONE) && !(speaksOf(text, REFUSED) && !speaksOf(text, LEFT_OUT));
  if (fills.length) return { kind: 'fill-many', fills, named: Boolean(name.name), sure, ...(wantsIt ? { press } : {}) };
  return wantsIt && count <= 7 ? { kind: 'tap', index: press, exact: false } : null;
}
