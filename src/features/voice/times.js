/* Times and dates as people say them. Plain helpers, no React.
   One hour with its part of the day ("রাত ৯টা"), and a whole sentence of them: "সকাল আটটায় আর রাত নয়টায়", "দিনে তিনবার",
   "৮ ঘণ্টা পর পর", "আটটায় না, নয়টায়". */
import { digits, fold, hears, NUMBER_WORDS, numbersToDigits } from './words.js';

/* A time as it is said, written the way a label writes it: "ছয়টা" → "6 00", "সাড়ে ছয়টা" → "6 30", "6 pm" → "6 00 pm". */
/* With every ending an hour is said with: "৯টায়ও" was once taken for a night without an hour, and a reminder set for eight. */
const O_CLOCK = new RegExp('(\\S+?)(টায়ও|টায়ই|টায়|টাতেও|টাতেই|টাতে|টারও|টার|টাও|টাই|টা|টেও|টে)(?= |$)'.normalize('NFC'), 'g');
const PART_OF_HOUR = { 5: '30', 25: '15', 75: '45' };
export function timesAsShown(folded) {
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

/* ---------- one time ---------- */
const two = (n) => String(n).padStart(2, '0');
/* The parts of the day: the words for them, which half of the clock they mean, and the time that is offered when a part was
   said without an hour. Morning, afternoon and night are the times of the medicine reminder sheet. */
const PARTS = [
  { id: 'dawn', half: 'am', at: '06:00', words: ['ভোর', 'ফজর', 'dawn', 'vor', 'bhor', 'fojor'] },
  { id: 'morning', half: 'am', at: '08:00', words: ['সকাল', 'বিয়ান', 'morning', 'mornings', 'মর্নিং', 'shokal', 'sokal'] },
  { id: 'noon', half: 'noon', at: '14:00', words: ['দুপুর', 'noon', 'dupur'] },
  { id: 'afternoon', half: 'pm', at: '17:00', words: ['বিকেল', 'বিকাল', 'afternoon', 'আফটারনুন', 'bikel', 'bikal'] },
  { id: 'evening', half: 'pm', at: '18:00', words: ['সন্ধ্যা', 'সন্ধা', 'ইভিনিং', 'মাগরিব', 'evening', 'evenings', 'shondha', 'sondha', 'sondhya', 'shondhya'] },
  { id: 'night', half: 'night', at: '20:00', words: ['রাত', 'রাইত', 'নাইট', 'এশা', 'night', 'nights', 'tonight', 'rat', 'raat'] },
  { id: 'am', half: 'am', words: ['am', 'এএম', 'এ এম', 'a m'] },
  { id: 'pm', half: 'pm', words: ['pm', 'পিএম', 'পি এম', 'p m'] },
];
/* A Bangla word for a part of the day takes endings: "রাতে", "সকালের", "রাতেও", "সকালবেলা"; typed in English letters: "rate", "sokaler", "rateo". */
const PART_ENDING = `(?:${['ে', 'ের', 'ও', 'েও', 'েই', 'বেলা', 'বেলায়', 'বেলাও', 'য়', 'র', 'টায়'].map(fold).join('|')}|e|er|eo|ei|bela|belay)?`;
const PART_OF_WORD = PARTS.map((part) => ({ ...part, is: new RegExp(`^(?:${part.words.filter((word) => !word.includes(' ')).map(fold).join('|')})${part.at ? PART_ENDING : ''}$`), bare: new RegExp(`^(?:${part.words.map(fold).join('|')})$`) }));
const partOf = (word) => PART_OF_WORD.find((part) => part.is.test(word)) || null;
/* "before sleeping": the last thing of the day. */
const BEFORE_SLEEP = new RegExp(`(?:^| )(?:${['ঘুমানোর আগে', 'ঘুমের আগে', 'ঘুমাইতে যাওয়ার আগে', 'ঘুমাতে যাওয়ার আগে', 'শোয়ার আগে', 'শোবার আগে', 'before bed', 'before sleep', 'before sleeping', 'before i sleep', 'before going to bed', 'before going to sleep', 'at bedtime', 'bedtime', 'ghumanor age', 'ghumer age', 'shoar age', 'shobar age'].map(fold).join('|')})(?= |$)`);

const clock = (hour, minute, half) => {
  let h = hour;
  if (half === 'pm' && h < 12) h += 12;
  else if (half === 'night') { if (h === 12) h = 0; else if (h > 4 && h < 12) h += 12; } // "রাত ২টা" is two in the morning
  else if (half === 'noon' && h < 10) h += 12; // "দুপুর ১২টা", "দুপুর ২টা"
  else if (half === 'am' && h === 12) h = 0;
  return `${two(h % 24)}:${two(minute)}`;
};

/* ---------- the times of a sentence ---------- */
/* What a number counts when it is no hour: "৫ দিন", "500 mg", "২ চামচ", "৭ দশমিক ৮". */
const UNIT = new RegExp(`^(?:${['দিন', 'সপ্তাহ', 'হপ্তা', 'মাস', 'বছর', 'বার', 'বেলা', 'এমজি', 'মিলি', 'মিগ্রা', 'মাইক্রো', 'গ্রাম', 'এমএল', 'এম এল', 'চামচ', 'চা', 'ঘণ্টা', 'ঘন্টা', 'মিনিট', 'বড়ি', 'ট্যাবলেট', 'ক্যাপসুল', 'পিস', 'ফোঁটা', 'ড্রপ', 'নম্বর', 'নাম্বার', 'টাকা', 'দশমিক', 'পয়েন্ট', 'ডিগ্রি', 'পাফ', 'করে', 'জন', 'কেজি'].map(fold).join('|')}|(?:mg|ml|mcg|gm|g|iu|days?|weeks?|months?|years?|din|soptaho|bar|bela|mash|bochor|bosor|times|hours?|hrs?|ghonta|minutes?|mins?|min|tablets?|pills?|capsules?|spoons?|puffs?|drops?|taka|point|degrees?|percent|number|no|kg|kore)$)`);
/* "২টা করে খাই" is two each time, and "৯টা করে দাও" makes it nine o'clock. */
const GIVE = ['দাও', 'দেন', 'দিও', 'দিন', 'দিয়েন', 'দিবেন', 'দিস', 'দে', 'রাখো', 'রাখেন', 'dao', 'den', 'dio', 'din', 'diyo', 'diben', 'rakho', 'rakhen'].map(fold);
const EACH = new Set(['করে', 'kore'].map(fold));
const isUnit = (words, i) => UNIT.test(words[i] || '') && !(EACH.has(words[i]) && GIVE.includes(words[i + 1]));
/* "২টা নাপা রাত ৯টায়": two of them, and not two o'clock. */
const COUNTED = new RegExp(`(^| )(\\S+?)(টা|টি|টে| ta|ta|ti) (?=(?:(?:${fold('করে')}|kore)(?! (?:${GIVE.join('|')})(?= |$))|${['নাপা', 'ওষুধ', 'ঔষধ', 'অষুধ', 'বড়ি', 'ট্যাবলেট', 'ট্যাব', 'ক্যাপসুল', 'পিল', 'সিরাপ', 'ইনজেকশন'].map(fold).join('|')}|napa|tablet|tablets|pill|pills|capsule|capsules|oshudh|osudh|oshud|osud|bori))`, 'g');
const TYPED_HOUR = /(^| )(\S+) (\d{1,2}) ?(?:ta|tay|tar|tayo|tao|tai|tate|tateo)(?= |$)/g;
/* Words between two hours that take the first one back: "আটটায় না, নয়টায়", "8, sorry, 9". */
const TAKEN_BACK = new Set(['না', 'নাহ', 'নয়', 'নহে', 'সরি', 'ভুল', 'বদলে', 'বাদ', 'থুক্কু', 'মানে', 'না না', 'na', 'nah', 'no', 'not', 'nope', 'sorry', 'instead', 'rather', 'wrong', 'mean', 'mane', 'vul', 'bhul', 'bodole', 'thukku', 'bad'].map(fold));
const NOT = new Set(['না', 'নাহ', 'নয়', 'na', 'no', 'not', 'nah'].map(fold));
const JOINS = new Set(['আর', 'ও', 'এবং', 'বা', 'অথবা', 'and', 'or', 'ar', 'o', 'ebong', 'then', 'plus', 'সাথে'].map(fold));
const UNTIL = new Set(['থেকে', 'হতে', 'পর্যন্ত', 'অবধি', 'টু', 'to', 'till', 'until', 'untill', 'theke', 'thaika', 'porjonto', 'obdhi'].map(fold));
const HOURS = ['ঘণ্টা', 'ঘন্টা', 'ঘণ্টায়', 'ঘন্টায়', 'ঘণ্টার', 'ঘন্টার', 'আওয়ার', 'আওয়ার্স'].map(fold).join('|') + '|ghonta|ghontay|ghontar|hours?|hrs?';
const EVERY = `(?:every|each|${fold('প্রতি')}|proti)`;
const AGAIN_AND_AGAIN = `(?:${['পর পর', 'পরপর', 'অন্তর অন্তর', 'অন্তর'].map(fold).join('|')}|por por|porpor|ontor ontor|ontor)`;
const EVERY_SO_MANY_HOURS = new RegExp(`(?:^| )(?:${EVERY} (\\d{1,2}) ?(?:${HOURS})(?: ${AGAIN_AND_AGAIN})?|(\\d{1,2}) ?(?:${HOURS}) ${AGAIN_AND_AGAIN}|(\\d{1,2}) ?hourly)(?= |$)`);
const TYPED = { ek: 1, dui: 2, tin: 3, char: 4 };
const DAILY = `(?:${['দিনে', 'দৈনিক', 'প্রতিদিন', 'রোজ', 'ডেইলি'].map(fold).join('|')}|dine|doinik|protidin|roj|daily)`;
const SO_MANY_TIMES = new RegExp(`(?:^| )(?:${DAILY} )?(\\d|ek|dui|tin|char) ?(?:${['বার', 'বেলা', 'বেলায়', 'বেলাই', 'টাইম'].map(fold).join('|')}|bar|bela|times?)(?: (?:a |per |in a )?(?:day|daily)| ${DAILY})?(?= |$)|(?:^| )(once|twice|thrice)(?: (?:a |per )?(?:day|daily))?(?= |$)`);
const WORD_COUNT = { once: 1, twice: 2, thrice: 3 };
const JOINED_COUNT = new RegExp(`(^| )(\\S+?)(${['বার', 'বেলা', 'বেলায়'].map(fold).join('|')}|bar|bela)(?= |$)`, 'g');
/* The times for "so many times a day", as a doctor's 1+1+1 is taken: morning, noon, night. */
const SPREAD = { 2: ['08:00', '20:00'], 3: ['08:00', '14:00', '20:00'], 4: ['08:00', '12:00', '16:00', '20:00'] };
/** The usual times for so many times a day, or [] when there are none for that number. */
export const timesADay = (count) => SPREAD[count] || (count === 1 ? ['08:00'] : []);
const DOSE_PATTERN = /(^|[^\d.])(\d|½)\s*[+＋\-–—]\s*(\d|½)\s*[+＋\-–—]\s*(\d|½)(?:\s*[+＋\-–—]\s*(\d|½))?(?![\d.])/;
/** The times written as "1+0+1": morning, noon and night, where there is something to take. [] when the text has none. */
export function timesOfDose(text) {
  const found = digits(String(text || '')).match(DOSE_PATTERN);
  if (!found) return [];
  const taken = found.slice(2).filter((part) => part !== undefined);
  const slots = taken.length === 4 ? SPREAD[4] : SPREAD[3];
  return slots.filter((slot, i) => taken[i] !== '0');
}

/* Words that only frame a time and belong to no name: "at", "বাজে", "রোজ". */
const FRAME = new Set(['a', 'm', 'p', 'oclock', 'clock', 'o', 'at', 'in', 'the', 'half', 'past', 'thirty', 'fifteen', 'every', 'each', 'day', 'days', 'daily', 'everyday', 'around', 'about', 'from', 'till', 'until', 'by', 'সাড়ে', 'পৌনে', 'সোয়া', 'বাজে', 'বাজলে', 'বাজার', 'দিকে', 'সময়', 'সময়ে', 'টাইম', 'টাইমে', 'পি', 'এম', 'এ',
  'রোজ', 'রোজা', 'প্রতিদিন', 'প্রতি', 'দৈনিক', 'ডেইলি', 'দিনে', 'দিনের', 'থেকে', 'পর্যন্ত', 'আজ', 'আজকে', 'কাল', 'কালকে', 'আগামীকাল', 'ta', 'tay', 'tar', 'e', 'roj', 'protidin', 'proti', 'dine', 'doinik', 'theke', 'porjonto', 'somoy', 'shomoy', 'time', 'baje', 'dike', 'aj', 'ajke', 'kal', 'kalke', 'tomorrow', 'today', 'tonight', 'sharp',
  'সাড়ে', 'sare', 'share', 'poune', 'soya'].map(fold));
const DAY_OF_THE_WEEK = new RegExp(`^(?:${['শনিবার', 'রবিবার', 'রোববার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'সানডে', 'মানডে', 'টিউসডে', 'ওয়েডনেসডে', 'থার্সডে', 'ফ্রাইডে', 'স্যাটারডে'].map(fold).join('|')}|sundays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|(?:shoni|soni|robi|som|shom|mongol|budh|brihospoti|brihoshpoti|shukro|sukro)bar)(?:${['ে', 'ের', 'েও'].map(fold).join('|')}|e|er)?$`);
const ONE_THING = new Set(['একটা', 'একটি', 'ekta', 'ekti'].map(fold));

/**
 * Every time said in a sentence: { times: ['08:00', '21:00'], runs, rest, offered, range }, or null when none was said.
 * `rest` is what else was said, `runs` the same in the pieces the times cut it into. `offered`: a part of the day or a number of
 * times was said without an hour, so the times are the usual ones and have to be shown before they are used. `range`: "from … to …".
 */
/** The usual hour of a part of the day, by its word: "ফজর" → '06:00'; '' for any other word. */
export const hourOfPart = (word) => partOf(fold(word))?.at || '';
export function timesIn(text) {
  const spoken = String(text || '').normalize('NFC').replace(/[,;।|]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  const dose = timesOfDose(text);
  const withoutDose = dose.length ? digits(spoken.join(' ')).replace(DOSE_PATTERN, '$1 ') : spoken.join(' ');
  // "একটা" is one o'clock only right after a part of the day: "দুপুর একটা"; "রাতে একটা বড়ি" is one pill.
  const plain = fold(withoutDose).split(' ').filter((word, i, all) => !(ONE_THING.has(word) && !PART_OF_WORD.some((part) => part.bare.test(all[i - 1] || '')))).join(' ')
    .replace(JOINED_COUNT, (whole, lead, count, unit) => (NUMBER_WORDS.has(count) || /^\d$/.test(count) || TYPED[count] ? `${lead}${count} ${unit}` : whole))
    .replace(COUNTED, (whole, lead, count) => (NUMBER_WORDS.has(count) || /^\d+$/.test(count) || TYPED[count] ? lead : whole));
  // "rat 10 ta": typed as two words, and an hour only right after a part of the day.
  let shown = timesAsShown(plain.replace(TYPED_HOUR, (whole, lead, part, hour) => (partOf(part) ? `${lead}${part} ${hour} oclock` : whole)));
  // How often: "every 8 hours", "three times a day".
  const every = shown.match(EVERY_SO_MANY_HOURS);
  if (every) shown = shown.replace(EVERY_SO_MANY_HOURS, ' ');
  const often = shown.match(SO_MANY_TIMES);
  if (often) shown = shown.replace(SO_MANY_TIMES, ' ');
  const count = often ? Number(often[1]) || TYPED[often[1]] || WORD_COUNT[often[2]] || 0 : 0;

  // The hours and the parts of the day, each with its place in the sentence.
  const tokens = shown.replace(/(^| )a m(?= |$)/g, '$1am').replace(/(^| )p m(?= |$)/g, '$1pm').replace(new RegExp(`(^| )${fold('পি এম')}(?= |$)`, 'g'), '$1pm').replace(new RegExp(`(^| )${fold('এ এম')}(?= |$)`, 'g'), '$1am').split(' ').filter(Boolean);
  const hours = [];
  const parts = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const part = partOf(tokens[i]);
    if (part) { parts.push({ ...part, i }); continue; }
    if (!/^\d{1,2}$/.test(tokens[i]) || Number(tokens[i]) > 23) continue;
    const minutes = /^\d{2}$/.test(tokens[i + 1] || '') && Number(tokens[i + 1]) < 60 ? Number(tokens[i + 1]) : null;
    const end = minutes === null ? i : i + 1;
    const next = tokens[end + 1] || '';
    if (isUnit(tokens, end + 1) && !(minutes !== null && /^(?:min|mins|minutes?|মিনিট)/.test(next))) { i = end; continue; }
    hours.push({ hour: Number(tokens[i]), minute: minutes ?? 0, from: i, to: end });
    i = end;
  }

  // Each hour with its own part of the day: the one before it ("রাত ৯টা"), else the one right after it ("9 at night"), else its neighbour's.
  const used = new Set();
  hours.forEach((hour, n) => {
    const since = hours[n - 1]?.to ?? -1;
    const before = parts.filter((part) => part.i > since && part.i < hour.from && !used.has(part.i)).at(-1);
    const after = parts.find((part) => part.i > hour.to && part.i <= hour.to + 3 && part.i < (hours[n + 1]?.from ?? Infinity) && !tokens.slice(hour.to + 1, part.i).some((word) => JOINS.has(word) || TAKEN_BACK.has(word)));
    const own = before || after;
    if (!own) return;
    used.add(own.i);
    Object.assign(hour, { half: own.half, said: own === after ? 'after' : 'before' });
  });
  const asleep = BEFORE_SLEEP.test(shown);
  hours.forEach((hour, n) => {
    if (hour.half) return;
    const last = hours[n - 1];
    const next = hours[n + 1];
    if (last?.half) hour.half = last.half === 'am' && hour.hour <= last.hour ? 'pm' : last.half; // "সকাল ৮টা আর ২টা"
    else if (next?.said === 'after') hour.half = next.half; // "8 and 10 pm"
    else if (asleep) hour.half = 'night';
  });

  // Taken back: "আটটায় না, নয়টায়"; "নয়টায় দাও, আটটায় না"; "not at 8 but at 9".
  const kept = hours.filter((hour, n) => {
    const next = hours[n + 1];
    if (next && tokens.slice(hour.to + 1, Math.min(next.from, hour.to + 4)).some((word) => TAKEN_BACK.has(word))) return false;
    if (!next && n > 0 && NOT.has(tokens[hour.to + 1])) return false;
    return !(n === 0 && next && tokens.slice(Math.max(0, hour.from - 2), hour.from).includes('not'));
  });
  const range = kept.length === 2 && tokens.slice(kept[0].to + 1, kept[1].from).some((word) => UNTIL.has(word));

  let times = kept.map((hour) => clock(hour.hour, hour.minute, hour.half));
  let offered = false;
  if (every) {
    const step = Number(every[1] || every[2] || every[3]);
    if (step >= 2 && step <= 24) {
      const [h, m] = (times[0] || '08:00').split(':').map(Number);
      offered = !times.length;
      times = Array.from({ length: Math.floor(24 / step) }, (x, n) => `${two((h + n * step) % 24)}:${two(m)}`);
    }
  } else if (!times.length && dose.length) { times = dose; offered = true; } else if (times.length < 2) {
    // A part of the day without an hour. Beside an hour it counts when it is joined to it: "সকাল আটটায় আর রাতে".
    const free = parts.filter((part) => part.at && !used.has(part.i) && (!times.length || JOINS.has(tokens[part.i - 1]) || (kept[0] && part.i > kept[0].to && /(?:ও|eo)$/.test(tokens[part.i]))));
    const more = [...new Set(free.map((part) => (part.id === 'night' && asleep ? '22:00' : part.at)))];
    if (!more.length && !times.length && asleep) more.push('22:00');
    if (count > times.length + more.length && SPREAD[count] && !times.length) { times = SPREAD[count]; offered = true; } else if (more.length) { times = [...times, ...more]; offered = true; }
  }
  times = [...new Set(times)];
  if (!times.length) return null;

  // What else was said. A number that is no hour stays ("Napa 500"), and so does a count.
  const runs = [[]];
  const order = []; // the pieces and the times as they followed each other: [['কমেট'], 'time', ['আর'], 'time']
  const cut = () => { if (runs.at(-1).length) { order.push(runs.at(-1)); runs.push([]); } };
  const keys = spoken.map((word) => fold(word));
  spoken.forEach((word, i) => {
    const key = keys[i];
    if (!key) return;
    const asTime = numbersToDigits(timesAsShown(key));
    const isNumber = /^\d+(?: \d+)*(?: oclock)?$/.test(asTime);
    const ofATime = isNumber ? !(Number(asTime.split(' ')[0]) > 23 && !/^\d{1,2}$/.test(asTime)) && !isUnit(keys, i + 1) && !(ONE_THING.has(key) && !PART_OF_WORD.some((part) => part.bare.test(keys[i - 1] || ''))) : false;
    const counts = (often || every) && (new RegExp(`^(?:${HOURS}|hourly|times?|twice|thrice|once|bar|bela|por|porpor|ontor|${['বার', 'বেলা', 'বেলায়', 'পর', 'পরপর', 'অন্তর'].map(fold).join('|')})$`).test(key) || JOINED_COUNT.test(` ${key}`) || (/^(?:\d|ek|dui|tin|char)$/.test(asTime) && UNIT.test(keys[i + 1] || '')));
    JOINED_COUNT.lastIndex = 0;
    if ((dose.length && DOSE_PATTERN.test(digits(word))) || ofATime || counts || partOf(key) || FRAME.has(key) || DAY_OF_THE_WEEK.test(key)) {
      cut();
      if ((ofATime || partOf(key)) && order.at(-1) !== 'time') order.push('time');
    } else runs.at(-1).push(word);
  });
  cut();
  const pieces = runs.filter((run) => run.length);
  return { times, runs: pieces, rest: pieces.flat().join(' '), order, offered, range };
}

/* "Rat 8 tay duty, tar age 7 tar dike …", "আমার তো মর্নিং ডিউটি, বিকালে কোনো স্লট নাই": when somebody works is no time for the medicine or the visit. */
const DAY_PART = '(?:ভোর|সকাল|বিয়ান|মর্নিং|দুপুর|বিকাল|বিকেল|সন্ধ্যা|ইভিনিং|রাত|রাইত|নাইট|দিন|vor|bhor|sokal|shokal|morning|dupur|noon|bikal|bikel|afternoon|sondha|shondha|evening|rat|raat|night|din|day)(?:ে|ের|েরবেলা|বেলা|বেলায়|র|য়|e|er|bela)?';
const AN_HOUR = '(?:(?:সাড়ে|পৌনে|সোয়া|sare|poune|soya)\\s+)?(?:\\p{Nd}{1,2}(?:[:.]\\p{Nd}{2})?|এক|দুই|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়|দশ|এগারো|এগার|বারো|বার)\\s*(?:টার|টায়|টা|tar|tay|ta|am|pm|a\\.m\\.|p\\.m\\.)';
const WORK = '(?:ডিউটি|অফিস|ক্লাস|স্কুল|কলেজ|শিফট|মিটিং|duty|office|class|school|college|shift|meeting)';
const WORKS_THEN = new RegExp(`(^|[\\s,;।])(${DAY_PART})?\\s*(${AN_HOUR})?\\s*(?:থেকে\\s+|theke\\s+|আমার\\s+|amar\\s+|আবার\\s+)?${WORK}(?:টা|র|ে|তে|e|te|r|ta)?(?=[\\s,;।.]|$)(?!\\s*(?:থেকে|শেষে|শেষ|সেরে|theke|sheshe|shesh))`.normalize('NFC'), 'iu');
/** The sentence without the hours of somebody's work. A part of the day said with them holds for an hour that stands alone after it: "7 tar dike" is in the evening too. */
export function withoutWork(text) {
  const plain = String(text || '').normalize('NFC');
  const found = plain.match(WORKS_THEN);
  if (!found || (!found[2] && !found[3])) return plain;
  const rest = plain.replace(WORKS_THEN, ' ').replace(/\s+/g, ' ').replace(/^[\s,;।]+/, '').trim();
  const hours = timesIn(rest);
  if (!hours) return found[3] || !rest ? plain : rest;
  return found[2] && !hours.offered && !new RegExp(DAY_PART.normalize('NFC'), 'iu').test(rest) ? `${found[2]} ${rest}` : rest;
}

/** A time as it is said → 'HH:MM', or ''. "সকাল ৮টা", "সাড়ে আটটা", "রাত ৯টা ১৫", "8:30 pm", "six thirty". Of several, the first that was not taken back. */
export function timeSaid(text) {
  const found = timesIn(text);
  if (found && !found.offered) return found.times[0];
  // "একটা" is all that was said, or the box was named with it: then it is one o'clock after all.
  const alone = timesAsShown(fold(text)).match(/^(\d{1,2})(?: (\d{2}))?$/);
  return alone && Number(alone[1]) <= 23 && Number(alone[2] || 0) <= 59 ? `${two(Number(alone[1]))}:${two(Number(alone[2] || 0))}` : '';
}

/** A time said inside a sentence: { value: 'HH:MM', rest } with `rest` the other words as they were said, or null when no hour was said. */
export function timeIn(text) {
  const found = timesIn(text);
  return found && !found.offered ? { value: found.times[0], rest: found.rest } : null;
}

/* ---------- dates ---------- */
const MONTHS = [['january', 'jan', 'জানুয়ারি'], ['february', 'feb', 'ফেব্রুয়ারি'], ['march', 'mar', 'মার্চ'], ['april', 'apr', 'এপ্রিল'], ['may', 'মে$'], ['june', 'jun', 'জুন'], ['july', 'jul', 'জুলাই'],
  ['august', 'aug', 'আগস্ট', 'অগাস্ট'], ['september', 'sep', 'sept', 'সেপ্টেম্বর'], ['october', 'oct', 'অক্টোবর'], ['november', 'nov', 'নভেম্বর'], ['december', 'dec', 'ডিসেম্বর']].map(hears);
/* "গত কাল" before "কাল": the same word is yesterday with "গত" and tomorrow without. */
const DAYS_FROM_TODAY = [[hears(['day after tomorrow', 'পরশু', 'porshu', 'porsu']), 2], [hears(['yesterday', 'গতকাল', 'গত কাল', 'goto kal', 'gotokal']), -1], [hears(['tomorrow', 'আগামীকাল', 'আগামী কাল', 'কাল$', 'কালকে', 'agamikal', 'agami kal', 'kal', 'kalke']), 1], [hears(['today', 'আজ', 'আজকে', 'aj', 'ajke']), 0]];
/* Sunday first, as a calendar counts them. The English names also as they are said in Bangla. */
const WEEKDAYS = [['sunday', 'sundays', 'রবিবার', 'রোববার', 'রবি বার', 'সানডে', 'robibar', 'robbar'], ['monday', 'mondays', 'সোমবার', 'মানডে', 'মনডে', 'sombar', 'shombar'], ['tuesday', 'tuesdays', 'মঙ্গলবার', 'টিউজডে', 'টিউসডে', 'mongolbar'],
  ['wednesday', 'wednesdays', 'বুধবার', 'ওয়েডনেসডে', 'ওয়েনেসডে', 'budhbar'], ['thursday', 'thursdays', 'বৃহস্পতিবার', 'বৃহস্পতি', 'বিষ্যুদবার', 'বিস্যুদবার', 'বিষুদবার', 'বিশুদবার', 'বেস্পতিবার', 'থার্সডে', 'থার্সডেতে', 'brihospotibar', 'brihoshpotibar', 'bishudbar'], ['friday', 'fridays', 'শুক্রবার', 'শুক্কুরবার', 'শুক্কুর বার', 'শুকরবার', 'শুক্কুরবারে', 'জুম্মাবার', 'জুমার দিন', 'ফ্রাইডে', 'shukrobar', 'sukrobar', 'shukkurbar'],
  ['saturday', 'saturdays', 'শনিবার', 'স্যাটারডে', 'shonibar', 'sonibar']].map(hears);
/** The day of the week that was said (0 = Sunday), or -1. Of two of them the last: "বুধবার না, বৃহস্পতিবার". */
export function weekdaySaid(text) {
  const said = fold(text);
  const words = said.split(' ');
  for (let i = words.length - 1; i >= 0; i -= 1) {
    const day = WEEKDAYS.findIndex((has) => has(words.slice(i, i + 2).join(' ')));
    if (day >= 0) return day;
  }
  return -1;
}
const asDate = (year, month, day) => {
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? `${year}-${two(month)}-${two(day)}` : '';
};

/* "ডিসেম্বরের ১৯ না না ২০ তারিখে": the day after the "no" is the one that is meant; the month may stand before it. */
const PUT_RIGHT = new RegExp(`.* (?:${['না না', 'নাহ', 'সরি', 'থুক্কু', 'ভুল হইছে', 'ভুল হয়েছে'].map(fold).join('|')}|na na|no no|sorry|i mean|thukku) (?=.*(?:\\d|${['বার', 'কাল', 'আজ', 'পরশু', 'ডে'].map(fold).join('|')}|day|bar|kal|aj|porsu))`);
const putRight = (said) => said.replace(PUT_RIGHT, '');

/** The day from today on that was said by its distance alone ("কাল সকালে", "পরশু", "today"), as 'YYYY-MM-DD', or ''. */
export function dayAheadSaid(text, today = new Date()) {
  const days = DAYS_FROM_TODAY.find(([has]) => has(fold(text)))?.[1] ?? -1;
  if (days < 0) return '';
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  return asDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}
/** The part of the day that was said without an hour ('dawn' | 'morning' | 'noon' | 'afternoon' | 'evening' | 'night'), or ''. */
export function partOfDaySaid(text) {
  const found = timesIn(text);
  return found?.offered && found.times.length === 1 ? PARTS.find((part) => part.at === found.times[0])?.id || '' : '';
}

/** A date as it is said → 'YYYY-MM-DD', or ''. "আজ", "আগামীকাল", "২৮ ডিসেম্বর", "5 January 2027", "২০ তারিখ", "বৃহস্পতিবার" (the next one). `today`: the day it is said on. */
export function dateSaid(text, today = new Date()) {
  const said = numbersToDigits(fold(text));
  const inDays = (days) => { const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days); return asDate(date.getFullYear(), date.getMonth() + 1, date.getDate()); };
  const last = putRight(said);
  const named = DAYS_FROM_TODAY.find(([has]) => has(last));
  if (named) return inDays(named[1]);
  const weekday = weekdaySaid(text);
  const year = Number(said.match(/(?:^| )(\d{4})(?= |$)/)?.[1]) || today.getFullYear();
  const day = Number(last.replace(/\d{4}/g, ' ').match(/(?:^| )(\d{1,2})(?= |$)/)?.[1]);
  const month = MONTHS.findIndex((has) => has(said));
  if (weekday >= 0 && (!day || month < 0)) return inDays((weekday - today.getDay() + 7) % 7 || 7);
  if (!day) return '';
  return asDate(year, month >= 0 ? month + 1 : today.getMonth() + 1, day);
}

