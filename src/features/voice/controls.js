/* Anything on the screen, by voice: a button or a row by its name, a switch on or off, a box to write in by its
   label, the first or the third of a list. This is what makes voice work on every screen without a screen being
   written for it: the person says what they see, the way they would tell someone else to tap it.

   Plain data in and out (screen.js reads the page), so that every rule here is tested without a browser.
   A control is { names, kind, row }: its name as shown and in the other language, 'button' | 'link' | 'switch' |
   'check', and whether it is a line of a list. A box is { names, type, options }. */
import bangla from '../../i18n/bangla.js';
import { NUMBER_WORDS, consonants, fold, hears, numbersToDigits } from './words.js';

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
  'চলো', 'চলুন', 'নাও', 'নিন', 'বেছে', 'সিলেক্ট', 'নির্বাচন', 'বাটন', 'বাটনে', 'বোতাম', 'বোতামে', 'এ', 'তে', 'টা', 'টি', 'এটা', 'ওটা', 'এই', 'ওই', 'আমি', 'আমাকে', 'একটু', 'প্লিজ', 'তো', 'চাই', 'পেজ',
  'পেজে', 'পাতা', 'পাতায়', 'স্ক্রিন', 'স্ক্রিনে', 'অপশন', 'অপশনে', 'chapo', 'chapun', 'koro', 'korun', 'kholo', 'khulo', 'dekhao', 'jao', 'dao', 'e', 'te', 'ta'].map(fold));
/* English words as Bangla speakers say them and the recogniser writes them: "সেভ করো" is the Save button. */
const SAID_AS = new Map(Object.entries({
  মাই: 'my', নিউ: 'new', সেভ: 'save', সেট: 'set', অ্যাড: 'add', এড: 'add', ডিলিট: 'delete', রিমুভ: 'remove', ক্যানসেল: 'cancel', ক্যান্সেল: 'cancel', এডিট: 'edit', ক্লোজ: 'close', ব্যাক: 'back', নেক্সট: 'next',
  প্রিভিয়াস: 'previous', সার্চ: 'search', শেয়ার: 'share', ডাউনলোড: 'download', কনফার্ম: 'confirm', বুক: 'book', বুকিং: 'booking', লগইন: 'login', সাইন: 'sign', ইন: 'in', আউট: 'out',
  আপ: 'up', প্রোফাইল: 'profile', সেটিংস: 'setting', সেটিং: 'setting', রিমাইন্ডার: 'reminder', রিপোর্ট: 'report', হিস্ট্রি: 'history', ফ্যামিলি: 'family', ডকুমেন্ট: 'document',
  জার্নাল: 'journal', ম্যাপ: 'map', লিস্ট: 'list', কল: 'call', হোম: 'home', ডান: 'done', কন্টিনিউ: 'continue', ওকে: 'ok', সাবমিট: 'submit', আপলোড: 'upload', ফটো: 'photo', নোট: 'note',
  টাইটেল: 'title', নেম: 'name', জুম: 'zoom', অল: 'all', ভিউ: 'view', ট্রাই: 'try', এগেইন: 'again', টাইম: 'time', ডেট: 'date', টাইপ: 'type', স্ট্যাটাস: 'status', ল্যাঙ্গুয়েজ: 'language',
  ভয়েস: 'voice', অ্যালার্ট: 'alert', নোটিফিকেশন: 'notification', প্রাইভেসি: 'privacy', পাসওয়ার্ড: 'password', অ্যাকাউন্ট: 'account', অ্যাপয়েন্টমেন্ট: 'appointment', ফলো: 'follow',
  হেলথ: 'health', টুডে: 'today', ডক্টর: 'doctor', হসপিটাল: 'hospital', ক্লিনিক: 'clinic', ফার্স্ট: 'first', এইড: 'aid', লাইব্রেরি: 'library', অফলাইন: 'offline', চেকলিস্ট: 'checklist',
  প্ল্যান: 'plan', চেম্বার: 'chamber', পেশেন্ট: 'patient', শিডিউল: 'schedule', রিকোয়েস্ট: 'request', ডিরেকশন: 'direction',
}).map(([said, english]) => [fold(said), english]));
/* Words that name the same button. "সেভ" is often heard as "সেট" ("সেট করো" was written for "সেভ করো"), and people
   say "set" for saving as well; "বুকিং" is heard as "বুকে". */
