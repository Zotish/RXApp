/* What is wanted, told by the things a sentence speaks of and not by its exact words.

   People ask for one thing in a hundred ways: "আজকের কোনো মেডিসিন মিস করছি নাকি", "ajke kon oshudh ta khawa baki". Both speak
   of medicine and of what is still due, and that is enough. A rule here is a few such ideas that have to be in the sentence
   together, in any order; an idea is a list of the words people have for it, in standard and regional Bangla, in English
   words, and typed in English letters. Two ideas at least: one word alone never opens anything.

   Plain data, no React. understand.js asks for these after everything that cannot wait. */
import { standardBangla } from './dialect.js';
import { timesOfDose, weekdaySaid } from './times.js';
import { asEnglish, fold, hears } from './words.js';

/* ---------- the ideas ---------- */
const MEDICINE = hears(['ওষুধ', 'ঔষধ', 'অষুধ', 'মেডিসিন', 'বড়ি', 'ট্যাবলেট', 'সিরাপ', 'ক্যাপসুল', 'medicine', 'medicines', 'tablet', 'tablets', 'pill', 'pills', 'syrup', 'oshudh*', 'osudh*', 'oshud*', 'osud*', 'medisin*']);
const DOCTOR = hears(['ডাক্তার', 'ডাক্তর', 'ডাক্টার', 'ডক্টর', 'চিকিৎসক', 'doctor', 'doctors', 'dr', 'daktar*', 'dakter*', 'daktor*', 'dactar*', 'dactor*']);
const HOSPITAL = hears(['হাসপাতাল', 'হসপিটাল', 'হাসপাতল', 'ক্লিনিক', 'মেডিকেল', 'মেডিক্যাল', 'hospital', 'hospitals', 'clinic', 'clinics', 'medical', 'haspatal*', 'hashpatal*', 'hospatal*']);
const VISIT = hears(['অ্যাপয়েন্টমেন্ট', 'এপয়েন্টমেন্ট', 'সিরিয়াল', 'ভিজিট', 'appointment', 'appointments', 'serial', 'visit', 'booking', 'বুকিং']);
const PAPER = hears(['রিপোর্ট', 'কাগজ', 'প্রেসক্রিপশন', 'এক্সরে', 'এক্স রে', 'টিকা কার্ড', 'টিকার কার্ড', 'ভ্যাকসিন কার্ড', 'report', 'reports', 'prescription', 'prescriptions', 'paper', 'papers', 'document', 'documents', 'xray', 'x ray', 'vaccine card', 'tikar card', 'tika card', 'kagoj*', 'kagoz*', 'kagos*']);
const PASSWORD = hears(['পাসওয়ার্ড', 'পাসোয়ার্ড', 'পিন নম্বর', 'password', 'pasword', 'passward', 'passwod', 'paswrd']);
const ACCOUNT = hears(['অ্যাকাউন্ট', 'একাউন্ট', 'আইডি$', 'আইডি ছাড়া', 'লগইন', 'লগ ইন', 'সাইন ইন', 'রেজিস্ট্রেশন', 'রেজিস্টার', 'account', 'akaunt', 'acount', 'login', 'log in', 'sign in', 'sign up', 'register', 'registration']);
const APP = hears(['অ্যাপ', 'এপ$', 'এপটা', 'ভেদা', 'বেদা', 'app', 'veda', 'apps', 'application']);
const THIS = hears(['এইটা', 'এইডা', 'এটা', 'ইটা', 'এইখানে', 'এখানে', 'এইহানে', 'এই পাতা', 'এই পেজ', 'এই জায়গা', 'eita', 'eta', 'eida', 'ita', 'ekhane', 'eikhane', 'ekhan', 'this', 'here']);
const HOW = hears(['কেমনে', 'ক্যামনে', 'কিভাবে', 'কীভাবে', 'কেমন করে', 'কেনে', 'কিয়ারে', 'how', 'kemne', 'kamne', 'kivabe', 'kibhabe', 'kemon kore']);
const WHEN = hears(['কবে', 'কখন', 'কয়টায়', 'কয়টার', 'কয়টা বাজে', 'কোন সময়', 'কোন দিন', 'কয় তারিখ', 'কত তারিখ', 'when', 'what time', 'which day', 'what day', 'kobe', 'kokhon', 'kokon', 'koytay', 'koytar', 'kon somoy', 'kon shomoy', 'kon din', 'koy tarikh']);
const WHERE = hears(['কই$', 'কোথায়', 'কোনখানে', 'কোনহানে', 'কোন জায়গা', 'কোনটে', 'কোন খানে', 'কোনোহানে', 'where', 'koi', 'kothay', 'kothai', 'kon jaygay', 'konkhane', 'konbay', 'kunano']);
const HOW_MUCH = hears(['কত টাকা', 'কত লাগ', 'কত নেয়', 'কত নিব', 'কত খরচ', 'কত পড়', 'টাকা লাগ', 'টাকা কম', 'টাকা নেয়', 'কম টাকা', 'টাকা তো', 'এত টাকা', 'খরচ', 'দাম', 'ফি$', 'ফিস', 'ভিজিট কত', 'সস্তা', 'how much', 'price', 'cost', 'costs', 'cheap', 'cheaper', 'cheapest', 'fee', 'fees', 'charge', 'charges', 'koto taka', 'koto lag*', 'koto nibe', 'koto nay', 'taka lag*', 'taka kom', 'kom taka', 'khoroch', 'dam', 'fi koto', 'sosta']);
const MISSING = hears(['বাকি', 'মিস কর', 'মিস হ', 'মিস গে', 'মিস করছ', 'বাদ গেছে', 'বাদ পড়', 'কোন ওষুধ এখন', 'এখন কোন', 'এখন কী ওষুধ', 'এখন কি ওষুধ', 'আজকের', 'আজকে কোন', 'আজকে কী', 'আজকে কি', 'আজ কোন', 'baki', 'miss', 'missed', 'due', 'ajker', 'ajke kon', 'ajke ki', 'aj kon', 'today', 'ekhon kon']);
const TAKE = hears(['খাওয়া', 'খাব', 'খাইতে', 'খেতে', 'খামু', 'খাইতাম', 'দিতে হ', 'দিতে অ', 'দিব', 'দিমু', 'লাগব', 'লাগবে', 'take', 'taking', 'give', 'khaw*', 'khao*', 'khab*', 'khet*', 'khait*', 'dite hob*', 'dibo', 'lagbe']);
const MINE = hears(['আমার', 'আমি', 'মোর$', 'আঁর', 'my', 'mine', 'i', 'amar', 'ami', 'mor']);
const KEPT = hears(['রাখছিলাম', 'রাখসিলাম', 'রেখেছিলাম', 'রাখছি', 'রাখসি', 'রেখেছি', 'সেভ কর', 'লিখছিলাম', 'লিখেছিলাম', 'লেখছিলাম', 'rakhsi*', 'raksi*', 'rakhchi*', 'rakhsilam', 'rekhechi*', 'rekhesi*', 'save kor*', 'saved', 'kept', 'likhsi*', 'likhchi*', 'wrote', 'i put']);
const GONE = hears(['গেল কই', 'কই গেল', 'কোথায় গেল', 'গেলো কই', 'কই$', 'কোথায়$', 'নাই কেন', 'নেই কেন', 'কিছু নাই', 'কিছু নেই', 'কিছুই নাই', 'কিছুই নেই', 'দেখি না', 'পাই না', 'পাইতেছি না', 'পাচ্ছি না', 'হারায়', 'হারিয়ে', 'koi', 'kothay', 'gelo koi', 'koi gelo', 'nai keno', 'nei keno', 'kichu nai', 'kichui nai', 'kichui to nai', 'kisu nai', 'pai na', 'pacchi na', 'where', 'gone', 'empty', 'disappeared', 'lost', 'cant find', 'can t find']);
const OLD = hears(['আগের', 'পুরান', 'পুরনো', 'পুরোনো', 'গত', 'রাখা', 'জমা', 'সব', 'ager', 'agher', 'puran*', 'old', 'previous', 'past', 'all my', 'all the']);
const FIND = hears(['খুঁজে', 'খুঁইজা', 'বের কর', 'বাইর কর', 'দেখাও', 'দেখান', 'দেখাই', 'দেখব', 'দেখতে চাই', 'দেখি', 'find', 'show', 'see', 'khuji', 'khuje', 'khuija', 'ber koro', 'dekhao', 'dekhan', 'dekhbo', 'dekhte chai', 'dekhi']);
const NUMBER = hears(['নাম্বার', 'নম্বর', 'number', 'numbers', 'nambar*', 'nomber*', 'nombor*', 'numbar*']);
const CALL = hears(['কল দ', 'কল কর', 'ফোন দ', 'ফোন কর', 'ফোন লাগা', 'রিং', 'call', 'phone', 'ring', 'kol dao', 'kol den', 'phone dao', 'phone den', 'fon dao', 'fon den', 'call dao']);
const PICTURE = hears(['ছবি', 'এক্সরে', 'এক্স রে', 'হাতের লেখা', 'রিপোর্ট', 'প্রেসক্রিপশন', 'স্ক্যান', 'x ray', 'xray', 'picture', 'photo', 'handwriting', 'hater lekha', 'chobi', 'chhobi', 'report', 'prescription', 'scan']);
const CAN_TELL = hears(['কইতে পার', 'বলতে পার', 'বুঝতে পার', 'পড়তে পার', 'বইলা দিতে', 'বলে দিতে', 'দেখে বল', 'দেইখা ক', 'দেখে কও', 'can you read', 'can you tell', 'can you understand', 'can it read', 'can it tell', 'read my', 'bolte par*', 'porte par*', 'bujhte par*', 'koite par*', 'dekhe bol*', 'dekhe kow', 'bole dite']);
/* Somebody of the family, by what they are to the person. */
const MOTHER_OR_FATHER = ['আম্মা', 'আম্মু', 'মা$', 'মায়ে', 'মাকে', 'মারে', 'মার$', 'আব্বা', 'আব্বু', 'বাবা', 'বাপ', 'বাজান', 'শাশুড়ি', 'শ্বশুর', 'দাদা$', 'দাদার$', 'দাদি', 'দাদু', 'নানা$', 'নানার$', 'নানি', 'নানু', 'মাদার', 'ফাদার', 'প্যারেন্ট', 'mother', 'father', 'mom', 'mum', 'dad', 'parent', 'parents', 'grandmother', 'grandfather', 'mother in law', 'father in law', 'ma', 'maa', 'mar', 'mayer', 'amma*', 'ammu*', 'abba*',
  'abbu*', 'baba*', 'shashuri*', 'sasuri*', 'shoshur*', 'dadi*', 'dadu*', 'nani*', 'nanu*'];
