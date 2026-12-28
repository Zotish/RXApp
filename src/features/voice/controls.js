/* Anything on the screen, by voice: a button or a row by its name, a switch on or off, a box to write in by its
   label, the first or the third of a list. This is what makes voice work on every screen without a screen being
   written for it: the person says what they see, the way they would tell someone else to tap it.

   Plain data in and out (screen.js reads the page), so that every rule here is tested without a browser.
   A control is { names, kind, row }: its name as shown and in the other language, 'button' | 'link' | 'switch' |
   'check', and whether it is a line of a list. A box is { names, type, options }. */
import bangla from '../../i18n/bangla.js';
import { NUMBER_WORDS, consonants, fold, hears, isEnglishWord, loanWord, numbersToDigits } from './words.js';

/* ---------- a name in both languages ---------- */
const ENGLISH_OF = new Map(Object.entries(bangla).map(([english, inBangla]) => [fold(inBangla), english]));
/** A label as the screen shows it, and in the other language when the app has it: voice may speak Bangla to English screens. */
export function bothNames(label) {
  const shown = String(label || '').replace(/\s+/g, ' ').trim();
  const other = Object.hasOwn(bangla, shown) ? bangla[shown] : ENGLISH_OF.get(fold(shown));
  return other && other !== shown ? [shown, other] : [shown];
}

/* ---------- the words that carry a name's meaning ---------- */
/* Said around a name, and written at the end of many labels ("সেভ করুন", "এগিয়ে যান"): not part of what is named. */
const AROUND = new Set(['tap', 'click', 'press', 'open', 'select', 'choose', 'go', 'to', 'show', 'me', 'the', 'on', 'a', 'an', 'and', 'button', 'please', 'page', 'screen', 'option', 'link', 'i', 'want', 'view', 'see',
  'অ্যান্ড', 'এন্ড', 'ও', 'এবং',
  'চাপো', 'চাপুন', 'চাপ', 'টিপো', 'ক্লিক', 'করো', 'করুন', 'কর', 'করে', 'করব', 'করতে', 'দাও', 'দিন', 'দেখাও', 'দেখান', 'দেখুন', 'দেখি', 'দেখতে', 'খোলো', 'খুলুন', 'খুলো', 'খোল', 'ওপেন', 'যাও', 'যান',
  'চলো', 'চলুন', 'নাও', 'নিন', 'বেছে', 'খুলে', 'দেখবো', 'দেখব', 'ঢুকো', 'ঢোকো', 'ঢুকব', 'ঢুকবো', 'প্রেস', 'সিলেক্ট', 'নির্বাচন', 'বাটন', 'বাটনে', 'বোতাম', 'বোতামে', 'এ', 'তে', 'টা', 'টি', 'এটা', 'ওটা', 'এই', 'ওই', 'আমি', 'আমাকে', 'একটু', 'প্লিজ', 'তো', 'চাই', 'পেজ',
  'পেজে', 'পাতা', 'পাতায়', 'স্ক্রিন', 'স্ক্রিনে', 'অপশন', 'অপশনে', 'chapo', 'chapun', 'koro', 'korun', 'kholo', 'khulo', 'dekhao', 'jao', 'dao', 'e', 'te', 'ta'].map(fold));
/* Said around what is meant, in a whole sentence: "ঠিক আছে, এবার সেভ করে দাও", "I am done, save the reminder". Taken out of
   what was said, never out of a name: "আমার স্বাস্থ্য" keeps its "আমার". */
const SAID_FILLER = new Set(['করেন', 'দেন', 'দিয়েন', 'দিয়ে', 'দিও', 'খোলেন', 'খুলেন', 'খুলে', 'দেখেন', 'দেখাবেন', 'নেন', 'চাপেন', 'ঢোকেন', 'বলেন', 'রাখেন', 'চাইতেছি', 'চাচ্ছি', 'অনুগ্রহ', 'দয়া', 'den', 'koren', 'kholen', 'dekhen', 'ঠিক', 'আছে', 'এবার', 'এখন', 'তাহলে', 'আচ্ছা', 'হয়ে', 'গেছে', 'গেসে', 'জন্য', 'একটা', 'একটি', 'একজন', 'একজনকে', 'আমাদের', 'বাটনটা', 'অপশনটা', 'দিতে', 'দিব', 'দিবো', 'দেব', 'দেবো',
  'করবো', 'যাবো', 'যাব', 'ঢুকো', 'ঢুকব', 'ঢুকবো', 'ঢোকো', 'প্রেস', 'চাপ', 'দিয়ে', 'রাখো', 'ফেলো', 'ফেল', 'নিচের', 'উপরের', 'নিচে', 'আছে', 'ওটা', 'সেটা', 'তালিকার', 'লিস্টের', 'থেকে', 'কোথায়', 'লাগবে', 'দরকার',
  'ok', 'okay', 'now', 'then', 'just', 'for', 'this', 'that', 'it', 'is', 'of', 'in', 'into', 'am', 'done', 'do', 'not', 'have', 'need', 'would', 'like', 'take', 'there', 'with', 'from', 'item', 'items', 'details',
  'hoye', 'geche', 'gese', 'ekta', 'ta', 'eta', 'ota', 'korbo', 'dibo', 'chai', 'lagbe'].map(fold));

/* Words that name the same button. "সেভ" is often heard as "সেট" ("সেট করো" was written for "সেভ করো"), and people
   say "set" for saving as well; "বুকিং" is heard as "বুকে". */
const ALIKE = [['save', 'set'], ['book', 'booking'], ['dr', 'doctor', 'ডাক্তার', 'ডা'].map((word) => fold(word)), ['hospital', 'হাসপাতাল'].map((word) => fold(word))];
const alike = (a, b) => ALIKE.some((words) => words.includes(a) && words.includes(b));
/* A part of the day said in Bangla is the AM or PM of an English screen: "সন্ধ্যা ছয়টা" finds "6:00 PM". Only against
   those two words: among themselves "দুপুর" and "রাত" stay different, as two lines of one list often are. */
