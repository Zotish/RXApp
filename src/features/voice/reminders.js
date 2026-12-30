/* A reminder asked for in a sentence: what to be reminded of, at which times, and whether to save it at once.
   "প্রেসারের ওষুধটা রোজ সকালে খাওয়ার কথা ভুইলা যাই, একটু মনে করাইয়া দিয়েন" → "প্রেসারের ওষুধ", 08:00. Plain helpers, no React. */
import { asEnglish, fold, hears } from './words.js';
import { timesIn, withoutWork } from './times.js';

/** The order itself: "মনে করিয়ে দিও", "remind me". */
export const REMIND_ME = hears(['remind', 'reminds', 'মনে করিয়ে', 'মনে করায়', 'মনে করাই', 'মনে করাও', 'মনে করান', 'মনে করাবেন', 'মনে করাব', 'মনে করাবা', 'মনে করাবি', 'খেয়াল করাইয়া', 'খেয়াল করিয়ে', 'mone koriye', 'mone koray*', 'mone korai*', 'mone korao', 'mone koran', 'mone koraben']);
/** The thing by its name. */
const A_REMINDER = hears(['reminder', 'reminders', 'alarm', 'alarms', 'রিমাইন্ড', 'অ্যালার্ম', 'এলার্ম', 'এ্যালার্ম']);
/** "I keep forgetting": a wish to be reminded when a time was said with it. */
const FORGETS = hears(['i forget', 'keep forgetting', 'মনে থাকে না', 'মনে থাকেনা', 'মনে থাকব না', 'মনে থাকবে না', 'খেয়াল থাকে না', 'ভুলে যাই', 'ভুইলা যাই', 'ভুলে যাব', 'mone thake na', 'kheyal thake na', 'bhule jai', 'vule jai', 'vuila jai']);
export const REMIND = (said) => REMIND_ME(said) || A_REMINDER(said) || FORGETS(said);
/** Whether a reminder is spoken of as a thing one has: "নাপার রিমাইন্ডার", "my alarm". */
export const namesAReminder = (said) => A_REMINDER(said);
/* "… রাত ১১টা, সেভ করে দাও": told to save it in the same breath. */
const SAVE_IT = hears(['save', 'সেভ', 'সংরক্ষণ', 'রেখে দাও', 'রেখে দেন', 'রাইখা দেন', 'রাইখা দাও', 'rekhe dao', 'rekhe den']);

/* Words that say nothing about what the reminder is for and may stand inside its name: "check my pressure". */
const SILENT = new Set(['আমার', 'আমাকে', 'আমারে', 'আমি', 'একটা', 'একটি', 'একটু', 'এই', 'ওই', 'ওইটা', 'ওটা', 'এইটা', 'এটা', 'সেটা', 'সেইটা', 'প্লিজ', 'তো', 'আরেকটা', 'নতুন', 'কিন্তু', 'আবার', 'ও', 'টা', 'টি', 'me', 'my', 'i', 'a', 'an', 'the', 'it', 'this', 'that', 'also', 'one', 'another', 'please', 'new',
  'amar', 'amake', 'amare', 'ami', 'ekta', 'ekti', 'ektu', 'ota', 'eta', 'oita', 'arekta', 'ta', 'ti', 'to', 'notun', 'of'].map(fold));