const OTHER_KIN = ['বউ', 'বৌ', 'স্ত্রী', 'স্বামী', 'হাজব্যান্ড', 'হাজবেন্ড', 'ওয়াইফ', 'জামাই', 'ছেলে', 'মেয়ে', 'পোলা', 'মাইয়া', 'ফুয়া', 'ফুরি', 'বাচ্চা', 'বাবু$', 'বাবুর$', 'ভাই', 'বইন', 'বোন', 'আপু', 'চাচা', 'চাচি', 'মামা', 'মামি', 'খালা', 'ফুফু', 'ভাবি', 'ভাগনে', 'ভাতিজা', 'নাতি', 'নাতনি', 'ব্রাদার', 'সিস্টার', 'wife', 'husband', 'son', 'daughter', 'child', 'children', 'kids', 'baby', 'brother', 'sister', 'uncle', 'aunt', 'cousin',
  'bou*', 'bow', 'jamai*', 'shami*', 'swami*', 'chele*', 'meye*', 'pola*', 'maiya*', 'baccha*', 'bacha*', 'babur', 'bhai*', 'vai*', 'bon', 'boner', 'bonke', 'apu*', 'chacha*', 'mama*', 'khala*'];
const FAMILY = hears([...MOTHER_OR_FATHER, ...OTHER_KIN]);
const PARENT = hears(MOTHER_OR_FATHER);
const EVERYBODY = hears(['সবার', 'সবাইর', 'সবাই', 'হগলের', 'বউ পোলাপান', 'পুরা ফ্যামিলি', 'পুরো পরিবার', 'whole family', 'everyone', 'everybody', 'sobar', 'shobar', 'sobai', 'shobai']);
const WRITE_THEM = hears(['নাম', 'লেখ', 'রাখা', 'রাখন', 'রাখতে', 'যোগ', 'অ্যাড', 'add', 'name', 'names', 'nam', 'rakh*', 'lekh*', 'jog']);

/* ---------- questions about the app itself ---------- */
/* { about, all: [ideas that must all be there], not: an idea that must not, at: the screens it is for }. The answers are in replies.js under
   "fact" + about, and each says only what is true of the app today. */