const AM_OR_PM = new Map(Object.entries({ সকাল: 'am', ভোর: 'am', দুপুর: 'pm', বিকেল: 'pm', বিকাল: 'pm', সন্ধ্যা: 'pm', রাত: 'pm' }).map(([said, half]) => [fold(said), half]));
const one = (word) => (/^[a-z]{4,}s$/.test(word) && !word.endsWith('ss') ? word.slice(0, -1) : word); // "reminders" names the "Reminder" button too
/** A word the way it is compared: an English word in Bangla letters as that English word (words.js), a number without its leading zeros. */
function written(word, i, words) {
  if (/^\d+$/.test(word)) return String(Number(word)); // "00" in "6:00" and the "0" a recogniser writes
  if (word === 'বুক' && /^কর/.test(words?.[i + 1] || '')) return 'book'; // "বুক করো"; alone it is the chest
  return one(loanWord(word) || word);
}
const BANGLA = /[\u0980-\u09ff]/;
/* A Bangla verb without the ending that says who and when: "মুছুন", "মুছে", "মুছো" → "মুছ". */
const ENDINGS_OF_A_VERB = ['ুন', 'েন', 'ান', 'ছে', 'ছি', 'বো', 'লাম', 'ো', 'ে', 'ি', 'া', 'ও', 'ব'].map((end) => fold(end));
const letters = (text) => (text.match(/\p{Lo}/gu) || []).length;
/* The longest ending that leaves two letters of the verb: "মুছে" is "মুছ" + "ে", not "মু" + "ছে". */
const stemOf = (word) => { const end = ENDINGS_OF_A_VERB.find((ending) => word.endsWith(ending) && letters(word.slice(0, -ending.length)) >= 2); return end ? word.slice(0, -end.length) : word; };
const NAME_ENDINGS = ['েরটা', 'েরটি', 'টাকে', 'ের', 'কে', 'টা', 'টি', 'র', 'ে'].map(fold);

/* A time as it is said, written the way a label writes it: "ছয়টা" → "6 00", "সাড়ে ছয়টা" → "6 30", "6 pm" → "6 00 pm". */
const O_CLOCK = new RegExp('(\\S+?)(টায়|টার|টা|টে)(?= |$)'.normalize('NFC'), 'g');
const PART_OF_HOUR = { 5: '30', 25: '15', 75: '45' };
function timesAsShown(folded) {
  const words = numbersToDigits(folded.replace(/\bo clock\b/g, 'oclock').replace(O_CLOCK, (whole, stem) => (NUMBER_WORDS.has(stem) || /^\d+$/.test(stem) ? `${stem} oclock` : whole))).split(' ');
  const out = [];
  words.forEach((word, i) => {
    const hour = out.at(-1);
    const hourAlone = /^\d{1,2}$/.test(hour || '') && !/^\d+$/.test(out.at(-2) || '');
    if (word === 'oclock') {
      const part = (hour || '').match(/^(\d{1,2})\.(5|25|75)$/);
      if (part) out.splice(-1, 1, part[1], PART_OF_HOUR[part[2]]);
      else if (hourAlone && !/^\d{1,2}$/.test(words[i + 1] || '')) out.push('00'); // "৯টা ১৫" has its minutes after it
    } else {
      if ((word === 'am' || word === 'pm') && hourAlone && !/^\d+$/.test(words[i - 2] || '')) out.push('00');
      out.push(word);
    }
  });
  return out.join(' ');
}

/* A list can be six hundred hospitals long, and each thing said is compared with every name on the screen, three
   times over when the recogniser gives three guesses. A name is worked out once and kept: on a slow phone that is
   the difference between an answer at once and a second's wait. */
const KEPT = 4000;
function remembered(work) {
  const seen = new Map();
  return (text) => {
    if (!seen.has(text)) {
      if (seen.size >= KEPT) seen.clear();
      seen.set(text, work(text));
    }
    return seen.get(text);
  };
}
const allWords = remembered((text) => timesAsShown(fold(String(text || '').replace(/\([^)]*\)/g, ' '))).split(' ').filter(Boolean).map(written));
const mainWords = remembered((text) => { const words = allWords(text); const content = words.filter((word) => !AROUND.has(word)); return content.length ? content : words; });
/** What was said, without the words a sentence puts around what is meant. */
const saidWords = remembered((text) => { const words = mainWords(text); const meant = words.filter((word) => !SAID_FILLER.has(word)); return meant.length ? meant : words; });
const soundOf = remembered(consonants);

/** A name or a command as the words that carry its meaning, written one way. What brackets add ("(optional)") is left out. */
export const contentWords = (text, { keepAll = false } = {}) => (keepAll ? allWords(text) : mainWords(text));

/** What was said with its English words in English letters: "মাই হেলথ" → "my health". For the names of screens, which are matched by their letters. */
export const inEnglish = (text) => contentWords(text, { keepAll: true }).join(' ');

/**
 * Whether a word that was said is this word of a name: itself, with a Bangla ending ("রিমাইন্ডারে"), its stem, or
 * an English word read aloud and written in Bangla letters ("ডকুমেন্টস" for "Documents"), which is told by its sound.
 */
