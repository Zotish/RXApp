/* Bangla the way it is spoken in the regions, in old-fashioned written style, or typed in a hurry, put into the
   everyday standard words that the word lists are written in: "পুইড়া গেছে" → "পুড়ে গেছে", "হইতাছে" → "হচ্ছে",
   "মুছিয়া দিন" → "মুছে দিন", "hsptl kothay" → "hospital kothay".

   It is a second reading only. understand.js first takes the words as they were said, and asks for this form when
   that meant nothing. What a person dictates into a box is never changed. Most of it is a few regular endings, so a
   verb that is not listed anywhere is read too; the lists hold only what no rule gives. */

const C = '[\u0995-\u09b9]\u09bc?'; // a consonant, with the dot below of ড় ঢ় য়
const CC = `${C}(?:\u09cd${C})*`; // or several joined: ঙ্গ
const V = '[\u09be-\u09cc]'; // a vowel sign

/* ---------- words that no rule gives ---------- */
const WORDS = new Map(Object.entries({
  অহন: 'এখন', এহন: 'এখন', অখন: 'এখন', এখনে: 'এখন', কিতা: 'কী', কিয়া: 'কী', কিতারে: 'কী', কিল্লাই: 'কেন', ক্যান: 'কেন', ক্যামনে: 'কীভাবে', কেমনে: 'কীভাবে', কেমতে: 'কীভাবে', কই: 'কোথায়', কনে: 'কোথায়', কোনহানে: 'কোথায়', কুনখানে: 'কোথায়',
  এইহানে: 'এখানে', এহানে: 'এখানে', ওইহানে: 'ওখানে', আমারে: 'আমাকে', আমগো: 'আমাদের', মোর: 'আমার', মোরে: 'আমাকে', মুই: 'আমি', আঁই: 'আমি', আঁর: 'আমার',
  পোলা: 'ছেলে', পোলার: 'ছেলের', পোলাডার: 'ছেলের', ফুয়া: 'ছেলে', ফুয়ার: 'ছেলের', ছাওয়াল: 'ছেলে', ছাওয়ালের: 'ছেলের', মাইয়া: 'মেয়ে', মাইয়ার: 'মেয়ের', ফুরি: 'মেয়ে', ফুরির: 'মেয়ের', বাইচ্চা: 'বাচ্চা', বাইচ্চার: 'বাচ্চার', বাচ্ছা: 'বাচ্চা',
  বাচ্ছার: 'বাচ্চার', গেদা: 'বাচ্চা', গ্যাদা: 'বাচ্চা', ফেট: 'পেট', ফেটে: 'পেটে', ফেটো: 'পেটে', ফেটর: 'পেটের', পেডে: 'পেটে', পেডো: 'পেটে', পেডের: 'পেটের', প্যাট: 'পেট', প্যাটে: 'পেটে', প্যাটের: 'পেটের', মাতা: 'মাথা', মাতায়: 'মাথায়',
  হাপে: 'সাপে', হাফে: 'সাপে', হাপ: 'সাপ', জর: 'জ্বর', জরে: 'জ্বরে', জ্বরডা: 'জ্বর', ব্যাদনা: 'ব্যথা', বেদনা: 'ব্যথা', ব্যাতা: 'ব্যথা', বেথা: 'ব্যথা', ব্যাথ: 'ব্যথা', ফায়খানা: 'পায়খানা', পাইখানা: 'পায়খানা', ফাতলা: 'পাতলা', পেশাব: 'প্রস্রাব', পেশাবে: 'প্রস্রাবে',
  পেসাব: 'প্রস্রাব', পেচ্ছাব: 'প্রস্রাব', প্রসাব: 'প্রস্রাব', প্রসাবে: 'প্রস্রাবে', প্রস্রাবো: 'প্রস্রাবে', আসপাতাল: 'হাসপাতাল', আসপাতালে: 'হাসপাতালে', হাসফাতাল: 'হাসপাতাল', হাসপাতালো: 'হাসপাতালে', ডাকতর: 'ডাক্তার', ডাক্তররে: 'ডাক্তার', দাক্তার: 'ডাক্তার',
  ওষুদ: 'ওষুধ', অসুদ: 'ওষুধ', ঔষদ: 'ওষুধ', অসুধ: 'ওষুধ', গ্যাস্টিক: 'গ্যাস্ট্রিক', গ্যাসটিক: 'গ্যাস্ট্রিক', গেস্টিক: 'গ্যাস্ট্রিক', গ্যাস্টিকের: 'গ্যাস্ট্রিকের', আহে: 'আসে', দেহাও: 'দেখাও', দেহান: 'দেখান', দ্যাখাও: 'দেখাও', দ্যাহাও: 'দেখাও', দেহি: 'দেখি',
  কও: 'বলো', কন: 'বলুন', কইয়া: 'বলে', থোও: 'রাখো', থুইয়া: 'রেখে', থুয়ে: 'রেখে', থুয়া: 'রেখে', থোন: 'রাখুন', লইয়া: 'নিয়ে', লয়া: 'নিয়ে', লেইখা: 'লিখে', লিইখা: 'লিখে', লেইখ্যা: 'লিখে', আইসা: 'এসে', আইয়া: 'এসে', গেসে: 'গেছে', গ্যাছে: 'গেছে', গেছেগা: 'গেছে',
  দিছে: 'দিয়েছে', দিসে: 'দিয়েছে', দিছি: 'দিয়েছি', নিছে: 'নিয়েছে', আইছে: 'এসেছে', আইসে: 'এসেছে', লাগবো: 'লাগবে', লাগব: 'লাগবে', হইব: 'হবে', হইবো: 'হবে', যাইব: 'যাবে', যাইবো: 'যাব', যাইতে: 'যেতে', খাইতে: 'খেতে', হইতে: 'হতে', নাইকা: 'নেই', নাইক্কা: 'নেই',
  চাইর: 'চার', চাইরটা: 'চারটা', চাইরটায়: 'চারটায়', পাচ: 'পাঁচ', রাইত: 'রাত', রাইতে: 'রাতে', রাইতের: 'রাতের', রাইতো: 'রাতে', সক্কালে: 'সকালে', বিয়ানে: 'সকালে', বিহানে: 'সকালে', দুফুর: 'দুপুর', দুফুরে: 'দুপুরে', বিকালবেলা: 'বিকালে', হাইঞ্জা: 'সন্ধ্যা', হাইঞ্জায়: 'সন্ধ্যায়', সইন্ধ্যা: 'সন্ধ্যা', সইন্ধ্যায়: 'সন্ধ্যায়', বাত্তি: 'বাতি',
  পেটো: 'পেটে', পেটর: 'পেটের', মাথাত: 'মাথায়', মাথার: 'মাথার', বুকো: 'বুকে', হাতো: 'হাতে', পাওত: 'পায়ে', করের: 'করছে', খরের: 'করছে', অয়: 'হয়', অইছে: 'হয়েছে', অইব: 'হবে', অইবো: 'হবে', অইলো: 'হলো', অইতাছে: 'হচ্ছে', দেখাইতাম: 'দেখাতে', খাইতাম: 'খেতে', পাইমু: 'পাব', যাইমু: 'যাব', খাইমু: 'খাব', হুনি: 'শুনি', হুনে: 'শোনে', উপরর: 'উপরের', মাইনষের: 'মানুষের',
  // Chattogram and Noakhali.
  হাতত: 'হাতে', বুকত: 'বুকে', পেটত: 'পেটে', ফেডত: 'পেটে', চোখত: 'চোখে', মুখত: 'মুখে', নাকত: 'নাকে', কানত: 'কানে', গলাত: 'গলায়', কোমরত: 'কোমরে', ঘরত: 'ঘরে', বাথরুমত: 'বাথরুমে', বাড়িত: 'বাড়িতে', আঁরে: 'আমাকে', আঁরার: 'আমাদের', অনর: 'আপনার', কডে: 'কোথায়', হডে: 'কোথায়', ইবা: 'এটা', ইয়ান: 'এটা',
  পইজ্জে: 'পড়েছে', পইজ্যে: 'পড়েছে', পইরজে: 'পড়েছে', জ্বলের: 'জ্বলছে', পারের: 'পারছে', ফারের: 'পারছে', গরের: 'করছে', গরি: 'করি', গরিত: 'করতে', গইজ্জুম: 'করব', গইজ্জম: 'করব', গইরগুম: 'করব', গইরজুম: 'করব', গরিউম: 'করব', গইরতাম: 'করব', লাড়িত: 'নাড়তে', লাড়াইত: 'নাড়াতে', লাড়াইতে: 'নাড়াতে', লাড়তে: 'নাড়তে',
  হামরার: 'কামড়ায়', হামরায়: 'কামড়ায়', হামড়ায়: 'কামড়ায়', হামড়ার: 'কামড়ায়', হাবাইয়ুম: 'খাওয়াব', হাবাইউম: 'খাওয়াব', খাবাইউম: 'খাওয়াব', খাবাইয়ুম: 'খাওয়াব', খাওয়াইউম: 'খাওয়াব', খাইউম: 'খাব', যাইউম: 'যাব', দিউম: 'দেব', উইঠ্যে: 'উঠেছে', আইস্যে: 'এসেছে', অইয়ে: 'হয়েছে', হইয়ে: 'হয়েছে', গেইয়ে: 'গেছে', দরদ: 'ব্যথা', দরদে: 'ব্যথায়',
  // Barishal, and Sylhet.
  হেরে: 'তাকে', হের: 'তার', হরমু: 'করব', হরি: 'করি', হরেন: 'করেন', হরে: 'করে', হরছে: 'করেছে', হরছি: 'করেছি', থাহে: 'থাকে', থাহি: 'থাকি', মায়: 'মা', বাপে: 'বাবা', দেহে: 'দেখে', দেহা: 'দেখা', ইতা: 'এটা', টেকা: 'টাকা', টেহা: 'টাকা', ফারি: 'পারি', ফারে: 'পারে', ফারছি: 'পারছি', খতা: 'কথা', দাঁতর: 'দাঁতের', শুক্কুরবার: 'শুক্রবার', শুক্কুরবারে: 'শুক্রবারে',
  ফালাও: 'ফেলো', ফালান: 'ফেলুন', হালাও: 'ফেলো', চাহি: 'চাই', প্রদর্শন: 'দেখান', উন্মুক্ত: 'খুলুন', পুত: 'ছেলে', পুতের: 'ছেলের',
}).map(([said, plain]) => [said.normalize('NFC'), plain]));