/* "কারা বানাইছে" and no more can only be about the app. */
const TO_CLEAR = hears(['মুছ', 'মুইছা', 'ডিলিট', 'delete', 'muche', 'clear']);
const MADE = hears(['বানা', 'তৈরি', 'মালিক', 'made', 'built', 'owner', 'bana*', 'toiri', 'toyri', 'malik']);
const FACTS = [
  { about: 'Password', all: [PASSWORD, hears(['ভুলে', 'ভুইলা', 'ভুলছি', 'ভুলে গেছি', 'মনে নাই', 'মনে নেই', 'মনে আসে না', 'মনে আসছে না', 'মনে পড়ে না', 'মনে পড়ছে না', 'মনে পড়তেছে না', 'হারায়', 'হারিয়ে', 'forgot', 'forget', 'forgotten', 'lost', 'remember', 'vule', 'bhule', 'vuila', 'bhuila', 'mone nai', 'mone nei', 'mone pore na', 'mone portese na', 'mone ase na', 'mone asche na'])] },
  { about: 'SeePassword', all: [PASSWORD, hears(['দেখা যায়', 'দেখতে পাই', 'দেখতে পাচ্ছি', 'দেখব', 'দেখতে চাই', 'দেখান', 'দেখাও', 'show', 'see', 'visible', 'dekha jay', 'dekhte pai', 'dekhte pacchi', 'dekhbo', 'dekhao'])] },
  { about: 'Net', all: [hears(['নেট$', 'নেটে', 'ইন্টারনেট', 'ওয়াইফাই', 'অফলাইন', 'internet', 'net', 'wifi', 'wi fi', 'offline', 'inter net']), hears(['ছাড়া', 'না থাকলে', 'নাই', 'নেই', 'বন্ধ', 'চলব', 'চলে', 'চলবে', 'কাজ কর', 'without', 'no', 'off', 'work', 'works', 'run', 'chara*', 'na thakle', 'nai', 'chole', 'cholbe', 'kaj kor*'])], not: hears(['লাইব্রেরি', 'library', 'গাইড', 'ধীর', 'স্লো', 'slow', 'net sweat']) },
  { about: 'Data', all: [hears(['এমবি', 'এম বি', 'মেগাবাইট', 'মেগা', 'ডাটা', 'ডেটা', 'mb', 'megabyte*', 'data', 'mobile data']), hears(['কাট', 'খরচ', 'লাগে', 'লাগব', 'খায়', 'যায়', 'ফুরা', 'শেষ', 'kat*', 'khoroch', 'lage', 'lagbe', 'khay', 'jay', 'use', 'uses', 'cost', 'consum*', 'much'])], not: hears(['মুছ', 'মুইছা', 'ডিলিট', 'delete', 'muche', 'অনলাইন', 'online', 'নিরাপদ', 'safe']) },
  { about: 'AlarmClosed', all: [hears(['বন্ধ থাক', 'বন্ধ কর', 'বন্ধ রাখ', 'কাইটা দিলে', 'কেটে দিলে', 'লক থাক', 'লক কর', 'না খুললে', 'না খুলে', 'না খোলা', 'closed', 'is off', 'close the app', 'locked', 'not open', 'dont open', 'don t open', 'bondho thak*', 'bondho kor*', 'bondho rakh*', 'na khulle', 'lock thak*']), hears(['বাজব', 'বাজে', 'অ্যালার্ম', 'এলার্ম', 'রিমাইন্ডার', 'মনে করা', 'ring', 'rings', 'alarm', 'alarms', 'reminder', 'reminders', 'remind', 'bajb*', 'baje', 'mone kora*']), hears(['কি$', 'কী$', 'নাকি', 'নি$', 'কিনা', 'তাও', 'থাকলেও', 'করলেও', 'রাখলেও', 'থাকলে', 'করলে', 'রাখলে', 'খুললে', 'will', 'does', 'still', 'if', 'ki', 'naki', 'kina', 'tao', 'thakle*', 'korle*', 'rakhle*', 'khulle*'])] },
  { about: 'Email', all: [hears(['ইমেইল', 'ইমেল', 'ই মেইল', 'জিমেইল', 'মেইল$', 'email', 'e mail', 'gmail', 'mail', 'imel', 'imeil']), hears(['নাই', 'নেই', 'ছাড়া', 'না থাকলে', 'লাগবেই', 'কি লাগ', 'বদলে', 'নাম্বার', 'নম্বর', 'nai', 'nei', 'chara*', 'na thakle', 'dont have', 'don t have', 'no', 'without', 'instead', 'number', 'must'])] },
  { about: 'NoAccount', all: [ACCOUNT, hears(['ছাড়া', 'না খুললে', 'না করলে', 'না খুলে', 'না করে', 'না দিলে', 'লাগবেই', 'লাগবে কি', 'লাগে কি', 'লাগে নাকি', 'কি লাগ', 'জরুরি', 'without', 'must', 'need to', 'do i need', 'necessary', 'required', 'chara*', 'na khulle', 'na korle', 'na khule', 'na dile', 'lagbe ki', 'lage naki', 'ki lagbe', 'lagbei'])] },
  { about: 'Free', all: [hears(['ফ্রি', 'বিনামূল্যে', 'বিনা পয়সা', 'মাগনা', 'টাকা', 'পয়সা', 'চার্জ', 'পেমেন্ট', 'free', 'pay', 'paid', 'payment', 'money', 'charge', 'charges', 'fri', 'taka', 'poysa', 'poisha', 'magna']), hears(['অ্যাপ', 'এপ$', 'অ্যাকাউন্ট', 'একাউন্ট', 'ভেদা', 'চালাইতে', 'চালাতে', 'চালালে', 'ব্যবহার', 'ইউজ', 'app', 'account', 'veda', 'use', 'using', 'chalate', 'chalaite', 'chalale', 'is it', 'is this', 'eita ki', 'eta ki', 'এইটা কি', 'এটা কি', 'ফ্রি নি', 'ফ্রি না', 'টাকা কাট', 'টেকা কাট', 'পয়সা কাট', 'free ni', 'free naki', 'fri naki', 'taka kat*'])], not: (said) => DOCTOR(said) || HOSPITAL(said) },
  { about: 'WhoMade', all: [hears(['কারা$', 'কে$', 'কার$', 'কাদের', 'কোন কোম্পানি', 'কোম্পানি', 'সরকারি', 'who', 'whose', 'company', 'kara', 'ke', 'kar', 'kader', 'government', 'govt', 'sorkari']), hears(['বানা', 'তৈরি', 'মালিক', 'চালায়', 'করছে', 'করেছে', 'made', 'make', 'makes', 'built', 'created', 'owner', 'owns', 'runs', 'bana*', 'toiri', 'toyri', 'malik', 'chalay', 'korse', 'korche']), (said) => APP(said) || THIS(said) || (said.split(' ').length <= 3 && MADE(said))], not: HOSPITAL },
  { about: 'Kept', all: [hears(['অনলাইন', 'সার্ভার', 'নিরাপদ', 'সেফ$', 'সেফলি', 'online*', 'server', 'safe', 'secure', 'cloud', 'ফোনেই থাক', 'ফোনে থাক', 'phone e thak*', 'phonei thak*']), hears(['যায়', 'যাবে', 'থাকে', 'থাকব', 'রাখে', 'তথ্য', 'ডাটা', 'ডেটা', 'লেখা', 'jay', 'jabe', 'thake', 'thakbe', 'data', 'info*', 'details', 'go', 'goes', 'stay', 'stays', 'kept', 'store*', 'my', 'here'])], not: (said) => DOCTOR(said) || MEDICINE(said) },
  { about: 'WhoSees', all: [hears(['কেউ', 'অন্য মানুষ', 'অন্যরা', 'লোকে', 'someone', 'anyone', 'anybody', 'others', 'other people', 'keu', 'onno manush', ...MOTHER_OR_FATHER, ...OTHER_KIN]), hears(['দেখতে পার', 'দেখতে পাব', 'দেখতে পায়', 'দেখব', 'দেখে ফেল', 'দেইখা ফেল', 'দেখা যায়', 'জানতে পার', 'জানব', 'জাইনা', 'see', 'sees', 'know', 'find out', 'dekhte par*', 'dekhte pab*', 'dekhte pay', 'dekhbe', 'dekhe fel*', 'jante par*', 'janbe']), hears(['সার্চ', 'ইতিহাস', 'হিস্ট্রি', 'এইটা', 'এটা', 'এগুলা', 'এইগুলা', 'আমি যা', 'লিখছি', 'লেখা', 'নোট', 'search*', 'history', 'this', 'what i', 'my', 'eta', 'eita', 'egula', 'ami ja', 'likhsi', 'note', 'notes'])], not: (said) => TO_CLEAR(said) || DOCTOR(said) || HOSPITAL(said) },
  { about: 'Invite', at: /^\/family/, all: [hears(['মেসেজ', 'ম্যাসেজ', 'এসএমএস', 'নোটিফিকেশন', 'খবর যা', 'জানতে পার', 'টের পা', 'message', 'messages', 'sms', 'msg', 'notification', 'notified', 'know', 'messeg*', 'mesej*', 'jante par*']), hears(['যাব', 'যায়', 'পাব', 'পাঠা', 'পারব', 'jabe', 'jay', 'pabe', 'pathab*', 'send', 'sends', 'sent', 'get', 'gets', 'will', 'parbe', 'does'])] },
  { about: 'CannotRead', early: true, all: [PICTURE, CAN_TELL] },
  { about: 'Result', all: [hears(['হিমোগ্লোবিন', 'হিমোগ্লবিন', 'ক্রিয়েটিনিন', 'কোলেস্টেরল', 'প্লাটিলেট', 'প্লেটলেট', 'বিলিরুবিন', 'ইএসআর', 'টিএসএইচ', 'সিবিসি', 'রিপোর্টে', 'hemoglobin', 'haemoglobin', 'himoglobin', 'creatinine', 'cholesterol', 'platelet', 'platelets', 'bilirubin', 'esr', 'tsh', 'cbc', 'report e', 'my report', 'the report']),
    hears(['কম$', 'কমে', 'বেশি', 'নরমাল', 'স্বাভাবিক', 'খারাপ', 'মানে', 'কত হলে', 'low', 'high', 'normal', 'mean', 'means', 'kom', 'beshi', 'besi', 'mane', 'kharap', 'koto hole']), hears(['কি$', 'কী$', 'নাকি', 'কিনা', 'কত', 'is', 'does', 'what', 'ki', 'naki', 'kina', 'koto'])], not: hears(['খাব', 'খামু', 'খাওয়া', 'খেলে', 'খাইলে', 'কমাব', 'কমান', 'কমাতে', 'কমাইতে', 'করব', 'করমু', 'করণীয়', 'food', 'eat', 'diet', 'reduce', 'lower', 'should i do', 'to do', 'good for', 'khabo', 'khamu', 'khawa', 'khele', 'khaile', 'komabo', 'komate', 'korbo', 'kormu', 'ডেঙ্গু', 'dengue', 'জ্বর', 'fever', 'jor', 'লিখ', 'লেইখ', 'নোট', 'likh*', 'leikh*', 'write', 'note']) },
  { about: 'BigText', not: hears(['শোনা', 'শুনা', 'পড়ে দ', 'পইড়া দ', 'পড়ে দে', 'পড়তে পারেন', 'read it', 'read this', 'read to me', 'read out', 'read aloud', 'shona*', 'shuna*', 'pore dao', 'pore den', 'poira den']), all: [hears(['লেখা', 'অক্ষর', 'ফন্ট', 'হরফ', 'text', 'texts', 'font', 'fonts', 'letter', 'letters', 'words', 'writing', 'lekha*', 'okkhor*', 'font*']), hears(['বড় কর', 'বড়ো কর', 'বড় হ', 'বড় দ', 'বড় লাগ', 'ছোট', 'ছুডো', 'ছুটু', 'bigger', 'larger', 'big', 'small', 'tiny', 'size', 'সাইজ', 'boro', 'choto', 'chhoto', 'chuto', 'zoom'])] },
  { about: 'Dark', all: [hears(['ডার্ক মোড', 'ডার্ক থিম', 'নাইট মোড', 'কালো মোড', 'কালো স্ক্রিন', 'কালো ব্যাকগ্রাউন্ড', 'dark mode', 'dark theme', 'night mode', 'dark screen', 'black screen', 'kalo mode', 'black mode'])] },
  { about: 'Contact', all: [hears(['কাস্টমার কেয়ার', 'কাস্টমার সার্ভিস', 'হেল্পলাইন', 'হেল্প লাইন', 'হটলাইন', 'হট লাইন', 'আপনাদের নাম্বার', 'আপনাদের নম্বর', 'আপনাদের ফোন', 'আপনাদের সাথে', 'আপনাদের অফিস', 'অভিযোগ', 'customer care', 'customer service', 'customer support', 'helpline', 'help line', 'hotline', 'hot line', 'support number', 'contact you', 'contact veda', 'your number', 'your office', 'complain', 'complaint box', 'apnader number', 'apnader nambar', 'apnader sathe', 'apnader office'])] },
  { about: 'Install', all: [hears(['ইনস্টল', 'ইন্সটল', 'ইন্সটাল', 'ইনস্টাল', 'install*', 'instal*', 'হোম স্ক্রিনে রাখ', 'অ্যাপ ডাউনলোড', 'অ্যাপটা ডাউনলোড', 'app download', 'download the app', 'download this app'])] },
  { about: 'Volume', all: [hears(['জোরে', 'জুরে', 'আস্তে', 'ভলিউম', 'loud', 'louder', 'loudly', 'volume', 'jore', 'joray', 'aste', 'আওয়াজ বাড়', 'আওয়াজ কম', 'সাউন্ড বাড়', 'সাউন্ড কম']), hears(['বল', 'কইব', 'ক$', 'কও', 'কথা', 'শুনি', 'শুনতে', 'আওয়াজ', 'ভলিউম', 'সাউন্ড', 'bolo', 'bol*', 'koib*', 'kotha', 'shun*', 'sun*', 'awaj', 'speak', 'talk', 'say', 'volume', 'sound', 'hear'])] },
  { about: 'Mic', all: [hears(['মাইক', 'মাইক্রোফোন', 'কথা শুন', 'কথা শোন', 'শোনে না', 'শুনে না', 'শুনতেছে না', 'শুনছে না', 'ভয়েস', 'mic', 'mike', 'microphone', 'kotha shun*', 'kotha sun*', 'voice']), hears(['কাজ করে না', 'কাজ করছে না', 'কাজ করতেছে না', 'কিছু হয় না', 'কিছুই হয় না', 'কিছু হইতেছে না', 'কিছুই হইতেছে না', 'হয় না কেন', 'শোনে না', 'শুনে না', 'শুনতেছে না', 'শুনছে না', 'not working', 'nothing happen*', 'doesn t work', 'does not work', 'dont work', 'not listening', 'not hearing', 'kaj kore na', 'kaj kortese na', 'kaj kortase na', 'kichu hoy na', 'kichui hoy na', 'kisu hoy na', 'kisui hoy na', 'shune na', 'sune na'])] },
  { about: 'Video', all: [hears(['ভিডিও', 'অনলাইনে ডাক্তার', 'অনলাইন ডাক্তার', 'video', 'online doctor', 'online e doctor', 'online e daktar']), (said) => HOW(said) || hears(['বুঝা', 'শিখা', 'পারি না', 'লাগবে কি', 'কী লাগ', 'কি লাগ', 'explain', 'work', 'works', 'what do i need', 'bujha*', 'pari na'])(said)] },
  { about: 'OnlyVideo', at: /^\/(?:teleconsultation|appointments)/, all: [hears(['সামনাসামনি', 'সামনা সামনি', 'সরাসরি', 'চেম্বার', 'বসে$', 'বসেন', 'বহে$', 'গিয়ে দেখা', 'যাইয়া দেখা', 'in person', 'face to face', 'physically', 'chamber', 'samna samni', 'samnasamni', 'bose', 'boshe', 'bosen', 'boshen', 'sit', 'sits', 'giye dekha*'])], not: (said) => weekdaySaid(said) >= 0 || WHEN(said) },
  // "রোগী কিন্তু আমি না, আমার স্ত্রী": how a visit is booked for somebody else.
  { about: 'ForOther', at: /^\/(?:teleconsultation|appointments)/, all: [FAMILY, hears(['আমি না', 'আমি নই', 'আমার না', 'আমার জন্য না', 'নিজের জন্য না', 'রোগী', 'পেশেন্ট', 'not me', 'not for me', 'not myself', 'patient', 'rogi', 'ami na', 'amar na', 'amar jonno na']), hears(['যাইব', 'যাবে', 'যায়', 'পারব', 'পারমু', 'পারি',
    'কেমনে', 'কিভাবে', 'কীভাবে', 'নেওয়া', 'নিব', 'বুক', 'সিরিয়াল', 'can i', 'could i', 'how', 'book', 'jabe', 'jaibo', 'jay', 'parbo', 'pari', 'kemne', 'kivabe', 'serial'])] },
  { about: 'ForOther', all: [FAMILY, hears(['সিরিয়াল', 'বুকিং', 'বুক কর', 'অ্যাপয়েন্টমেন্ট', 'book', 'booking', 'serial', 'appointment']), hears(['জন্য', 'হয়ে', 'for', 'jonno']), hears(['যাবে কি', 'যাবে$', 'যাইব', 'যায় কি', 'যায়$', 'পারব কি', 'পারি কি', 'পারব$', 'can i', 'could i', 'is it possible', 'jabe', 'jaibo', 'parbo', 'pari ki'])] },
  // "ডাক্তরের কাগজ খালি হারায়া যায়, এইখানে ফটো তুইলা রাখন যাইবো নি": yes, and the picture is given with a finger.
  { about: 'Photo', at: /^\/documents$/, all: [hears(['ছবি', 'ফটো', 'photo', 'photos', 'picture', 'pictures', 'chobi', 'chhobi', 'foto']), hears(['রাখ', 'তুইলা', 'তুলে', 'তুলি', 'দেওয়া', 'দিয়ে', 'আপলোড', 'keep', 'store', 'save', 'upload', 'rakh*', 'tule', 'tuila', 'dewa', 'deya']), hears(['যাইব', 'যাইবো', 'যাবে', 'যায়', 'যাব নি', 'পারব', 'পারি', 'পারমু', 'can i', 'could i',
    'is it possible', 'jaibo', 'jabe', 'jay', 'parbo', 'pari'])] },
  { about: 'WhoJoins', all: [hears(['নার্স', 'ফার্মাসিস্ট', 'টেকনিশিয়ান', 'টেকনোলজিস্ট', 'মেডিকেল স্টুডেন্ট', 'সেবিকা', 'প্যারামেডিক', 'ধাত্রী', 'পল্লী চিকিৎসক', 'nurse', 'pharmacist', 'technician', 'medical student', 'paramedic', 'midwife']), hears(['যোগ', 'জয়েন', 'কাজ কর', 'আবেদন', 'চাকরি', 'join', 'apply', 'work', 'jog', 'jogdan', 'register', 'job', 'kaj kor*'])] },
  { about: 'NotADoctor', all: [hears(['রোবট', 'মেশিন', 'কম্পিউটার', 'আসল ডাক্তার', 'সত্যিকারের ডাক্তার', 'সত্যি ডাক্তার', 'এআই', 'এ আই', 'মানুষ নাকি', 'robot', 'machine', 'real doctor', 'real daktar', 'asol daktar', 'asol doctor', 'sotti daktar', 'human', 'ai', 'bot']), hears(['নাকি', 'কি$', 'কী$', 'না$', 'কে$', 'কথা বল', 'এইটা', 'এটা', 'তুমি', 'আপনি', 'naki', 'ki', 'eta', 'eita', 'tumi', 'apni', 'is', 'are', 'or', 'who', 'talking'])] },
  { about: 'NotADoctor', all: [hears(['ডাক্তারের মতো', 'ডাক্তারের মত', 'ডাক্তারের বদলে', 'ডাক্তার ছাড়াই', 'ডাক্তার ছাড়া', 'ডাক্তারের কাছে যাওয়া লাগব', 'ডাক্তারের কাছে না গেলে', 'daktarer moto', 'doctorer moto', 'doctor er moto', 'like a doctor', 'like doctor', 'instead of a doctor', 'instead of doctor', 'replace', 'doctor chara', 'daktar chara']), hears(['ওষুধ', 'ঔষধ', 'লেইখা', 'লিখে দ', 'চিকিৎসা', 'যাওয়া লাগব', 'medicine', 'medicines', 'prescribe', 'prescription', 'treat', 'treatment', 'likhe', 'oshudh*', 'osudh*', 'jaite hobe', 'jete hobe'])] },
  { about: 'Safe', early: true, all: [hears(['প্রেসার', 'ডায়াবেটিস', 'সুগার', 'হার্টের', 'কিডনি', 'গর্ভ', 'পোয়াতি', 'প্রেগন্যান্ট', 'প্রেগনেন্ট', 'অ্যালার্জি', 'এলার্জি', 'হাঁপানি', 'গ্যাস্ট্রিক', 'বুকের দুধ', 'লিভার', 'pressure', 'presar', 'diabet*', 'heart', 'kidney', 'pregnan*', 'allergy', 'asthma', 'breastfeed*', 'gastric', 'liver', 'ulcer', 'বয়স্ক', 'অন্য ওষুধ', 'other medicine*', 'onno oshudh*']), hears(['ওষুধ', 'ঔষধ', 'ট্যাবলেট', 'বড়ি', 'নাপা', 'প্যারাসিটামল', 'সিরাপ', 'medicine', 'medicines', 'tablet', 'tablets', 'napa', 'paracetamol', 'oshudh*', 'osudh*', 'এইগুলা', 'এগুলা', 'এটা', 'এইটা']), hears(['ক্ষতি', 'অসুবিধা', 'সমস্যা হ', 'খাওয়া যাব', 'খাওয়া যাই', 'খাইতে পার', 'খেতে পার', 'খাইলে', 'খেলে', 'সাইড ইফেক্ট', 'নিরাপদ', 'harm*', 'safe', 'side effect*', 'can i take', 'can he take', 'can she take', 'can i give', 'is it ok', 'any problem', 'khoti', 'osubidha', 'khawa jabe', 'khaoa jabe', 'khete par*', 'khaite par*', 'khele', 'khaile'])] },
  { about: 'Antibiotic', all: [hears(['অ্যান্টিবায়োটিক', 'এন্টিবায়োটিক', 'এন্টিবায়টিক', 'এন্টিবাইটিক', 'antibiotic', 'antibiotics', 'antibayotik', 'entibiotic']), hears(['খাব', 'খামু', 'খাইতাম', 'খাওয়া', 'খেতে', 'লাগবে', 'লাগব', 'দিব', 'দিমু', 'নাকি', 'কোন', 'take', 'need', 'should', 'which', 'give', 'khabo', 'khamu', 'khawa', 'khaoa', 'khete', 'lagbe', 'dibo', 'dimu', 'naki', 'kon'])] },
  { about: 'MapNumbers', at: /^\/nearby$/, all: [hears(['নম্বর', 'নাম্বার', 'সংখ্যা', 'গোল', 'চিহ্ন', 'আইকন', 'রং$', 'number', 'numbers', 'circle', 'circles', 'icon', 'icons', 'colour', 'color', 'gol', 'nambar', 'songkha']), hears(['কিসের', 'মানে', 'বুঝি না', 'বুঝতেছি না', 'বুঝলাম না', 'কী$', 'mean', 'means', 'what are', 'what is', 'kiser', 'mane', 'bujhi na', 'bujhtesi na', 'bujhlam na'])], not: hears(['ফোন', 'phone', 'call', 'কল$']) },
  { about: 'Unit', early: true, all: [hears(['বার্ন ইউনিট', 'বার্ন ওয়ার্ড', 'ডায়ালাইসিস', 'ডায়ালিসিস', 'সিসিইউ', 'কেমো', 'রেডিওথেরাপি', 'burn unit', 'burn ward', 'dialysis', 'dayalisis', 'ccu', 'chemo', 'chemotherapy', 'radiotherapy']), hears(['কোন', 'আছে', 'কোথায়', 'কই$', 'হয়', 'করায়', 'করা যায়', 'কাছে', 'কাছাকাছি', 'which', 'where', 'have', 'has', 'near', 'nearby', 'kon', 'ache', 'ase', 'kothay', 'koi', 'hoy', 'kase', 'kache'])] },
  { about: 'Emergency', early: true, all: [hears(['ইমার্জেন্সি', 'ইমারজেন্সি', 'এমার্জেন্সি', 'জরুরি বিভাগ', 'emergency', 'imarjensi']), hears(['কোনটায়', 'কোনটাতে', 'কোনটার', 'কোন হাসপাতালে', 'কোন হসপিটালে', 'কোথায় আছে', 'কোথায় খোলা', 'টোয়েন্টি ফোর', 'চব্বিশ ঘণ্টা', 'চব্বিশ ঘন্টা', '২৪ ঘণ্টা', '২৪ ঘন্টা', '২৪ আওয়ার', 'which one', 'which hospital', 'which of', '24 hours', '24 hour', 'twenty four', 'kontay', 'kontate', 'kon hospital', 'kothay ache', 'kothay ase', '24 ghonta'])], not: hears(['আমার ইমার্জেন্সি', 'my emergency', 'it is an emergency', 'its an emergency', 'নাম্বার', 'নম্বর', 'number', 'nambar*', 'numbar*', 'nomber*', 'nombor*']) },
  { about: 'Bed', all: [hears(['আইসিইউ', 'আই সি ইউ', 'বেড$', 'বেডের', 'কেবিন', 'সিট$', 'icu', 'nicu', 'bed', 'beds', 'cabin', 'seat']), hears(['খালি', 'ফাঁকা', 'পাওয়া', 'পাব', 'আছে', 'জানা', 'কোন', 'free', 'available', 'empty', 'which', 'have', 'has', 'any', 'khali', 'faka', 'pabo', 'paoa', 'ase', 'ache', 'kon'])], not: hears(['বেড রেস্ট', 'bed rest', 'ফোন লাগা', 'ফোন দ', 'ফোন কর', 'ফোন মার', 'কল দ', 'কল কর', 'কল লাগা', 'call them', 'call here', 'phone them', 'ring them', 'phone dao', 'phone den', 'phone koro', 'phone kor*', 'call dao', 'call den', 'call koro', 'call kor*']) },
  { about: 'Blood', early: true, all: [hears(['রক্ত লাগবে', 'রক্ত লাগব', 'রক্ত দরকার', 'রক্তদাতা', 'রক্ত দাতা', 'ব্লাড ডোনার', 'ব্লাড ব্যাংক', 'ব্লাড লাগব', 'ব্লাড লাগবে', 'ব্লাড দরকার', 'রক্ত কোথায়', 'রক্ত পাব', 'পজিটিভ রক্ত', 'নেগেটিভ রক্ত', 'পজিটিভ ব্লাড', 'নেগেটিভ ব্লাড', 'need blood', 'blood donor', 'blood bank', 'blood needed', 'positive blood', 'negative blood', 'rokto lagbe', 'rokto dorkar', 'blood lagbe', 'blood dorkar', 'rokto kothay', 'rokto pabo', 'roktodata'])], not: hears(['পড়ছে', 'পড়তেছে', 'বের', 'পরীক্ষা', 'bleeding', 'porche', 'porse', 'test']) },
  { about: 'Vaccine', all: [hears(['টিকা', 'ভ্যাকসিন', 'ইপিআই', 'vaccine', 'vaccines', 'vaccination', 'tika', 'epi', 'টিটি']), hears(['কবে', 'কখন', 'কোথায়', 'কই$', 'কয়টা', 'কোনটা', 'কোন টিকা', 'কোন ভ্যাকসিন', 'দিতে হ', 'দেয়', 'দিব', 'when', 'where', 'which', 'schedule', 'kobe', 'kokhon', 'kothay', 'koi', 'koyta', 'kon tika', 'konta', 'kon vaccine', 'dite hoy', 'dite hobe', 'dey', 'dibo'])], not: hears(['কার্ড', 'card', 'কামড়', 'কামড়', 'কামরা', 'bit$', 'bite', 'bitten', 'kamor*', 'kamr*', 'kamur*']) },
  { about: 'Pharmacy', all: [hears(['ফার্মেসি', 'ওষুধের দোকান', 'ঔষধের দোকান', 'অষুধের দোকান', 'pharmacy', 'farmesi', 'farmecy', 'pharmesi', 'drug store', 'medicine shop', 'oshudher dokan', 'osudher dokan', 'oshuder dokan', 'medical store'])] },
  { about: 'Pharmacy', all: [MEDICINE, hears(['কোথায় পাব', 'কোথায় পাওয়া', 'কই পাব', 'কই পামু', 'কোথায় পামু', 'কোথায় কিন', 'কোথা থেকে কিন', 'কিনব', 'কিনমু', 'কিনতে', 'where can i buy', 'where can i get', 'where to buy', 'where do i buy', 'kothay pabo', 'kothay paoa', 'koi pabo', 'koi pamu', 'kinbo', 'kinmu', 'kinte'])] },
  { about: 'NoContacts', early: true, all: [NUMBER, hears(['সেভ', 'রাখ', 'লিখে', 'লেইখা', 'save', 'keep', 'store', 'add', 'rakh*', 'sev*']), FAMILY], not: (said) => HOSPITAL(said) || DOCTOR(said) },
  { about: 'CannotCall', all: [FAMILY, CALL], not: (said) => HOSPITAL(said) || DOCTOR(said) || NUMBER(said) || hears(['দেন ভাই', 'দেন তো ভাই', 'দাও ভাই', 'দাও তো ভাই', 'দিন ভাই', 'করেন ভাই', 'করেন তো ভাই', 'করো ভাই', 'করো তো ভাই', 'den vai', 'den to vai', 'dao vai', 'dao to vai', 'koren vai', 'koro vai', 'den bhai', 'den to bhai', 'dao bhai', 'dao to bhai'])(said) },
  { about: 'Now', at: /^\/(?:teleconsultation|appointments)/, all: [hears(['এখনই', 'এক্ষুনি', 'এখন কেউ', 'এই মুহূর্তে', 'এহনই', 'right now', 'immediately', 'at this moment', 'available now', 'ekhoni', 'ekhuni', 'ekhon keu', 'wait till tomorrow', 'wait until tomorrow'])], not: hears(['বুক কর', 'book']) },
  { about: 'Woman', all: [DOCTOR, hears(['মহিলা ডাক্তার', 'মহিলা ডক্টর', 'মেয়ে ডাক্তার', 'লেডি', 'নারী ডাক্তার', 'মহিলা', 'lady', 'female', 'woman doctor', 'women doctor', 'mohila', 'meye doctor', 'meye daktar'])], not: hears(['গাইনি', 'gyn*', 'স্ত্রীরোগ']) },
  { about: 'Guest', all: [hears(['গেস্ট', 'অতিথি', 'guest', 'gest']), hears(['কেন', 'দেখায়', 'মানে', 'নাম', 'why', 'mean', 'name', 'keno', 'dekhay', 'mane', 'nam'])] },
  { about: 'Family', at: /^\/family/, all: [EVERYBODY, WRITE_THEM] },
  { about: 'Far', all: [FAMILY, MEDICINE, hears(['খবর', 'গ্রামে', 'দূরে', 'দেশের বাড়ি', 'এখান থেকে', 'এইখান থেকে', 'ফোন থেকে', 'far', 'village', 'from here', 'from my phone', 'track', 'follow', 'khobor', 'grame', 'dure', 'ekhan theke'])] },
  { about: 'Training', at: /^\/first-aid/, all: [hears(['প্রশিক্ষণ', 'ট্রেনিং', 'training', 'trening', 'proshikkhon', 'course', 'কোর্স']), (said) => WHERE(said) || HOW(said) || WHEN(said) || hears(['দেয়', 'করব', 'করতে', 'শিখ', 'dey', 'korbo', 'shikh*', 'learn'])(said)] },
  { about: 'Box', at: /^\/first-aid/, all: [hears(['বক্স', 'বাক্স', 'বাক্সে', 'কিট$', 'কিটে', 'ব্যাগে', 'box', 'kit', 'baksho*', 'bakso*', 'bokse*']), hears(['কী কী', 'কি কি', 'কী রাখ', 'কি রাখ', 'কী থাক', 'কি থাক', 'কী লাগ', 'কি লাগ', 'লিস্ট', 'তালিকা', 'list', 'what', 'ki ki', 'ki rakh*', 'ki thak*', 'ki lag*'])] },
];