function sameWord(said, name) {
  if (said === name || alike(said, name)) return true;
  // "ডাক্তারেরটা" for the "Dr." of a name.
  if (BANGLA.test(said) && ALIKE.some((words) => words.includes(name))) { const end = NAME_ENDINGS.find((ending) => said.length > ending.length + 1 && said.endsWith(ending)); if (end && alike(said.slice(0, -end.length), name)) return true; }
  if (AM_OR_PM.get(said) === name) return true;
  // "বুক" and "বুকে" (how "বুকিং" is often heard) are the chest everywhere else; against a button that books, they name it.
  if ((name === 'book' || name === 'booking') && /^বুক(ে|িং)?$/.test(said)) return true;
  if (BANGLA.test(said) !== BANGLA.test(name)) {
    // An English word is not a Bangla one that sounds a little like it: "voice" (from "ভয়েস") is not the box "ভাষা".
    if (BANGLA.test(name) && isEnglishWord(said)) return false;
    // A name in English letters said in Bangla takes Bangla endings: "হাসানের", "হাসানেরটা".
    const forms = BANGLA.test(said) ? [said, ...NAME_ENDINGS.filter((end) => said.length > end.length + 1 && said.endsWith(end)).map((end) => said.slice(0, -end.length))] : [said];
    return forms.some((form) => { const sound = soundOf(form); return sound.length >= 2 && (sound === soundOf(name) || sound === soundOf(`${name}s`)); });
  }
  if (!BANGLA.test(name)) return false;
  if ((said.startsWith(name) && said.length - name.length <= 3) || (said.length >= 3 && name.startsWith(said) && name.length - said.length <= 3)) return true;
  // Two forms of one verb: "মুছে দাও" for the "মুছুন" button, "খুলো" for "খুলুন".
  const stem = stemOf(said);
  return stem.length >= 2 && stem === stemOf(name);
}

/** How well what was said names something: 3 its whole name, 2-3 the beginning of it, 1-2 some of its words, 0 not it. */
function fit(said, name) {
  if (!said.length || !name.length) return 0;
  if (said.length === name.length && said.every((word, i) => sameWord(word, name[i]))) return 3;
  // Part of a name stands for it only when it is at least half of it: "ঢাকা মেডিকেল" for "ঢাকা মেডিকেল কলেজ হাসপাতাল",
  // but not "হাসপাতাল" for the first of many hospitals.
  if ((said.length === 1 && said[0].length < 3) || said.length * 2 < name.length) return 0;
  if (said.length < name.length && said.every((word, i) => sameWord(word, name[i]))) return 2 + said.length / name.length;
  if (said.length <= name.length && said.every((word) => name.some((part) => sameWord(word, part)))) return 1 + said.length / name.length;
  return 0;
}
const bestFit = (said, names) => Math.max(0, ...names.map((name) => fit(said, contentWords(name))));

/**
 * The control that was named, or null: { index, exact }. Every word said has to belong to the one name, so a sentence
 * about something else never taps a button that happens to share a word with it. The first on the screen wins a tie.
 */
export function controlSaid(text, controls, { only = null } = {}) {
  const find = (said) => {
    let best = null;
    controls.forEach((control, index) => {
      if (only && control.kind !== only) return;
      const score = bestFit(said, control.names);
      if (score > (best?.score ?? 0)) best = { index, score };
    });
    return best;
  };
  // As it was said first: "আমার স্বাস্থ্য" is a name with its "আমার". Then without the words a sentence puts around a name.
  const whole = find(contentWords(text));
  const meant = saidWords(text);
  // "The first screen" is not the first word of "First aid": a word for a place in a row names nothing by itself.
  const onlyAPlace = meant.every((word) => nthOf(word) !== null);
  const best = whole?.score === 3 ? whole : onlyAPlace ? null : [whole, find(meant)].filter(Boolean).sort((a, b) => b.score - a.score)[0];
  return best ? { index: best.index, exact: best.score === 3 } : null;
}

/* Words for "the thing" that people add to a name: "প্রস্তুতির তালিকা", "the readiness checklist", "গাইডটা". */
const A_THING = new Set(['list', 'checklist', 'guide', 'page', 'screen', 'option', 'section', 'button', 'তালিকা', 'লিস্ট', 'চেকলিস্ট', 'গাইড', 'অংশ', 'জায়গা', 'টা'].map(fold).flatMap((word) => [word, loanWord(word)]).filter(Boolean));
/**
 * The one control that every meaningful word said belongs to, when those words are in no other control's name:
 * "প্রস্তুতির তালিকা দেখাও" can only be "প্রাথমিক চিকিৎসার প্রস্তুতি". Less than half a name, so controlSaid leaves it; that
 * the words are this control's alone makes it safe. { index, exact: false } or null.
 */
export function controlByItsOwnWord(text, controls) {
  const said = saidWords(text).filter((word) => !A_THING.has(word) && !/^\d+$/.test(word) && word.length >= 4 && nthOf(word) === null);
  if (!said.length || said.length > 3) return null;
  const holders = said.map((word) => controls.map((control, index) => (control.names.some((name) => contentWords(name).some((part) => sameWord(word, part))) ? index : -1)).filter((index) => index >= 0));
  if (holders.some((list) => list.length !== 1) || new Set(holders.map((list) => list[0])).size !== 1) return null;
  return { index: holders[0][0], exact: false };
}

/* A tap is asked for in so many words: then one word of a sentence may be the name of what to tap. */
const TAP_VERB = new Set(['tap', 'click', 'press', 'open', 'select', 'choose', 'চাপো', 'চাপুন', 'চাপ', 'টিপো', 'ক্লিক', 'খোলো', 'খুলুন', 'খুলো', 'খোল', 'খুলে', 'ওপেন', 'সিলেক্ট', 'প্রেস', 'ঢুকো', 'ঢোকো', 'ঢুকব', 'ঢুকবো',
  'chapo', 'kholo', 'khulo', 'open'].map(fold).flatMap((word) => [word, loanWord(word)]).filter(Boolean));
/**
 * A control whose whole name stands inside a longer sentence: "ক্রিয়েট অ্যাকাউন্ট এ যাও, আমার অ্যাকাউন্ট নাই",
 * "নিচে ফার্স্ট এইড রেডিনেস আছে, ওটা ওপেন করো". A name of two words or more is enough by itself; a name of one word
 * only when the sentence asks for a tap ("কল বাটনে প্রেস করো"). The longest name wins. { index, exact: false } or null.
 */