/* Words where a name ends: the order itself, eating, days, connectors, forms of address. */
const NOT_THE_NAME = new Set(['আগের', 'আগেরটা', 'আগেরডা', 'আগেরগুলা', 'ager', 'agerta', 'previous', 'open', 'show', 'go', 'page', 'screen', 'list', 'change', 'delete', 'remove', 'edit', 'many', 'my', 'all', 'চাই', 'চাচ্ছি', 'চাইতেছি', 'খোলো', 'খুলুন', 'খোলেন', 'খুলে', 'খোল', 'দেখাও', 'দেখান', 'দেখি', 'দেখব', 'দেখতে', 'যাও', 'যান', 'পেজ', 'পেজে', 'স্ক্রিন', 'তালিকা', 'লিস্ট', 'বদলাও', 'বদলান', 'মুছো', 'মুছে', 'মুছুন', 'সরাও', 'সরান', 'কয়টা', 'কোনটা', 'সব', 'গুলো', 'গুলা',
  'write', 'type', 'enter', 'in', 'into', 'box', 'field', 'বক্সে', 'বক্স', 'বক্সটা', 'বক্সটায়', 'ঘরে', 'ঘরটায়', 'লিখে', 'লিখেন', 'লেইখা', 'লিইখা', 'likhe', 'likhen', 'boxe',
  'সময়', 'সময়টা', 'সময়টারে', 'টাইম', 'টাইমটা', 'বদলে', 'বদলায়', 'বদলাইয়া', 'বদলাও', 'বদলান', 'পাল্টে', 'পাল্টাও', 'পাল্টান', 'চেঞ্জ', 'time', 'times', 'somoy', 'shomoy', 'taim', 'bodle', 'bodlay', 'bodlao', 'change', 'move', 'instead',
  'chai', 'kholo', 'kholen', 'dekhao', 'dekhan', 'jao', 'jan', 'remind', 'reminds', 'reminder', 'reminders', 'alarm', 'alarms', 'take', 'takes', 'taking', 'set', 'save', 'add', 'make', 'create', 'put', 'for', 'about', 'want', 'need', 'have', 'has', 'eat', 'eating', 'and', 'or', 'is', 'are', 'on', 'called', 'name', 'named', 'forget', 'forgetting', 'keep', 'always', 'so', 'with', 'after', 'before', 'food', 'meal', 'breakfast', 'lunch', 'dinner', 'give', 'how',
  'রিমাইন্ডার', 'রিমাইন্ডারে', 'রিমাইন্ডারটা', 'রিমাইন্ড', 'অ্যালার্ম', 'এলার্ম', 'মনে', 'করিয়ে', 'করায়', 'করায়ে', 'করাইয়া', 'করাই', 'করাও', 'করান', 'করাবেন', 'করাইও', 'করাইয়েন', 'করাবা', 'দিও', 'দিয়ো', 'দাও', 'দিন', 'দেন', 'দেও', 'দিয়েন', 'দিবেন', 'দিবা', 'দে', 'দিস', 'দিতে', 'দিব', 'কথা', 'কথাটা', 'নাম', 'নামটা', 'হলো', 'হচ্ছে', 'হইলো', 'হবে', 'হইব', 'আছে', 'লাগবে', 'লাগব', 'লাগলে',
  'খাওয়ার', 'খাবার', 'খেতে', 'খাইতে', 'খাব', 'খাবো', 'খাই', 'খাইছি', 'খামু', 'খেয়ে', 'খায়', 'খাওয়া', 'খাওয়াব', 'খাওয়াতে', 'খাওয়ানোর', 'নিতে', 'নেই', 'নেওয়ার', 'নিব', 'নিই', 'সেট', 'সেভ', 'সংরক্ষণ', 'অ্যাড', 'যোগ', 'করে', 'কইরা', 'করো', 'করুন', 'করেন', 'কর', 'লেখো', 'লিখো', 'লেখেন', 'টাইপ', 'এ', 'এর', 'আর', 'এবং', 'জন্য', 'জন্যে', 'আগে', 'পরে', 'পর', 'নাস্তার', 'ঘুমানোর', 'ঘুমের', 'শোয়ার', 'ভাত', 'ভাতের',
  'ভুলে', 'ভুইলা', 'যাই', 'যাব', 'থাকে', 'থাকেনা', 'থাকবে', 'থাকলে', 'না', 'নাই', 'কামের', 'কাজের', 'মধ্যে', 'মাঝে', 'খেয়াল', 'কইছে', 'বলেছে', 'বলছে', 'বলছেন', 'দিছে', 'দিয়েছে', 'দিয়ে', 'দিয়া', 'বাবা', 'ভাই', 'আপা', 'মা', 'বইন', 'যেন', 'যাতে', 'সাথে', 'বাদ', 'বদলে', 'সরি', 'মানে', 'ঠিক', 'আচ্ছা', 'হ্যাঁ', 'হ', 'কীভাবে', 'কিভাবে', 'কখন', 'রোজকার', 'করি', 'করব',
  'khawar', 'khabar', 'khete', 'khaite', 'khabo', 'khai', 'khamu', 'hobe', 'mone', 'koriye', 'koraye', 'koraiya', 'korai', 'korao', 'koran', 'dio', 'dao', 'den', 'diyen', 'dien', 'diben', 'koro', 'koren', 'kore', 'kora', 'e', 'r', 'er', 'ar', 'jonno', 'nam', 'holo', 'likho', 'kotha', 'age', 'pore', 'ache', 'ase', 'lagbe', 'na', 'nai', 'thake', 'bhule', 'vule', 'jai', 'kivabe', 'kibhabe', 'dibo', 'nite', 'nibo', 'ghumanor', 'nastar',
  'bhai', 'vai', 'apa', 'mane', 'sorry', 'no', 'not', 'yes', 'ha', 'accha', 'thik',
  'করায়া', 'করায়্যা', 'koray', 'দেওয়ার', 'দেওয়া', 'দেওনের', 'দেয়ার', 'ব্যবস্থা', 'সিস্টেম', 'উপায়', 'সুবিধা', 'অপশন', 'ধরো', 'ধরেন', 'ধরুন', 'এখন', 'এহন', 'অহন', 'এইবার', 'এবার', 'ekhon', 'akhon', 'ehon', 'ebar', 'dhoro', 'dhoren', 'dhorun', 'system', 'bebostha', 'bebosta', 'option', 'dewar', 'krbo', 'krte', 'korbo', 'korte',
  'ভুইলা', 'খালি', 'khali', 'forgets', 'now',
  'তার', 'tar', 'তাই', 'tai', 'অফিস', 'অফিসে', 'অফিসের', 'office', 'ডিউটি', 'ডিউটির', 'ডিউটিতে', 'duty', 'স্কুল', 'স্কুলে', 'ক্লাস', 'ক্লাসের', 'class', 'বাসায়', 'বাসা', 'basay', 'শেষে', 'শেষ', 'sheshe', 'shesh', 'সেরে', 'এসে', 'এসেই', 'আইসা', 'আইয়া', 'ese', 'eshe', 'ফিরে', 'ফিরা', 'গিয়ে', 'giye', 'যাওয়ার', 'jawar', 'jaoar'].map(fold));