/** Every question that has an answer (replies.js: "fact" + the name), for the tests. */
export const FACT_NAMES = [...new Set([...FACTS.map((fact) => fact.about), 'Dose'])];

/** Whether a word list is heard in any of the ways a sentence can be read. */
const readingsOf = (text) => {
  const said = fold(text);
  const standard = fold(standardBangla(text));
  return [...new Set([said, asEnglish(said), standard, asEnglish(standard)])];
};
const speaksOf = (readings, idea) => readings.some((reading) => idea(reading));
const allOf = (readings, ideas) => ideas.every((idea) => speaksOf(readings, idea));

/* "1+1+1 mane ki?": what the page writes, in words. */
const MEANS = hears(['মানে', 'অর্থ', 'কী বুঝ', 'কি বুঝ', 'বুঝি না', 'বুঝলাম না', 'mane', 'mean', 'means', 'meaning', 'bujhi na', 'bujhlam na', 'what is']);
const THREE_TIMES = /(\d|½)\s*[+＋]\s*(\d|½)\s*[+＋]\s*(\d|½)/;

/**
 * A question about the app itself, or about something it cannot do: { kind: 'answer', about, … }, or null. `early`: only those that must be
 * asked for before an injury or an illness is looked for in the same words ("এক্সরের ছবি দিলে কইতে পারবেন হাড্ডি ভাঙছে কিনা").
 */