export function controlWithin(text, controls, { only = null } = {}) {
  const words = contentWords(text, { keepAll: true });
  const asksForATap = words.some((word) => TAP_VERB.has(word));
  let best = null;
  controls.forEach((control, index) => {
    if (only && control.kind !== only) return;
    for (const label of control.names) {
      const name = contentWords(label);
      if (!name.length || name.length > words.length || (name.length === 1 && (!asksForATap || name[0].length < 3))) continue;
      if (best && name.length <= best.length) continue;
      for (let at = 0; at + name.length <= words.length; at += 1) {
        if (name.every((part, i) => sameWord(words[at + i], part))) {
          // "ডকুমেন্টস ওপেন করো, রিপোর্ট দেখবো": the order to tap stands right beside this name.
          best = { index, length: name.length, asked: TAP_VERB.has(words[at + name.length] || '') || TAP_VERB.has(words[at - 1] || '') };
          break;
        }
      }
    }
  });
  return best ? { index: best.index, exact: false, asked: best.asked } : null;
}
/** Whether a word is only said around what is meant ("দেখবো", "please"), and so is no part of a name. Takes the word folded. */
export const isAround = (word) => { const plain = loanWord(word) || word; return AROUND.has(plain) || SAID_FILLER.has(plain) || AROUND.has(word) || SAID_FILLER.has(word); };

/* ---------- a switch, on or off ---------- */
const ON = new Set(['on', 'enable', 'চালু', 'অন', 'chalu'].map(fold));
const OFF = new Set(['off', 'disable', 'বন্ধ', 'অফ', 'bondho'].map(fold));
/** "ভয়েস অ্যালার্ট বন্ধ করো", "quiet hours on": the switch that was named and the way to set it, or null. */
export function switchSaid(text, controls) {
  const words = contentWords(text, { keepAll: true });
  const on = words.some((word) => ON.has(word));
  if (on === words.some((word) => OFF.has(word))) return null;
  const name = words.filter((word) => !ON.has(word) && !OFF.has(word) && word !== 'turn' && word !== 'switch').join(' ');
  const found = name ? controlSaid(name, controls, { only: 'switch' }) : null;
  if (found) return { index: found.index, on };
  // "প্রথমটা চালু করো", "switch on the first one": the first switch of the screen.
  const nth = name ? ordinalSaid(name) : null;
  const switches = controls.filter((control) => control.kind === 'switch');
  const one = nth === null ? null : switches.at(nth);
  return one ? { index: controls.indexOf(one), on } : null;
}

/* ---------- the first, the third, the last of a list ---------- */
const NTH = [['first', 'প্রথম', 'পয়লা', 'prothom', '1st', '১ম'], ['second', 'দ্বিতীয়', 'ditiyo', 'dwitiyo', '2nd', '২য়'], ['third', 'তৃতীয়', 'tritiyo', '3rd', '৩য়'], ['fourth', 'চতুর্থ', 'choturtho', '4th'],
  ['fifth', 'পঞ্চম', 'ponchom', '5th']].map((words) => new Set(words.map(fold)));
const LAST = new Set(['last', 'শেষ', 'shesh'].map(fold));
/* What a line of a list may be called beside its number: "the first one", "দ্বিতীয় হাসপাতালটা", "২ নম্বরটা", "the second
   place in the list". Anything else means another thing was asked for: "first aid" is not the first line. */
const A_LINE = ['one', 'item', 'row', 'result', 'entry', 'hospital', 'clinic', 'doctor', 'guide', 'place', 'number', 'no', 'list', 'option', 'switch', 'নম্বর', 'নং', 'হাসপাতাল', 'ক্লিনিক', 'ডাক্তার', 'গাইড', 'জায়গা',
  'ফলাফল', 'রোগ', 'জন', 'তালিকা', 'সুইচ', 'number', 'nombor', 'nambar', 'ta'].map(fold);
const aLine = (word) => A_LINE.some((line) => word === line || sameWord(word, line));
/* "প্রথমটা", "প্রথমের", "প্রথমেরটা": the word with the endings it is said with. */
const isOneOf = (words, word) => [...words].some((nth) => word === nth || (BANGLA.test(nth) && word.startsWith(nth) && /^(ের|টা|টি|েরটা|েরটি)$/.test(word.slice(nth.length))));
const nthOf = (word) => {
  if (isOneOf(LAST, word)) return -1;
  const nth = NTH.findIndex((words) => isOneOf(words, word));
  return nth >= 0 ? nth : null;
};
/** "প্রথমটা খোলো", "৩ নম্বর", "২ নম্বরটা", "the second one", "the last one": which line, counted from 0, -1 for the last; null when none was meant. */
export function ordinalSaid(text) {
  const words = saidWords(text);
  let nth = null;
  const rest = [];
  words.forEach((word, i) => {
    const numbered = /^\d{1,2}$/.test(word) && (aLine(words[i + 1] || '') || aLine(words[i - 1] || ''));
    const found = numbered ? Number(word) - 1 : nthOf(word);
    if (found !== null && nth === null) nth = found; else rest.push(word);
  });
  if (nth === null || rest.some((word) => !aLine(word))) return null;
  return nth;
}

/* ---------- what a person wants done, when they do not say the button's own name ---------- */
/* "হয়ে গেছে, এটা রেখে দাও" is the Save button; "একটা নতুন রিমাইন্ডার দিতে চাই" is the Add button. Each entry: the words that say
   the wish, and what the button that grants it is called on a screen (English or Bangla, any screen). */