const ALIKE = [['save', 'set'], ['book', 'booking']];
const alike = (a, b) => ALIKE.some((words) => words.includes(a) && words.includes(b));
/* A part of the day said in Bangla is the AM or PM of an English screen: "সন্ধ্যা ছয়টা" finds "6:00 PM". Only against
   those two words: among themselves "দুপুর" and "রাত" stay different, as two lines of one list often are. */
const AM_OR_PM = new Map(Object.entries({ সকাল: 'am', ভোর: 'am', দুপুর: 'pm', বিকেল: 'pm', বিকাল: 'pm', সন্ধ্যা: 'pm', রাত: 'pm' }).map(([said, half]) => [fold(said), half]));
const one = (word) => (/^[a-z]{4,}s$/.test(word) && !word.endsWith('ss') ? word.slice(0, -1) : word); // "reminders" names the "Reminder" button too
/* Endings Bangla adds to a word, also to an English one: "হোমে", "রিপোর্টটা". Longest first. */
const ENDINGS = ['গুলো', 'টা', 'টি', 'তে', 'ের', 'ে', 'র'].map(fold);
/** A word the way it is compared: an English word in Bangla letters as that English word, a number without its leading zeros. */
function written(word) {
  if (/^\d+$/.test(word)) return String(Number(word)); // "00" in "6:00" and the "0" a recogniser writes
  if (SAID_AS.has(word)) return SAID_AS.get(word);
  const ending = ENDINGS.find((end) => word.length > end.length + 1 && word.endsWith(end) && SAID_AS.has(word.slice(0, -end.length)));
  return one(ending ? SAID_AS.get(word.slice(0, -ending.length)) : word);
}
const BANGLA = /[\u0980-\u09ff]/;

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
  if (AM_OR_PM.get(said) === name) return true;
  if (BANGLA.test(said) !== BANGLA.test(name)) {
    const sound = soundOf(said);
    return sound.length >= 2 && (sound === soundOf(name) || sound === soundOf(`${name}s`));
  }
  if (!BANGLA.test(name)) return false;
  return (said.startsWith(name) && said.length - name.length <= 3) || (said.length >= 3 && name.startsWith(said) && name.length - said.length <= 3);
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
  const said = contentWords(text);
  let best = null;
  controls.forEach((control, index) => {
    if (only && control.kind !== only) return;
    const score = bestFit(said, control.names);
    if (score > (best?.score ?? 0)) best = { index, score };
  });
  return best ? { index: best.index, exact: best.score === 3 } : null;
}

/* ---------- a switch, on or off ---------- */
const ON = new Set(['on', 'enable', 'চালু', 'অন', 'chalu'].map(fold));
const OFF = new Set(['off', 'disable', 'বন্ধ', 'অফ', 'bondho'].map(fold));
/** "ভয়েস অ্যালার্ট বন্ধ করো", "quiet hours on": the switch that was named and the way to set it, or null. */
export function switchSaid(text, controls) {
  const words = contentWords(text, { keepAll: true });
  const on = words.some((word) => ON.has(word));
  if (on === words.some((word) => OFF.has(word))) return null;
  const name = words.filter((word) => !ON.has(word) && !OFF.has(word) && word !== 'turn').join(' ');
  const found = name ? controlSaid(name, controls, { only: 'switch' }) : null;
  return found ? { index: found.index, on } : null;
}

/* ---------- the first, the third, the last of a list ---------- */
const NTH = [['first', 'প্রথম', 'পয়লা'], ['second', 'দ্বিতীয়'], ['third', 'তৃতীয়'], ['fourth', 'চতুর্থ'], ['fifth', 'পঞ্চম']].map((words) => new Set(words.map(fold)));
const LAST = new Set(['last', 'শেষ'].map(fold));
/* What a line of a list may be called beside its number: "the first one", "দ্বিতীয় হাসপাতালটা". Anything else means
   another thing was asked for: "first aid" is not the first line. */