/* "ডাক্তার কইছে …": who said so, and not what to be reminded of. */
const SAID_BY = new Set(['ডাক্তার', 'doctor', 'daktar'].map(fold));
const SAYS = new RegExp(`^(?:${['কই', 'বল', 'দিছ', 'দিয়েছ', 'দিসে', 'লিখ'].map(fold).join('|')}|said|says|told|bol|dis|dic)`);
/* What is taken, and the names of kinds of it: a name ends with one of these ("প্রেসারের ওষুধ", "Napa tablet"). */
const A_MEDICINE = hears(['ওষুধ', 'ঔষধ', 'অষুধ', 'বড়ি', 'ট্যাবলেট', 'সিরাপ', 'ক্যাপসুল', 'ইনহেলার', 'ইনসুলিন', 'ইনজেকশন', 'ড্রপ', 'স্যালাইন', 'মলম', 'ভিটামিন', 'ক্যালসিয়াম', 'মেডিসিন', 'medicine', 'medicines', 'tablet', 'tablets', 'pill', 'pills', 'capsule', 'capsules', 'syrup', 'inhaler', 'insulin', 'drops', 'injection', 'vitamin', 'calcium', 'oshudh*',
  'osudh*', 'oshud*', 'osud*', 'bori', 'sirap']);
const BANGLA = /[\u0980-\u09ff]/;
/* "২টা করে নাপা": how many is no part of the name; "Napa 500" is. */
const HOW_MANY = new RegExp(`^\\d{1,2}(?:${['টা', 'টি', 'টে', 'খান'].map(fold).join('|')}|ta|ti)$`);
const IS_NOT = new Set(['না', 'নয়', 'না,', 'na', 'not'].map(fold));
const ABOUT = new Set(['সময়', 'টাইম', 'সময়টা', 'টাইমটা', 'time', 'somoy', 'shomoy', 'কথা', 'কথাটা', 'kotha', 'জন্য', 'জন্যে', 'jonno', 'jonne', 'রিমাইন্ডার', 'রিমাইন্ডারটা', 'রিমাইন্ডারও', 'রিমাইন্ডারে', 'অ্যালার্ম', 'অ্যালার্মটা', 'এলার্ম', 'এলার্মটা', 'reminder', 'alarm'].map(fold));
/* "মায়ের জন্য নাপা": whose it is stays with the name, "মায়ের নাপা". */
const FOR_WHOM = new Set(['জন্য', 'জন্যে', 'jonno', 'jonne'].map(fold));
const SOMEONES = new RegExp(`^(?:${['মায়ের', 'মার', 'আম্মার', 'আম্মুর', 'আম্মাজানের', 'বাবার', 'আব্বার', 'আব্বুর', 'ছেলের', 'মেয়ের', 'বাচ্চার', 'বাবুর', 'দাদার', 'দাদির', 'দাদুর', 'নানার', 'নানির', 'নানুর', 'ভাইয়ের', 'বোনের', 'বউয়ের', 'স্ত্রীর', 'স্বামীর', 'শাশুড়ির', 'শ্বশুরের'].map(fold).join('|')}|mayer|ammur|ammar|babar|abbar|abbur|cheler|meyer|baccar|bacchar|dadir|nanir)$`);
/* "ওষুধটা", "সিরাপটার" are said of the thing; the name is without it. */
const tidy = (words, about) => {
  const out = [...words];
  const last = out.at(-1);
  if (BANGLA.test(last || '')) {
    out[out.length - 1] = last.replace(new RegExp(`(?:${['টারে', 'টাকে', 'টার', 'টা', 'টি', 'গুলা', 'গুলো', 'গুলার', 'গুলোর'].map((end) => end.normalize('NFC')).join('|')})$`), (ending, at, whole) => (whole.length - ending.length >= 2 ? '' : ending));
    // "নাপার কথা": the name is নাপা. A word that ends in র by itself keeps it ("প্রেসার", "সুগার").
    if (out.length === 1 && out[0].length > 3 && !ENDS_IN_R.has(fold(out[0]))) out[0] = out[0].replace(/(?:ের|র)$/, '');
    // "প্রেসার মাপার কথা", "মায়ের ডাক্তার দেখানোর কথা", "প্রেসারের বড়ির জন্য".
    else if (out.length > 1 && about && out.at(-1).length > 3 && !ENDS_IN_R.has(fold(out.at(-1)))) out[out.length - 1] = out.at(-1).replace(/(?:ের|র)$/, '');
  } else if (last && about && out.length === 1 && /[aeiou]r$/.test(last) && !ENDS_IN_R.has(last)) out[0] = last.slice(0, -1); // "napar kotha"
  if (/^(?:oshudh|osudh|oshud|osud|tablet|capsule|syrup|medicine|insulin)er$/i.test(out.at(-1) || '')) out[out.length - 1] = out.at(-1).slice(0, -2); // "ammur osudher time"
  return out.join(' ');
};
const ENDS_IN_R = new Set(['sugar', 'presar', 'pressar', 'inhaler', 'doctor', 'daktar', 'fever', 'jor', 'প্রেসার', 'সুগার', 'ইনহেলার', 'ডাক্তার', 'জ্বর', 'টেম্পারেচার', 'খাবার', 'প্রেশার', 'প্রেসার', 'ডিনার', 'পাউডার', 'মিটার', 'থার্মোমিটার', 'নেবুলাইজার', 'ক্যান্সার', 'আলসার', 'টিউমার', 'ফিভার', 'মাস্টার', 'সিস্টার', 'মাদার', 'ফাদার', 'পাম্পার', 'ডায়াপার'].map(fold));