export function factAsked(text, { path = '/', early = false } = {}) {
  const readings = readingsOf(text);
  const dose = fold(text) && String(text).normalize('NFC').replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x9e6).match(THREE_TIMES);
  if (dose && timesOfDose(text).length && speaksOf(readings, MEANS)) return { kind: 'answer', about: 'Dose', dose: dose.slice(1, 4) };
  const fact = FACTS.find((one) => (!early || one.early) && (!one.at || one.at.test(path)) && allOf(readings, one.all) && !(one.not && speaksOf(readings, one.not)));
  return fact ? { kind: 'answer', about: fact.about } : null;
}

/* ---------- a page asked for by what is on it ---------- */
const BOOKS = hears(['বুক কর', 'বুকিং', 'সিরিয়াল দ', 'সিরিয়াল লাগ', 'সিরিয়াল চাই', 'book', 'serial den', 'serial dao', 'serial lagbe']);
/* A paper that is to be put away: "আব্বার টেস্টের একটা রিপোর্ট আছে, এটা রাখব". Its form asks for the rest. */
const PUT_AWAY = hears(['রাখব', 'রাখবো', 'রাখমু', 'রাখুম', 'রাখতে', 'রাখতাম', 'রাখি$', 'রেখে দ', 'রাইখা দ', 'তুলে রাখ', 'তুইলা রাখ', 'তুলে দ', 'জমা রাখ', 'সেভ', 'আপলোড', 'ঢুকা', 'ঢোকা', 'rakhbo', 'rakhte', 'rakhmu', 'rakhum', 'rekhe d*', 'save', 'upload', 'keep', 'store', 'put']);
const PAGES = [
  { path: '/documents/new', all: [PAPER, PUT_AWAY], not: (said) => GONE(said) || hears(['মনে রাখ', 'mone rakh*', 'রাখছি', 'রেখেছি', 'হেলথ রিপোর্ট', 'স্বাস্থ্য রিপোর্ট', 'health report', 'pdf', 'পিডিএফ', 'দেখা', 'দেখি', 'দেখব', 'সেভ করা', 'রাখা', 'ওপেন', 'খোল', 'খুল', 'dekha*', 'dekhi', 'show', 'see', 'saved', 'open', 'khol*', 'khul*', 'rakha'])(said), next: true },
  // What is still to be taken today, and at what hours medicines are taken.
  { path: '/my-health/today', all: [MEDICINE, MISSING], sure: true },
  { path: '/reminders', all: [MEDICINE, WHEN, TAKE], not: HOW, sure: true },
  { path: '/settings/delete-account', all: [hears(['অ্যাকাউন্ট', 'একাউন্ট', 'আইডি', 'account', 'akaunt', 'ekaunt', 'id']), hears(['মুছ', 'মুইছা', 'ডিলিট', 'রিমুভ', 'delete', 'remove', 'muche', 'muchhe', 'mucho'])], sure: true },
  { path: '/appointments', all: [(said) => DOCTOR(said) || VISIT(said), WHEN, hears(['আমার', 'দেখা করার', 'দেখানোর', 'দেখাব', 'কথা ছিল', 'কথা$', 'নিছি', 'নিয়েছি', 'বুক করছি', 'my', 'amar', 'dekha korar', 'dekhanor', 'booked', 'nisi', 'niyechi', 'i have'])], not: hears(['বসে', 'বসেন', 'খালি', 'bose', 'boshe', 'khali', 'available']) },
  { path: '/my-health/visit', all: [DOCTOR, hears(['গুছিয়ে', 'গুছায়', 'গুছাইয়া', 'প্রস্তুতি', 'কী বলব', 'কি বলব', 'কি কি বল', 'কী কী বল', 'কি কমু', 'বলার ছিল', 'প্রশ্ন', 'জিজ্ঞেস', 'জিগা', 'prepare', 'preparation', 'prepared', 'questions', 'question', 'what to ask', 'what to say', 'gucha*', 'gochay*', 'ki bolbo', 'ki ki bol*', 'jigges*', 'jigga*', 'proshno*', 'prosno*', 'prostuti'])], not: BOOKS },
  { path: '/first-aid/readiness', all: [hears(['প্রস্তুতি', 'প্রস্তুত', 'রেডিনেস', 'প্রিপারেশন', 'চেকলিস্ট', 'readiness', 'preparedness', 'preparation', 'prepared', 'checklist', 'prostuti', 'prostut']), hears(['বিপদ', 'জরুরি', 'ইমার্জেন্সি', 'এমার্জেন্সি', 'প্রাথমিক', 'ফার্স্ট এইড', 'দুর্ঘটনা', 'emergency', 'first aid', 'accident', 'bipod*', 'joruri', 'emarjensi'])], not: DOCTOR, sure: true },
  // One paper with everything about the person's health on it, to show a doctor.
  { path: '/report', all: [hears(['রিপোর্ট', 'সামারি', 'পিডিএফ', 'report', 'riport', 'summary', 'pdf']), hears(['সব তথ্য', 'সব কিছু', 'সবকিছু', 'স্বাস্থ্যের সব', 'একসাথে', 'এক সাথে', 'এক জায়গায়', 'এক পাতায়', 'all my health', 'all my information', 'all the information', 'my health information', 'everything', 'one report',
    'sob tottho', 'sob kichu', 'sobkichu', 'eksathe', 'ek sathe', 'ek jaygay'])], not: (said) => GONE(said) || hears(['মুছ', 'ডিলিট', 'delete', 'remove', 'muche', 'mucho', 'রক্ত', 'blood', 'টেস্ট', 'test'])(said) },
  { path: '/documents', all: [PAPER, (said) => KEPT(said) || GONE(said) || OLD(said)], not: hears(['health report', 'স্বাস্থ্য রিপোর্ট', 'হেলথ রিপোর্ট', 'pdf', 'পিডিএফ', 'যোগ', 'নতুন', 'new', 'add']) },
  { path: '/saved', all: [KEPT, (said) => HOSPITAL(said) || DOCTOR(said) || hears(['যেগুলা', 'যেগুলো', 'ওইগুলা', 'ওগুলা', 'সেগুলা', 'সেগুলো', 'জায়গা', 'গাইড', 'jegula', 'jegulo', 'oigula', 'segula', 'places', 'guide', 'guides'])(said), (said) => GONE(said) || FIND(said) || WHERE(said)] },
  // "আমার ওষুধ কোথায়", "amar osudh gula dekhao": the person's own medicines are the reminders.
  { path: '/reminders', all: [MEDICINE, hears(['আমার', 'আমাগো', 'আমাদের', 'my', 'amar', 'amr', 'amader']), (said) => WHERE(said) || GONE(said) || hears(['দেখাও', 'দেখান', 'দেখি', 'show', 'see', 'dekhao', 'dekhan', 'dekhi'])(said)], not: (said) => HOW(said) || hears(['জন্য', 'কোন', 'for', 'which', 'jonno', 'kon', 'কিনব', 'পাওয়া', 'পাব', 'পামু', 'পাইতাম', 'pabo', 'pamu', 'paoa', 'buy'])(said) },
  // "ডিউটির জন্য হাসপাতালে যাইতে পারি না, অনলাইনে কি ডাক্তার দেখানো যায়": the doctors of the app, and no hospital.
  { path: '/teleconsultation', all: [DOCTOR, hears(['অনলাইন', 'ভিডিও কল', 'ভিডিওতে', 'ঘরে বসে', 'ঘরে বইসা', 'বাসায় বসে', 'বাসায় বইসা', 'বাড়িতে বসে', 'বাড়িত বইসা', 'online', 'video call', 'from home', 'at home', 'ghore bose', 'ghore boshe', 'basay bose', 'basay boshe', 'barite bose'])], sure: true },
];
/** A page of the app, told by what the sentence speaks of, or null: { path, sure }. `sure`: it is meant even when an illness was not named. */
export function pageAsked(text) {
  const readings = readingsOf(text);
  const page = PAGES.find((one) => allOf(readings, one.all) && !(one.not && speaksOf(readings, one.not)));
  return page ? { path: page.path, sure: Boolean(page.sure), ...(page.next ? { next: text.trim() } : {}) } : null;
}