/* Bangla typed in English letters: spoken forms, and what people drop when they type fast. */
const TYPED = new Map(Object.entries({
  kaita: 'kete', kaitta: 'kete', puira: 'pure', puirra: 'pure', puraise: 'pure geche', vainga: 'venge', bhainga: 'venge', vaingga: 'venge', bhaingga: 'venge', vainge: 'venge', koira: 'kore', koirra: 'kore', raikha: 'rekhe', raika: 'rekhe', giya: 'giye', diya: 'diye',
  khuila: 'khule', muisa: 'muche', muicha: 'muche', muichcha: 'muche', koraiya: 'koriye', koraia: 'koriye', dekhaiya: 'dekhiye', hoise: 'hoyeche', hoiche: 'hoyeche', hoice: 'hoyeche', hoyse: 'hoyeche', hoyece: 'hoyeche', hoitase: 'hocche', hoitese: 'hocche',
  hoitache: 'hocche', hocce: 'hocche', hosse: 'hocche', hoche: 'hocche', hche: 'hocche', kortase: 'korche', kortache: 'korche', krche: 'korche', krtese: 'korche', krse: 'korche', korce: 'korche', gese: 'geche', gece: 'geche', gse: 'geche', ase: 'ache',
  ohon: 'ekhon', ehon: 'ekhon', ekn: 'ekhon', akhon: 'ekhon', amare: 'amake', amk: 'amake', amr: 'amar', amer: 'amar', lagbo: 'lagbe', lgbe: 'lagbe', lagbey: 'lagbe', hoibo: 'hobe', jamu: 'jabo', khamu: 'khabo', kormu: 'korbo', korum: 'korbo', krbo: 'korbo', krb: 'korbo',
  dimu: 'dibo', krte: 'korte', krdo: 'kore dao', krn: 'korun', pola: 'chele', polar: 'cheler', maiya: 'meye', maiyar: 'meyer', bacha: 'baccha', bachar: 'bacchar', bcha: 'baccha', bacca: 'baccha', baccar: 'bacchar', hsptl: 'hospital', hspital: 'hospital', hospitl: 'hospital',
  haspital: 'hospital', hosptal: 'hospital', hospitel: 'hospital', hosptial: 'hospital', dktr: 'doctor', dctr: 'doctor', doctr: 'doctor', docter: 'doctor', dakter: 'doctor', daktr: 'doctor', jr: 'jor', jrr: 'jor', jur: 'jor', jorr: 'jor', jhor: 'jor', mtha: 'matha', matta: 'matha',
  dactar: 'daktar', dactor: 'doctor', daktor: 'daktar', dacter: 'daktar', doktor: 'doctor', ktha: 'kotha', kotar: 'kothar', kmne: 'kemne', kmn: 'kemon', vlo: 'valo', blo: 'bolo', sthe: 'sathe', rkho: 'rakho', dorker: 'dorkar', drkr: 'dorkar',
  btha: 'betha', bytha: 'betha', beatha: 'betha', pt: 'pet', pyt: 'pet', ksi: 'kashi', kshi: 'kashi', rmndr: 'reminder', remindr: 'reminder', rimainder: 'reminder', rimindar: 'reminder', remainder: 'reminder', stng: 'settings', stngs: 'settings', sttngs: 'settings', setings: 'settings',
  seting: 'settings', prfl: 'profile', profil: 'profile', prfile: 'profile', fmly: 'family', famly: 'family', hstry: 'history', histry: 'history', apntmnt: 'appointment', appoinment: 'appointment', apointment: 'appointment', appointmnt: 'appointment', kthy: 'kothay', kothy: 'kothay',
  kotay: 'kothay', kothai: 'kothay', koi: 'kothay', dkhao: 'dekhao', dekaw: 'dekhao', dekhaw: 'dekhao', dekao: 'dekhao', dkh: 'dekho', khlo: 'kholo', klo: 'kholo', bnd: 'bondho', bndho: 'bondho', bondo: 'bondho', osud: 'oshudh', ousodh: 'oshudh', oushodh: 'oshudh', osudh: 'oshudh',
  ambulnce: 'ambulance', amblnc: 'ambulance', ambulans: 'ambulance', emrgncy: 'emergency', emergncy: 'emergency', langage: 'language', languge: 'language', documnt: 'document', docment: 'document', medcal: 'medical', medicel: 'medical', nerby: 'nearby', neerby: 'nearby',
  bmi: 'bomi', hart: 'heart', hrt: 'heart', dr: 'doctor', nishash: 'shash', gastik: 'gastric', gestic: 'gastric', gestik: 'gastric', ghm: 'ghum', thk: 'theke',
  peshab: 'prosrab', peshabe: 'prosrabe', pesab: 'prosrab', pesabe: 'prosrabe', prosab: 'prosrab', prosabe: 'prosrabe', prossab: 'prosrab', paikhana: 'paykhana', paykana: 'paykhana', paykhan: 'paykhana',
}));

