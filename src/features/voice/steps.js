/* A question asked while a first-aid guide is open: "ফোসকা উঠছে গালাইয়া দিমু?", "borof dibo naki", "পানি কতক্ষণ দিব". The step of the
   guide that speaks of it is the answer, so nothing is made up here: the app only finds the step and reads it. When no step
   speaks of it there is no answer (-1), and the app says so as it always does. Plain data, no React. */
import { getLocalized } from '../../data/medicalData.js';
import { standardBangla } from './dialect.js';
import { asEnglish, fold, hears } from './words.js';

/* What is asked about, and what a step that answers it says (in either language). From the particular to the general: "পানি খাওয়াব" is
   about giving something to drink, and only then about water. */
const ABOUT = [
  [['টুথপেস্ট', 'পেস্ট', 'কোলগেট', 'toothpaste', 'tooth paste', 'paste', 'colgate', 'tuthpest', 'pest'], /টুথপেস্ট|toothpaste/i],
  [['ফোসকা', 'ফোস্কা', 'ফোশকা', 'ঠোসা', 'blister', 'blisters', 'foska*', 'phoska*', 'fosca*', 'thosa'], /ফোসকা|blister/i],
  [['বরফ', 'আইস', 'ice', 'borof*', 'boroph*'], /বরফ|\bice\b/i],
  [['তেল', 'মাখন', 'ঘি$', 'oil', 'butter', 'tel'], /তেল|\boil\b/i],
  [['খাওয়া', 'খেতে দ', 'খাইতে দ', 'খাওয়াব', 'মুখে পানি', 'মুখে দিব', 'পান করা', 'eat', 'drink', 'by mouth', 'khaw*', 'khao*', 'khete di*', 'khaite di*', 'mukhe pani', 'mukhe di*'], /খাওয়াবেন|মুখে কিছু|গিলতে|to eat|by mouth/i],
  [['জুতা', 'জুতো', 'স্যান্ডেল', 'shoe', 'shoes', 'juta*'], /জুতা|shoe/i],
  [['চামচ', 'দাঁতের ফাঁকে', 'মুখের ভিতর', 'মুখে কিছু', 'spoon', 'in the mouth', 'in his mouth', 'in her mouth', 'chamoch'], /মুখে কিছু দেবেন না|in their mouth/i],
  [['চেপে ধর', 'চাইপা ধর', 'ধরে রাখ', 'ধইরা রাখ', 'hold him', 'hold her', 'hold down', 'chepe dhor*', 'dhore rakh*'], /চেপে ধর|চেপে রাখ|hold them down|pressing/i],
  [['বাঁধ', 'বান্ধ', 'দড়ি', 'গিট', 'গিঁট', 'tie', 'rope', 'tight band', 'tourniquet', 'badh*', 'bandh*', 'dori'], /শক্ত বাঁধন|tie a tight/i],
  [['বাঁধ', 'বান্ধ', 'দড়ি', 'গিট', 'গিঁট', 'tie', 'rope', 'tight band', 'tourniquet', 'badh*', 'bandh*', 'dori'], /বাঁধন|বেঁধে|tie a tight|tied/i],
  [['কাটব', 'কাইটা', 'কেটে দ', 'কেটে রক্ত', 'চুষ', 'ওঝা', 'ওজা', 'ঝাড়', 'কবিরাজ', 'cut it', 'cut the', 'suck', 'ojha*', 'oja', 'jhar*', 'kobiraj'], /চুষবেন|ওঝা|suck|ojha/i],
  [['টেনে বের', 'টাইনা বাইর', 'টেনে তুল', 'টান দিয়', 'গেঁথে', 'ঢুকে আছে', 'pull it out', 'pull out', 'take it out', 'stuck in', 'tene ber', 'gethe'], /টেনে বের|pull it out/i],
  [['উল্টা', 'উল্টো', 'পেটে চাপ', 'পানি বের', 'পানি বাইর', 'upside down', 'press the stomach', 'drain', 'ulta*', 'pete chap', 'pani ber'], /উল্টো|পেটে চাপ|upside down|thrust/i],
  [['সোজা', 'টেনে ঠিক', 'মালিশ', 'মাসাজ', 'straighten', 'massage', 'soja', 'malish'], /সোজা|straighten/i],
  [['প্লাস্টার', 'স্লিং', 'স্প্লিন্ট', 'কাঠ', 'বোর্ড', 'sling', 'splint', 'board', 'plaster', 'kath'], /স্প্লিন্ট|বোর্ড|কাঠ|splint|wood|board/i],
  [['ফোলা', 'ফুলে', 'ফুইলা', 'swelling', 'swollen', 'fule', 'fola'], /ফোলা|swelling/i],
  [['আংটি', 'চুড়ি', 'ঘড়ি', 'জামা', 'ring', 'rings', 'bangles', 'watch', 'clothes', 'clothing', 'angti', 'churi', 'jama'], /আংটি|বাড়তি কাপড়|আঁটসাঁট|\brings?\b|clothing/i],
  [['শ্বাস', 'নিঃশ্বাস', 'দম$', 'সিপিআর', 'breathing', 'breath', 'cpr', 'shash*', 'shas*', 'nishash*'], /শ্বাস না নিলে|সিপিআর|not breathing|cpr/i],
  [['জ্ঞান', 'অজ্ঞান', 'হুঁশ', 'unconscious', 'awake', 'wake', 'gyan', 'oggan', 'hush'], /জ্ঞান|অজ্ঞান|unconscious|wake/i],
  [['কাপড় সরা', 'কাপড় তুল', 'রক্ত থাম', 'রক্ত বন্ধ হ', 'ভিজে গে', 'ভিইজা গে', 'soaked', 'soaking', 'does not stop', 'not stopping', 'vije ge*', 'rokto tham*', 'rokto bondho ho*'], /ভিজে গেলে|soaks through/i],
  [['ব্যান্ডেজ', 'ঢাক', 'ঢেকে', 'পলিথিন', 'কাপড়', 'bandage', 'cover', 'cloth', 'bandej', 'dhak*', 'kapor'], /ঢেকে|পরিষ্কার কাপড়|cover|clean cloth/i],
  [['কতক্ষণ', 'কত সময়', 'কয় মিনিট', 'কত মিনিট', 'how long', 'how many minutes', 'kotokkhon', 'kotokhon', 'koto khon', 'koto somoy', 'koy minute', 'koto minute'], /মিনিট|minute/i],
  [['পানি', 'water', 'pani'], /পানি|water/i],
  [['ধরব', 'ধরা যাবে', 'ছুঁ', 'ছোঁ', 'touch', 'dhorbo', 'dhora jabe', 'chubo'], /ছোঁবেন|do not touch/i],
  [['পা উঁচু', 'পা উপরে', 'শোয়া', 'শুইয়ে', 'শুয়াই', 'legs up', 'raise', 'lay down', 'lie down', 'shoya*', 'shuiye'], /শুইয়ে|lay /i],
  [['হাসপাতালে নিতে হ', 'হাসপাতালে নেওয়া লাগ', 'হাসপাতালে নেয়া লাগ', 'হাসপাতাল লাগবে', 'ডাক্তার দেখাতে হ', 'ডাক্তার দেখাইতে হ', 'ডাক্তার লাগবে', 'need a hospital', 'need to go to hospital', 'go to hospital', 'see a doctor', 'hospital e nite ho*', 'hospital e neoa lag*', 'doctor lagbe', 'doctor dekhate ho*'],
    /হাসপাতাল|ডাক্তার দেখান|hospital|see a doctor/i],
].map(([words, step]) => [hears(words), step]);

/** The step of a guide (counted from 0) that speaks of what was asked, or -1. `added`: the guides the clinic put in. */
export function stepAbout(text, guide) {
  if (!guide) return -1;
  const said = fold(text);
  const standard = fold(standardBangla(text));
  const readings = [...new Set([said, asEnglish(said), standard, asEnglish(standard)])];
  const steps = getLocalized(guide, 'steps', 'bn') || [];
  const english = guide.steps || [];
  for (const [asks, answers] of ABOUT) {
    if (!readings.some((reading) => asks(reading))) continue;
    const at = steps.findIndex((step, i) => answers.test(String(step).normalize('NFC')) || answers.test(english[i] || ''));
    if (at >= 0) return at;
  }
  return -1;
}