/* ---------- what this page is, how things are kept on it, where they went ---------- */
const WHAT_FOR = hears(['কিসের', 'কী লেখে', 'কি লেখে', 'কী লিখে', 'কি লিখে', 'কী লিখব', 'কি লিখব', 'কী কাজ', 'কি কাজ', 'কাজ কী', 'কাজ কি', 'কী রাখে', 'কি রাখে', 'কী থাকে', 'কি থাকে', 'কী হয়', 'কি হয়', 'কেন লাগে', 'দিয়ে কী', 'দিয়ে কি', 'kiser', 'ki lekhe', 'ki likhe', 'ki likhbo', 'ki kaj', 'ki rakhe', 'ki thake', 'ki hoy', 'diye ki', 'what is this', 'what s this', 'what does this', 'what for', 'used for', 'what do i write', 'what goes here']);
const KEEP = hears(['রাখে', 'রাখব', 'রাখমু', 'রাখা যায়', 'রাখতে', 'রাখন', 'জমা', 'যোগ কর', 'লেখে', 'rakhe', 'rakhbo', 'rakhbe', 'rakha jay', 'rakhte', 'joma', 'add', 'keep', 'save', 'store', 'put', 'lekhe']);
/** "এইটা কিসের খাতা এইখানে কি লেখে", "kichui to nai ekhane rakhe kemne", "যে হাসপাতাল রাখছিলাম ওইটা গেল কই": the page is asked about. */
export function pageHelpAsked(text, { hasLines = false, elsewhere = false } = {}) {
  const readings = readingsOf(text);
  if (allOf(readings, [THIS, WHAT_FOR])) return true;
  if (allOf(readings, [HOW, KEEP]) && speaksOf(readings, (said) => THIS(said) || GONE(said))) return true;
  return !hasLines && speaksOf(readings, GONE) && speaksOf(readings, (said) => KEPT(said) || (!elsewhere && (MINE(said) || HOW(said)) && !HOSPITAL(said) && !DOCTOR(said))); // "আমার শিশুর জ্বর, হাসপাতাল কই" asks for a hospital
}

/* ---------- somebody of the family ---------- */
/* "হেরে এইহানে ঢুকাইতে চাই", "put her in here": the person, whatever else was told before it. */
const HIM_IN_HERE = hears(['তাকে এখানে', 'তাকে এইখানে', 'তারে এখানে', 'তারে এইখানে', 'হেরে এইহানে', 'হেরে এইখানে', 'হেরে এখানে', 'ওনাকে এখানে', 'ওনাকে এইখানে', 'উনাকে এখানে', 'উনাকে এইখানে', 'ওনারে এইখানে', 'উনারে এইখানে', 'ওকে এখানে', 'ওরে এইখানে', 'ওরে এখানে', 'her in here', 'him in here', 'them in here', 'her here', 'him here', 'them here',
  'oke ekhane', 'ore ekhane', 'ore eikhane', 'take ekhane', 'tare eikhane', 'onake ekhane', 'onare eikhane', 'unake ekhane']);
/* "আম্মুকে … অ্যাড": the one who is added. */
const AS_THE_ONE = new RegExp(`^(?!${fold('আমা')}).+(?:${['কে', 'রে'].map(fold).join('|')})$|^(?!amake|amare).+(?:ke|re)$`);
const addsSomebody = (reading) => reading.split(' ').some((word) => AS_THE_ONE.test(word) && FAMILY(word));
const TO_ADD = hears(['ঢুকাইতে চাই', 'ঢুকাতে চাই', 'ঢোকাতে চাই', 'ঢুকাব', 'ঢুকামু', 'dhukaite chai', 'dhukate chai', 'dhukabo', 'put her in', 'put him in', 'যোগ', 'অ্যাড', 'এড$', 'রাখতে চাই', 'রাখতাম', 'রাখতে চাইতেছি', 'রাখতে চাচ্ছি', 'রাখব', 'নামে…খুল', 'প্রোফাইল', 'নাম লেখ', 'add', 'profile', 'jog', 'rakhte chai', 'rakhbo', 'name…khul*', 'nam…khul*']);
const A_PROFILE = hears(['প্রোফাইল', 'পরিবারে', 'ফ্যামিলিতে', 'নামে…খুল', 'profile', 'family te', 'poribare', 'to my family', 'to the family', 'name…khul*', 'nam…khul*']);
const NOT_ADDING = (said) => PAPER(said) || MEDICINE(said) || NUMBER(said) || DOCTOR(said) || HOSPITAL(said);
/** Whose profile is to be made: { kind: 'person', relation }, or null. On the family's own screens "আম্মারে রাখতে চাই" is enough; elsewhere a profile has to be spoken of. */
export function personAsked(text, { path = '/' } = {}) {
  const readings = readingsOf(text);
  if (!allOf(readings, [FAMILY, TO_ADD]) || (speaksOf(readings, NOT_ADDING) && !speaksOf(readings, HIM_IN_HERE))) return null;
  if (!path.startsWith('/family') && !speaksOf(readings, A_PROFILE) && !speaksOf(readings, addsSomebody)) return null;
  return { kind: 'person', relation: relationSaid(text) };
}
const CARED_FOR = hears(['দেখাশোনা', 'দেখাশুনা', 'সেবা করি', 'care for', 'caring for', 'take care', 'look after', 'dekhashona', 'dekhashuna']);
/** Who somebody is to the person, as the "Relationship" box has it: 'parent', 'family', 'care', or ''. */
export function relationSaid(text) {
  const readings = readingsOf(text);
  if (speaksOf(readings, CARED_FOR)) return 'care';
  if (speaksOf(readings, PARENT)) return 'parent';
  return speaksOf(readings, FAMILY) ? 'family' : '';
}
/* The words for one and the same person: "আম্মারটা" is about the profile that is called "মা". */
const KIN = [
  ['মা', 'আম্মা', 'আম্মু', 'আম্মি', 'আম্মাজান', 'মাদার', 'মাম্মি', 'ma', 'maa', 'amma', 'ammu', 'ammi', 'mother', 'mom', 'mum'],
  ['বাবা', 'বাপ', 'আব্বা', 'আব্বু', 'আব্বাজান', 'ফাদার', 'baba', 'bap', 'abba', 'abbu', 'father', 'dad'],
  ['স্ত্রী', 'বউ', 'বৌ', 'ওয়াইফ', 'wife', 'bou', 'bow', 'stri'], ['স্বামী', 'জামাই', 'হাজব্যান্ড', 'husband', 'shami', 'sami', 'jamai'],
  ['ছেলে', 'পোলা', 'son', 'chele', 'chhele', 'pola'], ['মেয়ে', 'মাইয়া', 'daughter', 'meye', 'maiya'],
  ['ভাই', 'ভাইয়া', 'brother', 'bhai', 'vai', 'bhaiya'], ['বোন', 'আপা', 'আপু', 'sister', 'bon', 'apa', 'apu'],
  ['দাদা', 'dada'], ['নানা', 'nana'], ['দাদি', 'দাদী', 'দাদু', 'dadi', 'dadu'], ['নানি', 'নানী', 'নানু', 'nani', 'nanu'],
].map((words) => words.map(fold));
const KIN_ENDINGS = ['য়েরটা', 'য়েরটি', 'েরটা', 'েরটি', 'রটা', 'রটি', 'য়ের', 'ের', 'র', 'কে', 'রে', 'টা'].map(fold);
/** Who of the family is spoken of, as places in the list above: [] when nobody is. */
export function kinSaid(text) {
  const forms = fold(text).split(' ').flatMap((word) => [word, ...KIN_ENDINGS.filter((end) => word.endsWith(end) && word.length > end.length).map((end) => word.slice(0, -end.length))]);
  return KIN.flatMap((words, i) => (forms.some((form) => words.includes(form)) ? [i] : []));
}
/** "Where?", in any of the ways people ask it. */
export const asksWhere = (text) => speaksOf(readingsOf(text), (said) => WHERE(said) || AROUND_HERE(said));
/* A doctor wanted near by, to go to: "barisal sadar er ashe pashe valo kono shishu doctor ase?". Veda's doctors see people by video. */
const IN_PERSON = hears(['কাছাকাছি', 'আশেপাশে', 'ধারে কাছে', 'ধারেকাছে', 'কাছের ডাক্তার', 'কাছের ডক্টর', 'এলাকায়', 'near me', 'nearby', 'nearest', 'around here', 'close by', 'kachakachi', 'kasakasi', 'ashe pashe', 'ase pase', 'asepase', 'ashepashe', 'dhare kache', 'kacher doctor', 'kacher daktar', 'kaser doctor', 'kaser daktar', 'elakay', 'elakai']);
export const wantsInPerson = (text) => speaksOf(readingsOf(text), IN_PERSON);
export const namesFamily = (text) => speaksOf(readingsOf(text), FAMILY);
export const namesDoctor = (text) => speaksOf(readingsOf(text), DOCTOR);
export const namesHospital = (text) => speaksOf(readingsOf(text), HOSPITAL);