/* Said of something that has been, "কাল" is yesterday and "রবিবারে" the last Sunday. */
const DAYS_BACK = [[hears(['গত পরশু', 'পরশু', 'day before yesterday', 'porshu', 'porsu']), 2], [hears(['গতকাল', 'গত কাল', 'কাল$', 'কালকে', 'কালকের', 'গতকালকে', 'yesterday', 'gotokal', 'goto kal', 'kal', 'kalke']), 1], [hears(['আজ$', 'আজকে', 'আজকের', 'আইজ', 'today', 'aj', 'ajke', 'ajker']), 0]];
const DAYS_AGO = new RegExp(`(?:^| )(\\d{1,3}) (?:${fold('দিন')}|days?|din) (?:${fold('আগে')}|ago|age)`);
const OF_THE_MONTH = new RegExp(`(?:^| )(\\d{1,2}) ?(?:${['তারিখ', 'তারিখে', 'তারিখের', 'ই$', 'শে$', 'এ$'].map((word) => fold(word.replace('$', ''))).join('|')}|tarikh|tarikhe|th|st|nd|rd)(?= |$)`);
const LAST_MONTH = hears(['গত মাসে', 'গত মাসের', 'last month', 'goto mashe', 'goto maser']);
/**
 * The day something was done on, as 'YYYY-MM-DD', or '': "গত রবিবারে করাইছি", "গতকালকের", "ডিসেম্বরের ১৯ না না ২০ তারিখে", "৩ দিন আগে". A
 * number alone is not a date ("তিন দিন ধরে জ্বর"). Never a day that is still to come.
 */