const A_LINE = ['one', 'item', 'row', 'result', 'entry', 'hospital', 'doctor', 'guide', 'place', 'number', 'no', 'নম্বর', 'নং', 'হাসপাতাল', 'ডাক্তার', 'গাইড', 'জায়গা', 'ফলাফল', 'রোগ', 'জন'].map(fold);
/* "প্রথমটা", "প্রথমের", "প্রথমেরটা": the word with the endings it is said with. */
const isOneOf = (words, word) => [...words].some((nth) => word === nth || (BANGLA.test(nth) && word.startsWith(nth) && /^(ের|টা|টি|েরটা|েরটি)$/.test(word.slice(nth.length))));
const nthOf = (word) => {
  if (isOneOf(LAST, word)) return -1;
  const nth = NTH.findIndex((words) => isOneOf(words, word));
  return nth >= 0 ? nth : null;
};
/** "প্রথমটা খোলো", "৩ নম্বর", "the last one": which line of the list, counted from 0, -1 for the last; null when none was meant. */
export function ordinalSaid(text) {
  const words = contentWords(text);
  let nth = null;
  const rest = [];
  words.forEach((word, i) => {
    const numbered = /^\d{1,2}$/.test(word) && (A_LINE.includes(words[i + 1]) || A_LINE.includes(words[i - 1]));
    const found = numbered ? Number(word) - 1 : nthOf(word);
    if (found !== null && nth === null) nth = found; else rest.push(word);
  });
  if (nth === null || rest.some((word) => !A_LINE.some((line) => sameWord(word, line)))) return null;
  return nth;
}

/* ---------- a box to write in ---------- */
/* Between a box's name and what goes into it: "নাম হলো রহিম", "name is Rahim". */
const BETWEEN = new Set(['is', 'as', 'to', 'হলো', 'হল', 'হবে', 'হচ্ছে', 'লেখো', 'লিখো', 'লিখুন', 'দাও', 'দিন', 'হিসেবে'].map(fold));
/* After a box's name these are a command about something of the same name, not what to write: "রিমাইন্ডার যোগ করুন". */
const NOT_A_VALUE = new Set(['save', 'add', 'delete', 'remove', 'cancel', 'edit', 'close', 'open', 'যোগ', 'মুছ', 'মুছে', 'বাতিল', 'সংরক্ষণ', 'খোলো', 'দেখাও'].map(fold));

/**
 * A box named at the start of what was said, and the rest as what to write: "নাম রহিম উদ্দিন" → { index, value }.
 * The value is given as it was said, not folded. A name with nothing after it gives value ''. Null when no box was named.
 */
export function fieldSaid(text, fields) {
  // The words are kept as they were said, capitals and all: only the comparison is folded.
  const spoken = String(text || '').normalize('NFC').trim().split(/\s+/).map((word) => ({ word, key: contentWords(word, { keepAll: true })[0] || '' })).filter(({ key }) => key);
  let best = null;
  fields.forEach((field, index) => {
    for (const label of field.names) {
      const name = contentWords(label, { keepAll: true });
      if (!name.length || name.length > spoken.length || !name.every((part, i) => sameWord(spoken[i].key, part))) continue;
      if (!best || name.length > best.length) best = { index, length: name.length };
    }
  });
  if (!best) return null;
  let rest = spoken.slice(best.length);
  while (rest.length && BETWEEN.has(rest[0].key)) rest = rest.slice(1);
  if (rest.length && rest.every(({ key }) => NOT_A_VALUE.has(key) || AROUND.has(key))) return null;
  return { index: best.index, value: rest.map(({ word }) => word).join(' ') };
}

/* "লেখো জ্বর আর কাশি", "type fever and cough": what follows is written into the box that is waiting. */
/* "লেখক" is what the recogniser has written for "লেখো". */
const WRITE = /^(?:লেখো|লিখো|লিখুন|লিখে দাও|লেখক|টাইপ করো|টাইপ|type|write|likho)\s+(.+)$/;
/** The text of a "write …" command, as it was said; '' when it was not one. */
export const writeSaid = (text) => String(text || '').normalize('NFC').trim().match(new RegExp(WRITE.source.normalize('NFC'), 'i'))?.[1] || '';

/* ---------- what goes into a box, by its kind ---------- */
const AM = hears(['am', 'a m', 'morning', 'সকাল', 'ভোর']);
const PM = hears(['pm', 'p m', 'afternoon', 'evening', 'night', 'noon', 'দুপুর', 'বিকেল', 'বিকাল', 'সন্ধ্যা', 'রাত']);
const NIGHT = hears(['night', 'রাত']);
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