const INTENTS = [
  ['signup', ['create account', 'create an account', 'new account', 'sign up', 'register', 'no account', 'dont have an account', 'don t have an account', 'do not have an account', 'অ্যাকাউন্ট…খুল', 'অ্যাকাউন্ট…নাই',
    'অ্যাকাউন্ট…নেই', 'অ্যাকাউন্ট…ক্রিয়েট', 'অ্যাকাউন্ট…বানা', 'একাউন্ট…খুল', 'একাউন্ট…নাই', 'account…khul*', 'account…nai', 'account…nei', 'account…create'], /create account|sign up|register|অ্যাকাউন্ট খুলুন/i],
  ['save', ['save', 'keep', 'store', 'সেভ', 'সংরক্ষণ', 'রেখে দাও', 'রেখে দিন', 'রেখে দে', 'রেখে দিও', 'রেখে দেন', 'রাখো$', 'রাখুন', 'rekhe dao', 'rekhe den', 'rekhe dio'], /\bsave\b|সংরক্ষণ/i],
  ['delete', ['delete', 'clear', 'remove', 'erase', 'মুছ', 'ডিলিট', 'ক্লিয়ার', 'রিমুভ', 'muche', 'mucho', 'delete kor*'], /\b(?:delete|clear|remove)\b|মুছ/i],
  ['book', ['book', 'booking', 'appointment', 'বুক কর', 'বুকিং', 'সিরিয়াল', 'অ্যাপয়েন্টমেন্ট', 'serial', 'book kor*'], /\bbook\b|appointment|অ্যাপয়েন্টমেন্ট নিন|বুক/i],
  ['add', ['take a photo', 'take a picture', 'put a photo', 'ছবি তুল', 'ছবি দিব', 'ছবি দিতে', 'ছবি রাখ', 'তুলে রাখ', 'জমা রাখ', 'chobi tul*', 'chobi dib*', 'chobi rakh*', 'add', 'new', 'create', 'যোগ', 'অ্যাড', 'এড$', 'নতুন', 'বানাও', 'বানাব', 'আপলোড', 'upload', 'jog', 'notun', 'add kor*'], /\b(?:add|new|create)\b|যোগ|নতুন/i],
  ['directions', ['direction', 'directions', 'how do i get', 'how to get', 'how to go', 'way to', 'route', 'দিকনির্দেশনা', 'রাস্তা', 'কীভাবে যাব', 'কিভাবে যাব', 'কেমনে যাব', 'ডিরেকশন', 'kivabe jabo', 'kibhabe jabo',
    'kemne jabo'], /direction|দিকনির্দেশনা/i],
  ['done', ['done', 'finished', 'হয়ে গেছে', 'হয়ে গেসে', 'শেষ', 'সম্পন্ন', 'ডান$', 'hoye geche', 'hoye gese'], /\b(?:done|finish)\b|সম্পন্ন/i],
  ['continue', ['continue', 'proceed', 'go on', 'next', 'এগিয়ে', 'কন্টিনিউ', 'পরবর্তী', 'নেক্সট', 'সামনে', 'egiye'], /\b(?:continue|next)\b|এগিয়ে যান|পরবর্তী/i],
  ['edit', ['edit', 'এডিট', 'সম্পাদনা', 'বদলা', 'পরিবর্তন'], /\bedit\b|সম্পাদনা/i],
].map(([id, said, names]) => ({ id, said: hears(said), names }));

/** Every wish these words hold: ['save'], ['add'], ['done', 'save']; [] when none. */
export function intentsSaid(text) {
  const said = fold(text);
  const english = inEnglish(text);
  return INTENTS.filter((intent) => intent.said(said) || intent.said(english)).map((intent) => intent.id);
}

/**
 * The control that grants a wish, or null: { index, exact: false }. Of several ("Add document", "Add photo or file") the
 * one that shares most of the other words said; with none in common, the only one, or the first that is a plain button.
 */
export function controlFor(intent, controls, text) {
  const names = INTENTS.find((entry) => entry.id === intent)?.names;
  if (!names) return null;
  const said = saidWords(text);
  let best = null;
  const found = new Set(); // by name: a screen may have the same button twice, at the top and at the bottom
  controls.forEach((control, index) => {
    if (!control.names.some((name) => names.test(name))) return;
    found.add(control.names[0]);
    const shared = Math.max(...control.names.map((name) => { const words = contentWords(name); return said.filter((word) => words.some((part) => sameWord(word, part))).length; }));
    const score = shared * 10 + (control.kind === 'button' ? 1 : 0);
    if (!best || score > best.score) best = { index, score, shared };
  });
  if (!best) return null;
  return { index: best.index, exact: false, only: found.size === 1, shared: best.shared };
}

/* ---------- a box to write in ---------- */
/* Between a box's name and what goes into it: "নাম হলো রহিম", "name is Rahim", "রিমাইন্ডারের বক্সে নাপা", "the time is 9". */
const BEFORE_A_VALUE = new Set(['is', 'as', 'to', 'for', 'in', 'the', 'box', 'field', 'be', 'should', 'of', 'হলো', 'হল', 'হবে', 'হচ্ছে', 'লেখো', 'লিখো', 'লিখুন', 'লিখে', 'দাও', 'দিন', 'হিসেবে', 'এ', 'তে', 'টা', 'টি', 'বক্সে', 'বক্স',
  'ঘরে', 'ঘর', 'ফিল্ডে', 'জায়গায়', 'e', 'te', 'ta', 'hobe', 'holo'].map(fold));
/* After what goes into a box: the order to write it. "নাপা লিখে দাও", "মা টাইপ করো", "রাত ৯টা সেট করো". */
const AFTER_A_VALUE = new Set(['দাও', 'দিন', 'দিও', 'দেন', 'লেখো', 'লিখো', 'লিখুন', 'লিখে', 'লিখ', 'টাইপ', 'করো', 'করুন', 'কর', 'করে', 'বসাও', 'সেট', 'রাখো', 'ওটা', 'এটা', 'সেটা', 'প্লিজ', 'জন্য', 'please', 'put', 'write', 'type', 'enter',
  'set', 'it', 'there', 'in', 'the', 'box', 'field', 'as', 'dao', 'den', 'likho', 'likhe', 'koro', 'korun'].map(fold));