const JOINED = new RegExp(`(\\S+) (?:${['আর', 'এবং', 'ও'].map(fold).join('|')}|and|ar) (\\S+)`);
/** The names in the pieces of a sentence that are no time, each as its words, and those of them that "কথা", "জন্য" or "রিমাইন্ডার" came after. */
function namesIn(runs) {
  const names = [];
  const about = new Set(); // those
  const refused = new Set(); // "নাপা না, নাপা এক্সট্রা"
  let whose = '';
  for (const run of runs) {
    let name = [];
    const end = (key) => {
      if (name.length === 1 && FOR_WHOM.has(key) && SOMEONES.test(fold(name[0]))) [whose] = name;
      else if (name.length) { names.push(whose ? [whose, ...name] : name); if (ABOUT.has(key)) about.add(names.at(-1)); if (IS_NOT.has(key)) refused.add(names.at(-1)); whose = ''; }
      name = [];
    };
    run.forEach((raw, i) => {
      const word = raw.replace(/^[,;:।."“”']+|[,;:।."“”'?!]+$/g, '');
      const key = fold(word);
      if (!key || SILENT.has(key) || SILENT.has(asEnglish(key)) || HOW_MANY.test(key)) return;
      // "thyroid er oshudh": the ending typed as a word of its own belongs to the name when a medicine follows.
      if ((key === 'er' || key === 'r') && name.length && A_MEDICINE(fold(run[i + 1] || ''))) { name.push(word); return; }
      const saidBy = SAID_BY.has(key) && SAYS.test(fold(run[i + 1] || ''));
      if (saidBy || NOT_THE_NAME.has(key) || NOT_THE_NAME.has(asEnglish(key))) end(key); else name.push(word);
    });
    end();
  }
  const wanted = names.filter((name) => !refused.has(name));
  return { names: wanted.length ? wanted : names, about, corrected: wanted.length > 0 && refused.size > 0 };
}

/** What a reminder is for, out of the pieces of a sentence that are no time: "নাপা", "প্রেসারের ওষুধ", "check pressure". '' when nothing is left. */
export function reminderName(runs) {
  const { names, about } = namesIn(runs);
  const withMedicine = names.find((name) => name.some((word) => A_MEDICINE(fold(word))));
  // "ওষুধ" alone is a poorer name than one that was said elsewhere in the sentence.
  const chosen = withMedicine && (withMedicine.length > 1 || names.length === 1) ? withMedicine : names.find((name) => !name.every((word) => A_MEDICINE(fold(word)))) || withMedicine;
  if (!chosen) return '';
  // "নাপা আর অ্যালাট্রল রাত ৯টায়": taken together, one reminder for both.
  const beside = runs.map((run) => JOINED.exec(run.map(fold).join(' '))).find(Boolean);
  if (beside) {
    const [, left, right] = beside;
    const next = names.find((name) => name !== chosen && fold(name[0]) === right);
    if (next && fold(chosen.at(-1)) === left && names.indexOf(next) === names.indexOf(chosen) + 1) return `${tidy(chosen)}, ${tidy(next)}`;
  }
  // After the medicine the sentence goes on: "সিরাপ শেষ হয়ে গেছে" is no longer the name.
  const at = chosen.findLastIndex((word) => A_MEDICINE(fold(word)));
  return tidy((at > 0 ? chosen.slice(0, at + 1) : chosen).slice(0, 6), about.has(chosen));
}

/* "রাতেও", "আরেকবার": beside the times it has, and not in their place. */
const ALSO = new RegExp(`(?:^| )(?:also|too|again|${['আরেকবার', 'আরেকটা', 'আবার', 'আরও', 'আরো'].map(fold).join('|')}|arekbar|(?:${['রাত', 'রাইত', 'সকাল', 'সক্কাল', 'বিয়ান', 'দুপুর', 'দুফুর', 'বিকাল', 'বিকেল', 'সন্ধ্যা', 'সন্ধ্যায়'].map(fold).join('|')})${fold('ে')}?${fold('ও')}|(?:rat|sokal|shokal|dupur|bikal|bikel)eo|\\S+${fold('টায়')}${fold('ও')})(?= |$)`);

/* "না না, রাত ৯টায় করো", "শুধু রাতে", "change it to 9": in place of what there was, and not beside it. */
const MAKE_IT = ['করো', 'কর', 'করেন', 'করুন', 'করে দাও', 'করে দেন', 'করে দিন', 'কইরা দেন', 'কইরা দাও', 'koro', 'koren', 'kore dao', 'kore den', 'kore dio'].map(fold).join('|');
const INSTEAD = new RegExp(`^(?:${['না', 'নাহ'].map(fold).join('|')}|na|no|not) |(?:^| )(?:instead|change|only|just|move|bodle|bodlay|shudhu|sudhu|${['বদলে', 'বদলা', 'বদলি', 'পাল্ট', 'পালট', 'চেঞ্জ', 'শুধু', 'খালি'].map(fold).join('|')})|(?:${fold('টায়')}|${fold('টা')}|tay|ta|am|pm|\\d) (?:${MAKE_IT})(?= |$)`);

/* "give my father his pressure tablet": "father's pressure tablet". */
const HIS_OR_HER = /\b(father|mother|mom|mum|dad|son|daughter|wife|husband|brother|sister|grandmother|grandfather|grandma|grandpa|aunt|uncle|baby|child|patient) (?:his|her)\b(?= \S)/gi;

/**
 * What a sentence says about a reminder: { name, times, also, instead, range, save, more }. `times` is [] when none was said, and `more` holds
 * the other reminders of the same sentence: "কমেট সকাল আটটায় আর নাপা রাত নয়টায়" is two of them, "কমেট সকাল আটটায় আর রাত নয়টায়" one.
 */
export function reminderSaid(whole) {
  const { text, long } = withoutLength(withoutWork(whole).replace(HIS_OR_HER, "$1's"));
  const found = timesIn(text);
  const said = fold(text);
  const runs = found ? found.runs : [String(text || '').normalize('NFC').replace(/[,;।|]+/g, ' ').trim().split(/\s+/).filter(Boolean)];
  const one = { name: reminderName(runs), times: found?.times || [], offered: Boolean(found?.offered), also: ALSO.test(said), instead: INSTEAD.test(said), range: Boolean(found?.range), save: SAVE_IT(said) || SAVE_IT(asEnglish(said)), more: [] };
  if (long) one.long = true; // no reminder of Veda ends by itself, and the person is told
  if (namesIn(runs).corrected) one.corrected = true; // "কমেট না, সেকলো"
  if (!found || found.range || found.times.length < 2) return one;
  // Each name with its own time, in turn, all the way through the sentence.
  const steps = found.order.map((step) => (step === 'time' ? step : reminderName([step]))).filter(Boolean);
  const names = steps.filter((step) => step !== 'time');
  const inTurn = names.length === found.times.length && steps.length === 2 * names.length && steps.every((step, i) => (step === 'time') === (i % 2 === (steps[0] === 'time' ? 0 : 1)));
  if (!inTurn || new Set(names.map(fold)).size < 2) return one;
  const each = names.map((name, i) => ({ name, times: [found.times[i]] }));
  return { ...one, ...each[0], more: each.slice(1) };
}

/* Not for every day: "vitamin d ta every friday sokal 9 tay", "সপ্তাহে একদিন", "একদিন পর পর". A medicine of once a week must not be rung for each day. */
const WEEKDAY = ['শনিবার', 'রবিবার', 'রোববার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'বিষ্যুদবার', 'শুক্রবার', 'saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'shonibar*', 'sonibar*', 'robibar*', 'shombar*', 'sombar*', 'mongolbar*', 'budhbar*', 'brihospotibar*', 'shukrobar*', 'sukrobar*', 'shukkurbar*'];
const NOT_EVERY_DAY = hears([...WEEKDAY, 'সপ্তাহে$', 'হপ্তায়', 'সপ্তায়', 'মাসে এক', 'একদিন পর', 'একদিন পরপর', 'এক দিন পর', 'দুইদিন পর', 'দুই দিন পর', 'weekly', 'once a week', 'a week', 'every week', 'every other day', 'alternate day', 'alternate days', 'monthly', 'once a month', 'shoptahe', 'soptahe', 'saptahe', 'hoptay', 'mashe ek*', 'ekdin por*', 'ek din por*', 'dui din por*']);

/* "৭ দিন সকাল ৮টায় নাপা", "এক সপ্তাহ পর্যন্ত", "for 5 days", "for a week": for how long, which is no part of the name. "৩ দিন পর পর" and "once a
   week" say how often, and are not taken for it. */
const A_NUMBER = '(?:\\p{Nd}{1,3}|এক|দুই|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়|দশ|পনেরো|পনের|বিশ|ত্রিশ|তিরিশ|ek|dui|tin|char|pach|panch|choy|soy|sat|saat|aat|noy|dosh|ponero|one|two|three|four|five|six|seven|ten|fifteen|thirty)';
const HOW_LONG = new RegExp(`(?:^|\\s)(?:for\\s+(?:the\\s+)?(?:next\\s+)?(?:a|one)\\s+(?:week|month)|(?:(?:আগামী|সামনের|টানা|মোট|next|for|the|agami|tana)\\s+)*${A_NUMBER}\\s*(?:দিন|সপ্তাহ|হপ্তা|মাস|days?|weeks?|months?|din|soptaho|shoptaho|hopta|mash|mas)(?:ের|er)?)(?:\\s+(?:পর্যন্ত|ধরে|ধইরা|যাবৎ|যাবত|জন্য|porjonto|dhore|jonno|long))?(?=[\\s,;।.]|$)(?!\\s*(?:পর|পরে|পরপর|অন্তর|আগে|por|pore|porpor|ontor|age|ago|after|later)(?=\\s|$))`.normalize('NFC'), 'giu');
const FOR_A_WEEK = /(?:^|\s)for\s+(?:the\s+)?(?:next\s+)?(?:a|one)\s+(?:week|month)(?=\s|$)/giu;
/* "every 3 days", "৩ দিন পর পর", "প্রতি দুই সপ্তাহে", "in 3 days". */
const EVERY_FEW = new RegExp(`(?:^|\\s)(?:(?:every|each|প্রতি|proti)\\s+(?:${A_NUMBER}|second|third|other|few|alternate)\\s*(?:দিন|সপ্তাহ|হপ্তা|মাস|day|week|month|din|soptaho|shoptaho|mash)|in\\s+${A_NUMBER}\\s+(?:days?|weeks?|months?)(?=\\s|$)|${A_NUMBER}\\s*(?:দিন|সপ্তাহ|মাস|days?|weeks?|din|soptaho|mash)\\s+(?:পর|পরে|পরপর|অন্তর|por|pore|porpor|ontor|after|later)(?=[\\s,;।]|$))`.normalize('NFC'), 'iu');
/** Whether what is asked for is not for every day. Veda's reminders ring daily, and a medicine of once a week taken daily can kill: when in doubt, no reminder. */
export const notEveryDay = (text) => {
  const plain = String(text || '').normalize('NFC');
  return EVERY_FEW.test(plain) || NOT_EVERY_DAY(fold(plain.replace(FOR_A_WEEK, ' ')));
};
/** The sentence without its length of time, and whether there was one. */
export function withoutLength(text) {
  const plain = String(text || '').normalize('NFC');
  const rest = plain.replace(HOW_LONG, ' ').trim();
  return rest && rest !== plain.trim() ? { text: rest, long: true } : { text: plain, long: false };
}

/** Whether a sentence asks for a reminder, on any screen: with a time, or by "remind me of …". `named`: a reminder is what the
    screen, or the talk so far, is about. `onForm`: its form is open, so what is to be remembered may be said alone. */
export function wantsReminder(text, reminder, { named = false, onForm = false } = {}) {
  const said = fold(text);
  if (reminder.range) return false;
  if (reminder.times.length) return named || onForm || REMIND(said);
  if (!reminder.name) return false;
  if (onForm && reminder.corrected && !TO_BE_SHOWN(said)) return true;
  if (onForm && !GONE(said) && !TO_BE_SHOWN(said) && !(SAVE_IT(said) && !A_MEDICINE(said)) && (A_REMINDER(said) || A_MEDICINE(said) || A_NAME(said))) return true;
  // "আমার মেডিসিনের রিমাইন্ডার লিস্টটা ওপেন করো" wants to see them, and "ওষুধের রিমাইন্ডার দাও" names no medicine yet (newReminderSaid).
  if (A_REMINDER(said) && TO_SEE(said) && !REMIND_ME(said)) return false;
  if (A_MEDICINE(said) && !GONE(said) && !TO_BE_SHOWN(said) && (SETS_A_TIME(said) || SOMEBODY_FORGETS(said))) return true;
  return REMIND_ME(said) || (A_REMINDER(said) && !GONE(said) && !ANY_MEDICINE(fold(reminder.name)) && (FOR(said) || A_MEDICINE(fold(reminder.name))));
}
/* "ammur osudher time set korbo, ammu khali vule jay": a time for a medicine is wanted, without the word for a reminder. */
const SETS_A_TIME = hears(['টাইম সেট', 'সময় সেট', 'টাইম ঠিক', 'সময় ঠিক', 'টাইম বাইন্ধা', 'সময় বেঁধে', 'টাইম দিয়ে দ', 'সময় দিয়ে দ', 'টাইমটা সেট', 'সময়টা সেট', 'সেট…টাইম', 'সেট…সময়', 'set…time', 'set…timing', 'time…set', 'timing…set', 'taim…set', 'somoy…set', 'shomoy…set', 'time…thik', 'set…somoy', 'timer']);
const SOMEBODY_FORGETS = hears(['ভুলে যায়', 'ভুলে যান', 'ভুইলা যায়', 'ভুইলা যান', 'ভুলি যায়', 'মনে রাখতে পারে না', 'মনে রাখতে পারেন না', 'forgets', 'keeps forgetting', 'cannot remember', 'can t remember', 'vule jay', 'vule jai', 'bhule jay', 'vuila jay', 'bhuila jay', 'vule jan', 'bhule jan', 'mone rakhte pare na', 'mone rakhte paren na']);
/* "একটা নতুন রিমাইন্ডার দিতে চাই", "ওষুধের রিমাইন্ডার দাও": one is to be made, and nothing is known of it yet. */
const GIVE_ME = hears(['দাও', 'দেন$', 'দিন$', 'দিয়েন', 'দিবেন', 'দিতে চাই', 'দিতে চাচ্ছি', 'দিব$', 'দিমু', 'লাগবে$', 'লাগব$', 'সেট কর', 'সেট দ', 'বানা', 'নতুন', 'যোগ', 'অ্যাড', 'add', 'set', 'create', 'make', 'new', 'dao', 'den', 'dibo', 'dimu', 'dite chai', 'lagbe', 'notun', 'banao', 'banan']);
const TO_SEE = hears(['ওপেন', 'দেখ', 'খোল', 'খুল', 'তালিকা', 'লিস্ট', 'পেজ', 'পাতা', 'যাও', 'যান', 'open', 'show', 'see', 'list', 'page', 'go to', 'dekh*', 'khol*', 'khul*', 'jao', 'jan']);
/** An order to be shown something, as it is given: "জ্বরের ওষুধ দেখাও", "হাসপাতালে যাও". Not "ডাক্তার দেখানো", which a reminder may be called. */
export const TO_BE_SHOWN = hears(['দেখাও$', 'দেখান$', 'দেখাইয়া দ', 'দেখায়া দ', 'দেখিয়ে দ', 'খোলো$', 'খুলুন$', 'খোলেন$', 'খুলে দ', 'খুইলা দ', 'ওপেন কর', 'যাও$', 'যান$', 'নিয়ে যা', 'নিয়া যা', 'চলো$', 'চলেন$', 'দেখি$', 'দেখব$', 'দেখমু$', 'open', 'show', 'show me', 'go to', 'take me to', 'dekhao', 'dekhan', 'kholo', 'kholen', 'khule d*', 'open koro', 'jao', 'jan', 'niye ja*', 'niya ja*']);
export function newReminderSaid(text, reminder) {
  const said = fold(text);
  return A_REMINDER(said) && GIVE_ME(said) && !TO_SEE(said) && !GONE(said) && !reminder.times.length && (!reminder.name || ANY_MEDICINE(fold(reminder.name)));
}
/** "আম্মার ওষুধ যোগ করতে চাই", "add my medicine": a medicine is put into the app as a reminder. */
const PUTS_IN = hears(['যোগ', 'অ্যাড', 'এড কর', 'এড করে', 'ঢুকাব', 'ঢুকাতে', 'ঢুকাইতে', 'add', 'jog', 'dhukabo', 'dhukate', 'dhukaite']);
const ITS_PAPER = hears(['কাগজ', 'প্রেসক্রিপশন', 'রিপোর্ট', 'ছবি', 'নথি', 'prescription', 'paper', 'report', 'photo', 'picture', 'document', 'kagoj', 'chobi']);
export const addsAMedicine = (text) => { const said = fold(text); return isOfAMedicine(text) && PUTS_IN(said) && !ITS_PAPER(said) && !GONE(said); };
const ANY_MEDICINE = hears(['^মেডিসিন', '^মেডিসিনের', '^ওষুধ', '^ওষুধের', '^ঔষধ', '^medicine', '^medicines', '^oshudh', '^oshudher', '^osudh', '^osudher']);
/** "ওষুধ", "মেডিসিন": a name that says no more than that it is a medicine. */
export const isAnyMedicine = (name) => ANY_MEDICINE(fold(name).replace(/(?:টা|টি|গুলো|গুলা)$/u, ''));
const FOR = hears(['for', 'of', 'about', 'জন্য', 'কথা', 'jonno', 'kotha']);
const A_NAME = hears(['name', 'নাম', 'nam', 'নাপা', 'প্যারাসিটামল', 'napa', 'paracetamol']);
/* About taking a reminder away, or about something else on its form: not what it is for. */
const GONE = hears(['delete', 'remove', 'cancel', 'back', 'close', 'pause', 'মুছ', 'মুইছা', 'ডিলিট', 'রিমুভ', 'বাদ', 'বাতিল', 'সরাও', 'সরান', 'সরিয়ে', 'বন্ধ', 'লাগবে না', 'দরকার নাই', 'দরকার নেই', 'muche', 'bad dao', 'bondho', 'lagbe na']);

/* ---------- the form, as more is said ---------- */
const AN_ENDING = new RegExp(`(?:${['টার', 'টা', 'টি', 'গুলো', 'গুলা', 'ের', 'র'].map((end) => fold(end)).join('|')})$`);
const bare = (name) => fold(name).split(' ').filter((word) => !SILENT.has(word) && !['er', 'r'].includes(word)).map((word) => (word.length > 4 && !ENDS_IN_R.has(word) ? word.replace(AN_ENDING, '') : word));
/** Whether something said is of a medicine or a kind of it: "বুকের ব্যথার ওষুধ" may be the name of a reminder, "বুকে ব্যথা করছে" is none. */
export const isOfAMedicine = (text) => A_MEDICINE(fold(text));
/** Whether two names are of one reminder: "থাইরয়েড" and "থাইরয়েডের ওষুধ", "calcium" and "calcium ta". "ওষুধ" alone is only itself. */
export function sameReminder(a, b) {
  const [x, y] = [bare(a), bare(b)];
  const without = (words) => words.filter((word) => !A_KIND.has(word));
  const [p, q] = [without(x), without(y)];
  return p.length && q.length ? p.join(' ') === q.join(' ') : x.join(' ') === y.join(' ');
}
const A_KIND = new Set(['ওষুধ', 'ঔষধ', 'অষুধ', 'বড়ি', 'ট্যাবলেট', 'সিরাপ', 'ক্যাপসুল', 'medicine', 'tablet', 'pill', 'syrup', 'capsule', 'oshudh', 'osudh', 'oshud', 'bori'].map(fold));

const together = (...lists) => [...new Set(lists.flat())].sort();
/**
 * A reminder form after something more was said. `form`: { id, name, times } as given so far (an offered time is not given);
 * `said`: reminderSaid; `saved`: the reminders the person has. Returns { form, kept }: `kept` is the reminder that was on
 * the form, said in full, when the person went on to the next one: "থাইরয়েডের ওষুধ সকাল ৬টায়" … "আর ক্যালসিয়াম দুপুর ২টায়".
 */
export function fillReminder(form, said, saved = []) {
  const { name, times, also, instead } = said;
  const other = Boolean(name && form.name && !sameReminder(name, form.name));
  // Another name with the same hours, or after "না না", is the name put right.
  const goesOn = other && form.times.length > 0 && times.length > 0 && !instead && String(times) !== String(form.times);
  const start = goesOn ? { id: '', name: '', times: [] } : form;
  // One that is saved already is changed and not made twice. Its hours stay beside the new one unless they are taken
  // back: all of them are said before it is saved, and a time of a medicine must not go without a word.
  const known = name && !start.id && saved.find((r) => sameReminder(r.name, name));
  const base = known || start;
  const next = !times.length ? base.times : also || (known && !instead) ? together(base.times, times) : [...times].sort();
  // "ওষুধের রিমাইন্ডার দাও" names no other medicine than the one that is on the form.
  const called = name && !(base.name && isAnyMedicine(name)) ? name : base.name;
  return { form: { id: base.id, name: known ? known.name : called, times: next }, kept: goesOn ? form : null };
}