const re = (pattern) => new RegExp(pattern.normalize('NFC'), 'u');
/* ---------- the regular endings ---------- */
const RULES = [
  // "চাইনা", "পারিনা": the "না" written onto the verb. Before the rule for "পুইড়া", which has the same shape.
  [re('^(চাই|পাই|যাই|খাই|নাই|দেই|পারি|জানি|বুঝি|লাগবে|হবে)না$'), '$1 না'],
  // "মাথাডা", "হাতডা": -ডা for -টা. Not after a joined letter: "ঠান্ডা" is a cold.
  [re('^(যেই|ওই|এই|সেই|অই|হেই|কোন|কুন|আরেক)ডা(র|রে|য়|ই|ও)?$'), (whole, which, end = '') => `${which === 'কুন' ? 'কোন' : which === 'অই' || which === 'হেই' ? 'ওই' : which}টা${end}`], // "যেইডা ওইডা"
  [re('^(মাথা|পেট|বুক|গলা|কোমর|চোখ|হাঁটু|শরীর|শরীল)ডা$'), '$1'], // "মাথাডা ঘুরায়" is "মাথা ঘুরায়"
  [re('^(.*[^\u09cd])ডা$'), (whole, stem) => ([...stem.matchAll(/[\u0995-\u09b9]/g)].length >= 2 ? `${stem}টা` : whole)],
  // "হইছে" → "হয়েছে", "খাইছে" → "খেয়েছে".
  [re('^হই[ছস](ে|ি|েন|িল|িলাম)$'), 'হয়েছ$1'],
  [re(`^(${CC})\u09beই[ছস](ে|ি|েন|িল|িলাম)$`), '$1েয়েছ$2'],
  // "হইতাছে" → "হচ্ছে", "যাইতেছে" → "যাচ্ছে", "দিতাছে" → "দিচ্ছে", "করতাছে" → "করছে".
  [re(`^(.+)ইত[\u09be\u09c7][ছস](ে|ি|েন|ো)$`), '$1চ্ছ$2'],
  [re(`^(.*${V})ত[\u09be\u09c7][ছস](ে|ি|েন|ো)$`), '$1চ্ছ$2'],
  [re(`^(.+)ত[\u09be\u09c7][ছস](ে|ি|েন|ো)$`), '$1ছ$2'],
  // "করাইয়া" → "করিয়ে", "দেখাইয়া" → "দেখিয়ে"; "খাইয়া" → "খেয়ে", "হইয়া" → "হয়ে".
  [re(`^(${CC}${V}?${CC})\u09beইয়া$`), '$1িয়ে'],
  // "পুইড়া" → "পুড়ে", "কাইটা" → "কেটে", "ভাইঙ্গা" → "ভেঙ্গে", "পইড়া" → "পড়ে".
  [re(`^(${CC})(${V}?)ই(${CC})\u09be$`), (whole, first, vowel, last) => `${first}${vowel === '\u09be' ? '\u09c7' : vowel}${last}\u09c7`],
  [re('^([গদন])িয়া$'), '$1িয়ে'],
  // The written style: "খুলিয়া" → "খুলে", "রাখিয়া" → "রেখে", "হইয়াছে" → "হয়েছে", "করিতে" → "করতে".
  [re('^হইয়াছ(ে|ি|েন)$'), 'হয়েছ$1'],
  // The first of these only for verbs that change their vowel: "সাদিয়া" and "মারিয়া" are names.
  [re('^(রা|থা|জা|মা|কা|আ|ডা|লা|ছা|ভা|না)(খ|ক|ন|র|ট|গ|ড়|ঙ|ঙ্গ|ম)িয়া$'), (whole, first, last) => (whole === 'মারিয়া'.normalize('NFC') ? whole : `${first === 'আ' ? 'এ' : first.replace('\u09be', '\u09c7')}${last}\u09c7`)],
  [re(`^(${CC}(?:[\u09bf\u09c0\u09c1\u09c2\u09c7\u09cb]?${CC})?)িয়া$`), '$1ে'],
  [re(`^(${CC}${V}?${CC})িতে$`), '$1তে'],
  // "করমু", "যামু", "দেখুম" → "করব", "যাব", "দেখব".
  [re('^(কর|খা|যা|দি|নি|দেখ|থাক|শুন|বল|পড়|লিখ|রাখ|খুল|মুছ|পার|ডাক|লাগা|জানা)(?:ই)?(?:মু|ুম)$'), '$1ব'],
  // "ভাইরে", "মায়েরে": -রে for -কে.
  [re('^(ভাই|বোন|মা|মায়|বাবা|আব্বা|আম্মা|চাচা|খালা|নানা|নানি|দাদা|দাদি)(?:ে)?রে$'), '$1কে'],
];
const KEEP = new Set(['ভাইয়া'].map((word) => word.normalize('NFC'))); // "brother", not a verb