/* Before a value that comes ahead of the box's name: "Put Ma as the profile name", "Write Napa in the reminder box". */
const PUT = new Set(['put', 'write', 'type', 'enter', 'set', 'add', 'লেখো', 'লিখো', 'বসাও'].map(fold));
/* Between two boxes named in one sentence: "… নাপা আর টাইম রাত ৯টা", "… Napa and the time is 9". */
const AND = new Set(['and', 'আর', 'এবং', 'ও', 'ar', 'r'].map(fold));
/* After a box's name these are a command about something of the same name, not what to write: "রিমাইন্ডার যোগ করুন". */
const NOT_A_VALUE = new Set(['save', 'add', 'delete', 'remove', 'cancel', 'edit', 'close', 'open', 'new', 'যোগ', 'মুছ', 'মুছে', 'বাতিল', 'সংরক্ষণ', 'খোলো', 'দেখাও', 'নতুন', 'অ্যাড'].map(fold));
const LEAD_IN = new Set(['the', 'a', 'my', 'this', 'that', 'please', 'এই', 'ওই', 'আমার', 'এখানে'].map(fold));
const SEARCH_BOX = /search|find|খুঁজ|সার্চ/i;
/** Whether a box is one to search with, by its kind or its label. */
export const isSearch = (field) => field.type === 'search' || field.names.some((name) => SEARCH_BOX.test(name));
const DIN = fold('দিন');
const FOR = fold('জন্য');
const keyOf = (word) => contentWords(word, { keepAll: true })[0] || '';
/* "নাপার জন্য" names Napa: the ending that goes with "জন্য" is not part of the name. */
const forWhom = (words) => (words.length >= 2 && words.at(-1).key === FOR ? [...words.slice(0, -2), { ...words.at(-2), word: words.at(-2).word.replace(/(?:ের|র)$/, '') }] : words);
/** The words of a value without the order around them: "এ নাপা লিখে দাও" → "নাপা". */
function valueOf(words) {
  let rest = words;
  while (rest.length && BEFORE_A_VALUE.has(rest[0].key)) rest = rest.slice(1);
  // "দিন" is also "days" ("জ্বর তিন দিন"): it is an order only after another word of the order ("লিখে দিন").
  const isOrder = (words) => AFTER_A_VALUE.has(words.at(-1).key) && (words.at(-1).key !== DIN || (words.length > 1 && AFTER_A_VALUE.has(words.at(-2).key) && words.at(-2).key !== DIN));
  while (rest.length > 1 && isOrder(rest) && rest.at(-1).key !== FOR) rest = rest.slice(0, -1);
  rest = forWhom(rest);
  if (rest.length === 1 && AFTER_A_VALUE.has(rest[0].key)) return '';
  return rest.map(({ word }) => word.replace(/^[,;:।.]+|[,;:।.]+$/g, '')).filter(Boolean).join(' ');
}

/**
 * The boxes named in what was said, each with what to write in it: "নাম রহিম উদ্দিন" → [{ index, value }];
 * "রিমাইন্ডারে নাপা আর টাইম রাত ৯টা সেট করো" → two of them; "Put Ma as the profile name" → the value from before the name.
 * A box may be called by the last word of its label when no other box shares it ("name" for "Profile name").
 * The value is given as it was said, not folded. A name with nothing to write gives value ''. Null when no box was named.
 */
export function fieldsSaid(text, fields) {
  // The words are kept as they were said, capitals and all: only the comparison is folded.
  const spoken = String(text || '').normalize('NFC').trim().split(/\s+/).map((word) => ({ word, key: keyOf(word) })).filter(({ key }) => key);
  const labels = fields.map((field) => field.names.map((label) => contentWords(label, { keepAll: true })).filter((name) => name.length));
  const lastWords = labels.map((names) => names.map((name) => name.at(-1)));
  const sharedLast = (word, index) => lastWords.some((words, other) => other !== index && words.some((last) => sameWord(word, last)));
  /* The box named at one place in the sentence: its whole label, or the last word of it when that is this box alone. */
  const namedAt = (at) => {
    let best = null;
    labels.forEach((names, index) => {
      for (const name of names) {
        if (at + name.length <= spoken.length && name.every((part, i) => sameWord(spoken[at + i].key, part)) && (!best || name.length > best.length)) best = { index, length: name.length, whole: true };
      }
      if (!best && !isSearch(fields[index]) && names.some((name) => name.length > 1 && sameWord(spoken[at].key, name.at(-1))) && !sharedLast(spoken[at].key, index)) best = { index, length: 1, whole: false };
    });
    return best;
  };
  /* A box is named where a sentence begins, or after an order to write ("Put Ma as the profile name"), or after another
     box of the same sentence. Its label inside any other sentence is only a word of it: "save the reminder", "বাকি
     সিম্পটমসগুলো দেখবো". A search box is named only where the sentence begins. */
  const orderToWrite = spoken.length > 0 && PUT.has(spoken[0].key);
  const leadIn = (at) => spoken.slice(0, at).every(({ key }) => PUT.has(key) || BEFORE_A_VALUE.has(key) || LEAD_IN.has(key));
  const found = [];
  for (let at = 0; at < spoken.length; at += 1) {
    const named = namedAt(at);
    if (!named || found.some((one) => one.index === named.index)) continue;
    const search = isSearch(fields[named.index]);
    const allowed = at === 0 || (!search && (found.length > 0 || orderToWrite || leadIn(at))) || (!search && named.whole && orderToWrite);
    if (!allowed || (named.length === 1 && !named.whole && at !== 0 && !orderToWrite)) continue;
    found.push({ ...named, at }); at += named.length - 1;
  }
  if (!found.length) return null;
  const fills = found.map((box, i) => {
    const end = found[i + 1]?.at ?? spoken.length;
    let after = spoken.slice(box.at + box.length, end);
    while (after.length && (AND.has(after.at(-1).key) || ['the', 'a', 'an'].includes(after.at(-1).key))) after = after.slice(0, -1);
    return { index: box.index, at: box.at, words: after };
  });
  // "রিমাইন্ডার যোগ করুন" is a command about a thing of the same name, not something to write.
  if (fills.length === 1 && fills[0].at === 0 && fills[0].words.length && fills[0].words.every(({ key }) => NOT_A_VALUE.has(key) || AROUND.has(key))) return null;
  const out = fills.map(({ index, words }) => ({ index, value: valueOf(words) }));
  // The value came before the one box that was named: "Write Napa in the reminder box", "মা লেখো নামে".
  if (out.length === 1 && !out[0].value && fills[0].at > 0) {
    const before = spoken.slice(0, fills[0].at);
    if (PUT.has(before[0].key)) out[0].value = valueOf(before.slice(1));
  }
  return out;
}
/** The one box named at the start of what was said, and the rest as what to write. Null when none was, or when more than one was. */
export function fieldSaid(text, fields) {
  const found = fieldsSaid(text, fields);
  return found?.length === 1 ? found[0] : null;
}