/* ---------- alerts that are spoken ---------- */
const SPOKEN = hears(['ভয়েস অ্যালার্ট', 'ভয়েস এলার্ট', 'মুখে বল', 'মুখে মুখে', 'মুখে কইয়া', 'মুখে ক', 'কথা বলে মনে', 'voice alert', 'voice alerts', 'spoken alert', 'spoken alerts', 'say it aloud', 'speak the reminder', 'mukhe bol*', 'mukhe mukhe', 'mukhe koi*']);
const TURN_ON = hears(['অন কর', 'অন করে', 'অন কইরা', 'অন রাখ', 'চালু', 'on', 'enable', 'turn on', 'start', 'chalu', 'on koro', 'on kore']);
const TURN_OFF = hears(['অফ', 'বন্ধ', 'off', 'disable', 'stop', 'bondho', 'বাদ']);
const TRY_IT = hears(['টেস্ট', 'কেমন শোনা', 'কেমন শুনা', 'কেমন লাগে', 'ট্রাই', 'পরীক্ষা কর', 'test', 'try', 'how it sounds', 'how does it sound', 'how it sound', 'kemon shona*', 'kemon suna*', 'try kor*']);
const IS_THERE = hears(['নি$', 'নাকি$', 'কি$', 'পারে', 'পারব', 'আছে নি', 'আছে কি', 'আছে নাকি', 'আছেনি', 'আছে$', 'এমন কিছু', 'করা যায়', 'is there', 'can it', 'can you', 'ase ni', 'ache ki', 'ase ki', 'ache naki', 'ase naki', 'naki', 'ni', 'ki', 'emon kichu', 'emon kisu', 'kora jay']);
const TO_SPEAK = hears(['বলবে', 'বলব', 'বলুক', 'বলেন', 'কইব', 'কউক', 'ডাক', 'speak', 'talk', 'say', 'announce', 'bolbe', 'boluk', 'bolen']);
const ONLY = hears(['শুধু', 'কেবল', 'খালি$', 'only', 'just', 'shudhu', 'sudhu']);
const KINDS_OF_ALERT = [['medicine', MEDICINE], ['appointment', VISIT], ['followup', hears(['ফলো আপ', 'ফলোআপ', 'follow up', 'followup'])], ['care', hears(['স্বাস্থ্যসংক্রান্ত', 'কাজ$', 'কাজের', 'care task', 'care tasks', 'task', 'tasks'])]];
const NOT_ALOUD = hears(['মানুষের সামনে', 'সবার সামনে', 'লোকের সামনে', 'অন্য মানুষ', 'যেন না বল', 'যেন না শোন', 'যেন না শুন', 'না বলে$', 'না বলুক', 'নাম গোপন', 'in front of', 'other people', 'others', 'privately', 'manusher samne', 'sobar samne', 'loker samne', 'jeno na bol*', 'jeno na shun*', 'na bole']);
const A_NAME = hears(['নাম', 'ওষুধ', 'ঔষধ', 'name', 'names', 'nam', 'medicine', 'medicines', 'oshudh*', 'osudh*', 'oshuder*']);
const PLAY = hears(['প্লে', 'শোনাও', 'শোনান', 'শুনাও', 'শুনান', 'শুনি', 'শুনে দেখ', 'বাজাও', 'বাজান', 'বাজাইয়া', 'play', 'sample', 'preview', 'let me hear', 'shonao', 'sunao', 'shunao', 'bajao', 'bajan']);
/** What is wanted of the spoken alerts: { kind: 'alerts', on, only, hush, offer, play }, or null. */
export function alertsAsked(text, { path = '/' } = {}) {
  const readings = readingsOf(text);
  const here = path.startsWith('/settings/voice-alerts');
  const says = (idea) => speaksOf(readings, idea);
  // "only the medicine one should speak, not the others": which of them, before what must not be said before people.
  if (here && says(ONLY)) { const kind = KINDS_OF_ALERT.find(([, idea]) => says(idea)); if (kind && (says(TURN_ON) || says(TO_SPEAK))) return { kind: 'alerts', only: kind[0] }; }
  if (here && says(NOT_ALOUD) && says(A_NAME)) return { kind: 'alerts', hush: true };
  if (here && says(ONLY)) { const kind = KINDS_OF_ALERT.find(([, idea]) => says(idea)); if (kind && (says(TURN_ON) || says(TURN_OFF))) return { kind: 'alerts', only: kind[0] }; }
  if (says(SPOKEN)) {
    if (says(TURN_OFF)) return { kind: 'alerts', on: false };
    if (says(TURN_ON)) return { kind: 'alerts', on: true };
    if (says(IS_THERE)) return { kind: 'alerts', offer: true };
  }
  if (here && (says(PLAY) || says(TRY_IT))) return { kind: 'alerts', play: true };
  return null;
}

/* "খালি টুংটাং আওয়াজ দেয় এইটা বন্ধ করেন": the phone's messages. */
const SOUND = hears(['আওয়াজ', 'শব্দ', 'টুংটাং', 'টুং টাং', 'টিংটিং', 'নোটিফিকেশন', 'sound', 'sounds', 'noise', 'awaj*', 'aoyaj*', 'shobdo*', 'sobdo*', 'notification', 'notifications', 'notificetion']);
const STOP_IT = hears(['বন্ধ', 'অফ', 'থামা', 'বাদ দ', 'চাই না', 'লাগবে না', 'লাগব না', 'stop', 'off', 'mute', 'disable', 'bondho', 'thama*', 'chai na', 'lagbe na']);
export const soundsOffAsked = (text) => allOf(readingsOf(text), [SOUND, STOP_IT]);

/* ---------- doctors ---------- */
const AT_WORK = hears(['বসে', 'বসেন', 'থাকে', 'থাকেন', 'খালি', 'ফাঁকা', 'পাওয়া যায়', 'পাওয়া যাবে', 'পাব', 'দেখে$', 'দেখেন', 'রোগী দেখ', 'available', 'free', 'sit', 'sits', 'open', 'bose', 'boshe', 'bosen', 'khali', 'thake', 'thaken', 'pabo', 'paoa', 'dekhe', 'dekhen']);
const LESS = hears(['কম', 'সস্তা', 'এত টাকা', 'এতো টাকা', 'অনেক', 'বেশি', 'cheap', 'cheaper', 'cheapest', 'less', 'lower', 'too much', 'expensive', 'kom', 'sosta', 'eto taka', 'onek', 'beshi']);
const CHEAPEST = hears(['সবচেয়ে কম', 'সবচাইতে কম', 'সবথেকে কম', 'কম টাকা', 'কম খরচ', 'কম ভিজিট', 'সস্তা', 'cheapest', 'cheaper', 'lowest', 'sobcheye kom', 'shobcheye kom', 'sobtheke kom', 'kom taka*', 'sosta']);
const FEE = hears(['ফি$', 'ফিস', 'ভিজিট কত', 'ভিজিট নে', 'ভিজিট নি', 'ভিজিট লাগ', 'ভিজিট ফি', 'fee', 'fees', 'visit koto', 'visit fee', 'fi koto', 'fi']);
/** A question about the doctors in front of the person: { kind: 'doctor-fee', cheapest } or { kind: 'doctor-hours', text }, or null. */
export function doctorAsked(text, { path = '/' } = {}) {
  const readings = readingsOf(text);
  const says = (idea) => speaksOf(readings, idea);
  const here = path.startsWith('/teleconsultation');
  if ((here || says(DOCTOR)) && (says(FEE) || says(HOW_MUCH)) && !says(HOSPITAL)) return { kind: 'doctor-fee', cheapest: says(LESS), text };
  if (here && says(CHEAPEST)) return { kind: 'doctor-fee', cheapest: true, text };
  if (here && says(AT_WORK) && (weekdaySaid(text) >= 0 || says(WHEN) || says(hears(['আজ$', 'আজকে', 'কাল$', 'কালকে', 'today', 'tomorrow', 'aj', 'ajke', 'kal', 'kalke'])))) return { kind: 'doctor-hours', text };
  return null;
}

/* ---------- hospitals ---------- */
const TESTS = hears(['টেস্ট করা', 'টেস্ট কর', 'ইসিজি', 'ই সি জি', 'এক্সরে', 'এক্স রে', 'আল্ট্রাসনো', 'আল্ট্রাসাউন্ড', 'রক্ত পরীক্ষা', 'পরীক্ষা করা', 'ব্লাড টেস্ট', 'এমআরআই', 'সিটি স্ক্যান', 'ডায়াগনস্টিক', 'প্যাথলজি', 'ecg', 'xray', 'x ray', 'ultrasound', 'ultrasono*', 'blood test', 'mri', 'ct scan', 'diagnostic*', 'pathology', 'test kora*', 'test kor*', 'lab test', 'get tested', 'rokto porikkha', 'porikkha kora*']);
const AROUND_HERE = hears(['কোথায়', 'কই$', 'কোনখানে', 'কাছে', 'কাছাকাছি', 'কাছের', 'আশেপাশে', 'ধারে কাছে', 'ধারেকাছে', 'কোন জায়গায়', 'where', 'near', 'nearby', 'nearest', 'around', 'kothay', 'koi', 'kase', 'kache', 'kacher', 'kachakachi', 'asepase', 'ashe pashe', 'ase pase', 'dhare kache']);
const PUBLIC = hears(['সরকারি', 'গভর্নমেন্ট', 'গভমেন্ট', 'গভঃ', 'government', 'govt', 'public', 'sorkari', 'sarkari', 'gov']);
const OPEN_NOW = hears(['খোলা আছে', 'খোলা থাকে', 'খোলা পাব', 'এখন খোলা', 'রাতে খোলা', '২৪ ঘণ্টা', '২৪ ঘন্টা', 'চব্বিশ ঘণ্টা', 'open now', 'open at this', 'is open', 'open right now', 'open 24', '24 hours', 'khola ase', 'khola ache', 'khola thake', 'ekhon khola', 'rate khola']);
/* "dengue test koto taka lage": the price of a test, which no page about the illness tells. */
const A_TEST = hears(['টেস্ট', 'পরীক্ষা', 'এক্সরে', 'ইসিজি', 'আল্ট্রা', 'স্ক্যান', 'test', 'tests', 'xray', 'x ray', 'ecg', 'ultra*', 'scan', 'mri', 'cbc', 'porikkha*', 'porikha*']);
/** What kind of place is wanted near by: { test, public, open }, each true or false. */
export function placeWishes(text) {
  const readings = readingsOf(text);
  return { test: allOf(readings, [TESTS, AROUND_HERE]) || allOf(readings, [A_TEST, HOW_MUCH]), public: speaksOf(readings, PUBLIC), open: speaksOf(readings, OPEN_NOW), price: speaksOf(readings, HOW_MUCH) };
}