export function pastDateSaid(text, today = new Date()) {
  const said = numbersToDigits(fold(text));
  const last = putRight(said);
  const daysBack = (days) => { const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days); return asDate(date.getFullYear(), date.getMonth() + 1, date.getDate()); };
  const ago = last.match(DAYS_AGO);
  if (ago) return daysBack(Number(ago[1]));
  const monthSaid = MONTHS.findIndex((has) => has(said));
  const day = Number((last.match(OF_THE_MONTH) || (monthSaid >= 0 && last.replace(/\d{4}/g, ' ').match(/(?:^| )(\d{1,2})(?= |$)/)) || [])[1]);
  if (day) {
    const newest = asDate(today.getFullYear(), today.getMonth() + 1, today.getDate());
    const year = Number(said.match(/(?:^| )(20\d{2})(?= |$)/)?.[1]);
    if (year && monthSaid >= 0) return asDate(year, monthSaid + 1, day);
    // The latest month, or year, in which that day has already been.
    const first = LAST_MONTH(said) ? 1 : 0;
    for (let back = first; back < 13; back += 1) {
      const month = new Date(today.getFullYear(), today.getMonth() - back, 1);
      const date = asDate(month.getFullYear(), month.getMonth() + 1, day);
      if (date && date <= newest && (monthSaid < 0 || month.getMonth() === monthSaid)) return date;
    }
    return '';
  }
  const weekday = weekdaySaid(last);
  if (weekday >= 0) return daysBack((today.getDay() - weekday + 7) % 7 || 7);
  const named = DAYS_BACK.find(([has]) => has(last));
  return named ? daysBack(named[1]) : '';
}