/* "লেখো জ্বর আর কাশি", "type fever and cough", and the order at the end: "নাপা লেখো", "নাপা লিখে দাও". */
/* "লেখক" is what the recogniser has written for "লেখো". */
const WRITE_FIRST = /^(?:লেখো|লিখো|লিখুন|লিখে দাও|লিখে রাখো|লেখক|টাইপ করো|টাইপ|type|write|write down|note down|likho|likhe rakho)[,:]?\s+(.+)$/;
const WRITE_LAST = /^(.+?)\s+(?:লেখো|লিখো|লিখুন|লিখে দাও|লিখে দিন|লিখে রাখো|টাইপ করো|টাইপ করে দাও|likho|likhe dao|likhe rakho)$/;
/** The text of a "write …" command, as it was said; '' when it was not one. */
export function writeSaid(text) {
  const said = String(text || '').normalize('NFC').trim().replace(/[।.!]+$/, '');
  const first = said.match(new RegExp(WRITE_FIRST.source.normalize('NFC'), 'i'));
  if (first) return first[1].trim();
  return said.match(new RegExp(WRITE_LAST.source.normalize('NFC'), 'i'))?.[1].trim() || '';
}

const WRITTEN_IN = ['text', 'textarea', 'search'];
/**
 * The box a "write …" is meant for when none was named: the one that has the cursor (`focused`, its index), else the
 * only one, else the one for longer text when it is empty (what is dictated is a note more often than a title), else
 * the first empty one. Null when there is none.
 */
export function boxToWriteIn(fields, focused = -1) {
  const boxes = fields.filter((field) => WRITTEN_IN.includes(field.type) && !field.disabled);
  const empty = (field) => !field.el?.value;
  return (fields[focused] && boxes.includes(fields[focused]) ? fields[focused] : null) || (boxes.length === 1 ? boxes[0] : boxes.find((field) => field.type === 'textarea' && empty(field)) || boxes.find(empty)) || null;
}

/* ---------- what goes into a box, by its kind ---------- */
const AM = hears(['am', 'a m', 'morning', 'সকাল', 'ভোর', 'এ এম', 'এএম', 'shokal', 'sokal']);
const PM = hears(['pm', 'p m', 'afternoon', 'evening', 'night', 'noon', 'দুপুর', 'বিকেল', 'বিকাল', 'সন্ধ্যা', 'রাত', 'পি এম', 'পিএম', 'rat', 'raat', 'rate', 'dupur', 'bikel', 'shondha', 'sondha']);
const NIGHT = hears(['night', 'রাত', 'rat', 'raat', 'rate']);
const two = (n) => String(n).padStart(2, '0');

/** A time as it is said → 'HH:MM', or ''. "সকাল ৮টা", "সাড়ে আটটা", "রাত ৯টা ১৫", "8:30 pm", "six thirty". */
export function timeSaid(text) {
  const raw = fold(text);
  const numbers = timesAsShown(raw).match(/(?:^| )(\d{1,2})(?: (\d{2}))?(?= |$)/);
  if (!numbers) return '';
  let hour = Number(numbers[1]);
  const minute = Number(numbers[2] || 0);
  if (hour > 23 || minute > 59) return '';
  // The small hours are said with "রাত" too: "রাত ২টা" is two in the morning.
  if (PM(raw) && hour < 12 && !(NIGHT(raw) && hour <= 4)) hour += 12;
  if ((AM(raw) || NIGHT(raw)) && hour === 12) hour = 0;
  return `${two(hour)}:${two(minute)}`;
}

/* The words a time is said with, to tell them from the rest of a sentence: "সকাল আটটায় নাপা" is a time and "নাপা". */
const TIME_WORD = new Set(['am', 'pm', 'a', 'm', 'p', 'morning', 'afternoon', 'evening', 'night', 'noon', 'oclock', 'clock', 'o', 'at', 'in', 'the', 'সকাল', 'সকালে', 'ভোর', 'ভোরে', 'দুপুর', 'দুপুরে', 'বিকেল', 'বিকেলে', 'বিকাল', 'বিকালে',
  'সন্ধ্যা', 'সন্ধ্যায়', 'রাত', 'রাতে', 'সাড়ে', 'পৌনে', 'সোয়া', 'বাজে', 'পি', 'এম', 'এ', 'পিএম', 'এএম', 'ta', 'tay', 'tar', 'e', 'shokal', 'sokal', 'shokale', 'sokale', 'rat', 'raat', 'rate', 'dupur', 'dupure', 'bikel', 'bikele',
  'shondha', 'sondha', 'half', 'past', 'thirty', 'fifteen'].map(fold));