function plainWord(word) {
  const typed = TYPED.get(word.toLowerCase());
  if (typed) return typed;
  if (WORDS.has(word)) return WORDS.get(word);
  if (KEEP.has(word) || !/[\u0980-\u09ff]/.test(word)) return word;
  for (const [pattern, to] of RULES) if (pattern.test(word)) return word.replace(pattern, to);
  return word;
}

/* In Chattogram the "না" goes before the verb: "ন পারের" is "পারছে না". And "পড়ি গিয়ে" is "পড়ে গিয়ে". */
const NOT_BEFORE = re('(^|[\\s,])ন ([\\u0980-\\u09ff]+)');
const FELL_DOWN = re('পড়ি (?=গি|গে)');
/* "বিষ" is poison; "পেটে বিষ করে" is how pain is said in much of the country. Only with "করা" after it. */
const HURTS = re('বিষ (?=কর)');
/* …and right after a part of the body, unless something was done with it: "হাতে বিষ লাগছে" is poison. */
const HURTS_AT = new RegExp('((?:কোমর|পিঠ|মাথা|হাঁটু|ঘাড়|দাঁত|গলা|বুক)[^ ]*|পেটের|পেডের|ফেটর|পেটর) (?:বিষ|বিষে|বিষটা)(?= |$)(?! (?:খা(?:ই|ও|য়)|খে|লাগ|গে|ঢু|মাখ|দি|পড়|পান|বাইর|বের))'.normalize('NFC'), 'gu');
/** What was said, in standard words; the same text when nothing in it is regional, old-fashioned or shortened. */
export function standardBangla(text) {
  const said = String(text || '').normalize('NFC');
  return said.replace(FELL_DOWN, 'পড়ে ').replace(/[\p{L}\p{M}\d]+/gu, plainWord).replace(NOT_BEFORE, '$1$2 না').replace(HURTS, 'ব্যথা ').replace(HURTS_AT, '$1 ব্যথা');
}