/* "not clinic only hospital", "শুধু হাসপাতাল দেখাও ক্লিনিক না", "ডায়াগনস্টিক সেন্টারগুলা": which kind the list is to show (placeRules.js KINDS). */
const PLACE_KINDS = [
  ['community-clinic', ['কমিউনিটি ক্লিনিক', 'গ্রামের ক্লিনিক', 'community clinic', 'comunity clinic', 'gramer clinic']],
  ['diagnostic', ['ডায়াগনস্টিক', 'ডায়াগনসটিক', 'ডায়াগনষ্টিক', 'ডায়গনস্টিক', 'diagnostic', 'diagnostics', 'diagonostic', 'diagnostik']],
  ['health-centre', ['স্বাস্থ্যকেন্দ্র', 'স্বাস্থ্য কেন্দ্র', 'স্বাস্থ্য কমপ্লেক্স', 'health centre', 'health center', 'health complex', 'shastho kendro']],
  ['clinic', ['ক্লিনিক', 'clinic*', 'klinik*']],
  ['hospital', ['হাসপাতাল', 'হসপিটাল', 'হাসপাতল', 'hospital*', 'haspatal*', 'hospitol*', 'hashpatal*']],
].map(([id, words]) => [id, hears(words), hears(words.flatMap((word) => (/[a-z]/.test(word) ? [`not ${word}`, `no ${word}`, `${word} na`, `${word} noy`, `${word} bad`] : [`${word} না`, `${word} নয়`, `${word} বাদ`, `${word}গুলা না`, `${word}গুলো না`, `${word} লাগবে না`, `${word} লাগব না`])))]);
const ONLY_THAT = hears(['শুধু', 'শুধুমাত্র', 'খালি', 'কেবল', 'only', 'just', 'sudhu', 'shudhu', 'shudu', 'sudu', 'khali']);
const ALL_KINDS = hears(['সব জায়গা', 'সব ধরনের', 'সবগুলা', 'সবগুলো', 'সব দেখা', 'all places', 'every kind', 'all kinds', 'show all', 'sob dekha*', 'shob dekha*', 'sobgula', 'sobgulo']);
/* The words that only say what kind a place is, to be left out when its name is looked for: "popular diagnostic ase ni". */
export const KIND_WORDS = hears(['ডায়াগনস্টিক', 'ডায়াগনসটিক', 'ডায়াগনষ্টিক', 'ডায়গনস্টিক', 'সেন্টার', 'ক্লিনিক', 'কমিউনিটি', 'গ্রামের', 'স্বাস্থ্যকেন্দ্র', 'স্বাস্থ্য', 'কেন্দ্র', 'কমপ্লেক্স', 'diagnostic', 'diagnostics', 'diagonostic', 'diagnostik', 'center', 'centre', 'clinic*', 'klinik*', 'community', 'comunity', 'gramer', 'health', 'complex', 'shastho', 'kendro']);
/** The kind of place to show on the page of the map, 'all', or null when no kind was chosen. */
export function placeKindSaid(text) {
  const readings = readingsOf(text);
  const refused = PLACE_KINDS.filter(([, , not]) => speaksOf(readings, not)).map(([id]) => id);
  const named = PLACE_KINDS.filter(([id, is]) => !refused.includes(id) && speaksOf(readings, is)).map(([id]) => id);
  // "কমিউনিটি ক্লিনিক" is a clinic by its words too: the longer name is the one that was said.
  const [kind, other] = named[0] === 'community-clinic' || refused.includes('community-clinic') ? named.filter((id) => id !== 'clinic') : named;
  if (kind && !other && (refused.length || speaksOf(readings, ONLY_THAT))) return kind;
  // Without "only" a kind is chosen by little more than its name. A hospital is not: that is what any place here is called.
  if (kind && !other && kind !== 'hospital' && fold(text).split(' ').length <= 5) return kind;
  return !named.length && speaksOf(readings, ALL_KINDS) ? 'all' : null;
}

/* ---------- done with it, or never wanted it ---------- */
const LEAVE = hears(['বাইর হ', 'বের হ', 'বাহির হ', 'বারাইয়া', 'বাদ দ', 'বাদ থাক', 'লাগবে না', 'লাগব না', 'লাগবো না', 'লাগত না', 'লাগতো না', 'লাগতো নায়', 'লাগত নায়', 'ক্যান্সেল', 'ক্যানসেল', 'বাতিল', 'আগের জায়গা', 'ভুল করে চলে', 'ভুল কইরা', 'ভুলে চলে', 'ভুলে চাপ', 'চলে আসছি', 'ফিরা যা', 'ফিরি যা', 'ফিরাইয়া', 'cancel', 'leave it', 'leave this', 'exit', 'get out', 'wrong page', 'by mistake', 'never mind', 'nevermind', 'not now', 'lagto nay', 'lagbo na', 'lagbe na', 'lagto na', 'bad dao', 'bad deo', 'bad den', 'bad de', 'batil', 'ber ho*', 'bair ho*',
  'vul kore', 'bhul kore', 'থাউক', 'থাকুক', '^থাক', '^thak', 'থাক$', 'thak']);
/** "থাক লেখালেখি লাগব না বাইর হন": away from here, with nothing else asked for. */
export const leaveAsked = (text) => speaksOf(readingsOf(text), LEAVE);

/* ---------- a note, said aloud ---------- */
const NOTE = '(?:নোট|নোটে|ডায়েরিতে|ডাইরিতে|খাতায়|note|notes)';
const DOWN = '(?:(?:লিখে|লেইখা|লিখা|লেখি|লিখি|লিইখা|লেখে|টুকে|নোট করে|নোট কইরা|নোট) (?:রাখ|রাক)[^ ]*(?: চাই| চাইতেছি| চাচ্ছি)?|(?:likhe|likha|leikha|likhi|lekhe|note kore|note) rakh[^ ]*(?: chai)?|(?:লিখে|লেইখা) (?:দাও|দেন|দিন|দিয়েন)|(?:লিখেন|লেখেন|লেখো|লিখো|লিখুন|লেহেন)|(?:lekho|likho|likhen|lekhen)|write (?:it |this |that )?down|write|note (?:it |this |that )?down|(?:make|take|keep|add) a note(?: that| of)?|নোট (?:কর|লেখ|লিখ|নেন|নাও|নিন)[^ ]*|note (?:koro|koren|lekho|likho|nao|nen))';
const TIDY = /^(?:[\s,.:;।-]|(?:এইটা|এটা|একটা|একটু|যে|তো|that|this|it|a|the|eta|eita|ekta|ektu|je|আমার|amar|my)(?=\s))+|(?:[\s,.:;।-]|(?:^|\s)(?:এইটা|এটা|একটা|একটু|ওইটা|এগুলা|এইগুলা|eta|eita|ekta|ektu|please|প্লিজ|তো|to))+$/gu;
const bn = (pattern) => pattern.normalize('NFC');
const NOTE_FIRST = new RegExp(`^(?:.{0,24}?\\s)?(?:একটা |একটি |ekta )?(?:${bn(NOTE)} )?${bn(DOWN)}(?=[\\s,.:;।]|$)`, 'iu');
const NOTE_LAST = new RegExp(`(?:^|\\s)(?:(?:এইটা|এটা|একটা|একটু|ওইটা|eta|eita|ekta|ektu)\\s)*${bn(DOWN)}[।.!?]*$`, 'iu');
/* Only that something is to be written, and where: "something in my health diary", "নতুন", "ডায়েরিতে কিছু". */
/* "… এইডা লেইখা রাখেন ডাক্তররে দেখামু": the order, and after it only what the note is for. */
const NOTE_INSIDE = new RegExp(`^(.+?)[\\s,]+(?:(?:এইডা|এইটা|এটা|এইটুক|এগুলা|এইগুলা|eita|eta|eida|egula)[\\s,]+)?${bn(DOWN)}[\\s,।]+(?:${bn('ডাক্তার|ডাক্তর|ডাক্টার|ডক্টর|পরে|পরেরবার')}|doctor|daktar|pore)[^\\s]*(?:\\s+[^\\s]+){0,3}$`, 'iu');
/* "এটা কোথায় লিখে রাখব": where to, and nothing was dictated. */
const ASKS_WHERE_TO = new RegExp(`(?:^|\\s)(?:${bn('কোথায়|কই|কোনখানে|কোনহানে|কোন জায়গায়')}|kothay|kothai|koi|konkhane|where)[।.?!]*$`, 'iu');
const NOTHING_YET = new RegExp(`^(?:(?:${bn('জিনিস|কথা|হবে|হইব|হইবো|লাগবে|লাগব|দরকার|নতুন|কিছু|কিছু কথা|একটা|একটি|একটু|আমার|স্বাস্থ্য|হেলথ|নোট|নোটে|ডায়েরি|ডায়েরিতে|ডাইরি|ডাইরিতে|খাতা|খাতায়')}|jinish|jinis|kotha|hobe|hoibo|lagbe|lagbo|dorkar|new|something|some|a|an|in|into|on|to|my|the|health|note|notes|diary|journal|kichu|kisu|notun|ekta|amar|shastho|diaryte|te|e)(?: |$))+$`, 'iu');
/**
 * What is to be written down, or null: { value }. '' when a note is wanted and what goes into it was not said yet ("আমার বিপিটা একটু
 * নোট করে রাখতে চাই"). The words are given as they were said.
 */
export function noteSaid(text) {
  const said = String(text || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const last = said.match(NOTE_LAST);
  const first = said.match(NOTE_FIRST);
  let value = null;
  if (last && last.index > 0) value = said.slice(0, last.index);
  else if (NOTE_INSIDE.test(said)) value = said.match(NOTE_INSIDE)[1];
  else if (first) value = said.slice(first[0].length);
  if (value === null) return null;
  value = value.replace(TIDY, '').replace(TIDY, '').trim();
  const wanted = /(?:চাই|চাইতেছি|চাচ্ছি|chai)[।.!?]*$/u.test(said);
  if (ASKS_WHERE_TO.test(value)) return { value: '', about: '', where: true };
  if (NOTHING_YET.test(value)) return { value: '', about: '' };
  return { value: wanted && value.split(' ').length <= 4 && !/\d|[০-৯]/.test(value) ? '' : value, about: value };
}