const ONE_THING = new Set(['একটা', 'একটি', 'ekta', 'ekti'].map(fold));
/** A time said inside a sentence: { value: 'HH:MM', rest } with `rest` the other words as they were said, or null when no time was said. */
export function timeIn(text) {
  const value = timeSaid(text);
  if (!value) return null;
  const words = String(text || '').normalize('NFC').trim().split(/\s+/);
  // "একটা" is one o'clock and also "a": "একটা নতুন রিমাইন্ডার" has no time in it. With a part of the day it is the hour.
  const hours = words.filter((word) => /\d|oclock/.test(numbersToDigits(timesAsShown(fold(word)))));
  if (hours.length === 1 && ONE_THING.has(fold(hours[0])) && !AM(fold(text)) && !PM(fold(text))) return null;
  const isTime = (word) => { const key = numbersToDigits(timesAsShown(fold(word))); return !key || /^[\d .:]+(?: oclock)?$/.test(key) || key.split(' ').every((part) => TIME_WORD.has(part) || /^\d+$/.test(part)); };
  return { value, rest: words.filter((word) => !isTime(word)).join(' ') };
}

const MONTHS = [['january', 'jan', 'জানুয়ারি'], ['february', 'feb', 'ফেব্রুয়ারি'], ['march', 'mar', 'মার্চ'], ['april', 'apr', 'এপ্রিল'], ['may', 'মে$'], ['june', 'jun', 'জুন'], ['july', 'jul', 'জুলাই'],
  ['august', 'aug', 'আগস্ট', 'অগাস্ট'], ['september', 'sep', 'sept', 'সেপ্টেম্বর'], ['october', 'oct', 'অক্টোবর'], ['november', 'nov', 'নভেম্বর'], ['december', 'dec', 'ডিসেম্বর']].map(hears);
/* "গত কাল" before "কাল": the same word is yesterday with "গত" and tomorrow without. */
const DAYS_FROM_TODAY = [[hears(['day after tomorrow', 'পরশু']), 2], [hears(['yesterday', 'গতকাল', 'গত কাল']), -1], [hears(['tomorrow', 'আগামীকাল', 'আগামী কাল', 'কাল$', 'কালকে']), 1], [hears(['today', 'আজ', 'আজকে']), 0]];
const asDate = (year, month, day) => {
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? `${year}-${two(month)}-${two(day)}` : '';
};

/** A date as it is said → 'YYYY-MM-DD', or ''. "আজ", "আগামীকাল", "২৮ ডিসেম্বর", "5 January 2027", "২০ তারিখ". `today`: the day it is said on. */
export function dateSaid(text, today = new Date()) {
  const said = numbersToDigits(fold(text));
  const named = DAYS_FROM_TODAY.find(([has]) => has(said));
  if (named) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + named[1]);
    return asDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
  }
  const year = Number(said.match(/(?:^| )(\d{4})(?= |$)/)?.[1]) || today.getFullYear();
  const day = Number(said.replace(/\d{4}/g, ' ').match(/(?:^| )(\d{1,2})(?= |$)/)?.[1]);
  if (!day) return '';
  const month = MONTHS.findIndex((has) => has(said));
  return asDate(year, month >= 0 ? month + 1 : today.getMonth() + 1, day);
}

/* What is never taken by voice: easy to mishear, and one that is wrong but looks right is worse than none. */
const TYPED_ONLY = new Set(['email', 'tel', 'password']);

/**
 * What was said, as the value this kind of box takes: { value } to write, with `shown` for a choice's own words,
 * or { why } when it cannot be written: 'typed' (an email, a phone number, a password), 'time', 'date', 'number', 'choice'.
 */
export function valueFor(field, said, today = new Date()) {
  if (TYPED_ONLY.has(field.type)) return { why: 'typed' };
  if (field.type === 'time') { const value = timeSaid(said); return value ? { value } : { why: 'time' }; }
  if (field.type === 'date') { const value = dateSaid(said, today); return value ? { value } : { why: 'date' }; }
  if (field.type === 'number') { const value = numbersToDigits(fold(said)).match(/\d+(?:\.\d+)?/)?.[0]; return value ? { value } : { why: 'number' }; }
  if (field.type === 'select') {
    const found = controlSaid(said, field.options);
    return found ? { value: field.options[found.index].value, shown: field.options[found.index].names[0] } : { why: 'choice' };
  }
  return { value: said.trim() };
}

/* ---------- what a tap would do ---------- */
/* Like a person asked to tap for someone else, the app asks first before these: they delete, send or end something. */
const CONSEQUENTIAL = hears(['delete', 'remove', 'clear', 'sign out', 'log out', 'decline', 'reset', 'send', 'submit', 'confirm', 'মুছ', 'ডিলিট', 'সরান', 'সরিয়ে', 'প্রত্যাখ্যান', 'সাইন আউট',
  'লগ আউট', 'পাঠান', 'জমা', 'নিশ্চিত']);
const CANCEL = hears(['cancel', 'বাতিল']);
/** Whether to ask before tapping a button of this name. "Cancel" alone only closes something; "Cancel visit" ends a visit. */
export function isConsequential(name) {
  const said = fold(name);
  return CONSEQUENTIAL(said) || (CANCEL(said) && said.split(' ').length > 1);
}
/* These need a finger: a browser opens a file chooser, a download or a share sheet only for a real tap. */
const NEEDS_A_FINGER = hears(['upload', 'photo', 'file', 'download', 'share', 'print', 'pdf', 'আপলোড', 'ছবি', 'ফাইল', 'ডাউনলোড', 'শেয়ার', 'প্রিন্ট', 'পিডিএফ']);
export const needsAFinger = (name) => NEEDS_A_FINGER(fold(name));
