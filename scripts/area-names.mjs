/* The Bangla names of districts, upazilas and unions, for scripts/build-hospitals.mjs. No data files are read here.

   The 64 districts are written out below. An upazila's or a union's Bangla name is read off the registry itself:
   every facility there has a Bangla name, and "বাহাগিলী ইউনিয়ন স্বাস্থ্য কেন্দ্র", standing in the union the registry
   calls "Bahagili", says how that union is written. A piece of a facility's name is taken only when
   - it sounds like the English name (name-sounds.mjs: the same consonants in the same order), and
   - it stands where a place name stands: before "ইউনিয়ন" or "উপজেলা", or as a part of its own between commas
     ("…কমিউনিটি ক্লিনিক, কালুখালী");
   and of the spellings found, the one most facilities use wins. An area nobody spells out that way stays in English:
   a wrong name is worse than a foreign one. The thanas of the large cities have no health complex or union centre
   named after them, so the common ones are written out as well. */
import { soundOf } from './name-sounds.mjs';

export const DISTRICTS_BN = {
  Bagerhat: 'বাগেরহাট', Bandarban: 'বান্দরবান', Barguna: 'বরগুনা', Barishal: 'বরিশাল', Bhola: 'ভোলা', Bogura: 'বগুড়া',
  Brahmanbaria: 'ব্রাহ্মণবাড়িয়া', Chandpur: 'চাঁদপুর', Chapainawabganj: 'চাঁপাইনবাবগঞ্জ', Chattogram: 'চট্টগ্রাম', Chuadanga: 'চুয়াডাঙ্গা',
  "Cox's Bazar": 'কক্সবাজার', Cumilla: 'কুমিল্লা', Dhaka: 'ঢাকা', Dinajpur: 'দিনাজপুর', Faridpur: 'ফরিদপুর', Feni: 'ফেনী',
  Gaibandha: 'গাইবান্ধা', Gazipur: 'গাজীপুর', Gopalganj: 'গোপালগঞ্জ', Habiganj: 'হবিগঞ্জ', Jamalpur: 'জামালপুর', Jashore: 'যশোর',
  Jhalokathi: 'ঝালকাঠি', Jhenaidah: 'ঝিনাইদহ', Joypurhat: 'জয়পুরহাট', Khagrachhari: 'খাগড়াছড়ি', Khulna: 'খুলনা',
  Kishoreganj: 'কিশোরগঞ্জ', Kurigram: 'কুড়িগ্রাম', Kushtia: 'কুষ্টিয়া', Lakshmipur: 'লক্ষ্মীপুর', Lalmonirhat: 'লালমনিরহাট',
  Madaripur: 'মাদারীপুর', Magura: 'মাগুরা', Manikganj: 'মানিকগঞ্জ', Meherpur: 'মেহেরপুর', Moulvibazar: 'মৌলভীবাজার',
  Munshiganj: 'মুন্সীগঞ্জ', Mymensingh: 'ময়মনসিংহ', Naogaon: 'নওগাঁ', Narail: 'নড়াইল', Narayanganj: 'নারায়ণগঞ্জ',
  Narsingdi: 'নরসিংদী', Natore: 'নাটোর', Netrokona: 'নেত্রকোণা', Nilphamari: 'নীলফামারী', Noakhali: 'নোয়াখালী', Pabna: 'পাবনা',
  Panchagarh: 'পঞ্চগড়', Patuakhali: 'পটুয়াখালী', Pirojpur: 'পিরোজপুর', Rajbari: 'রাজবাড়ী', Rajshahi: 'রাজশাহী',
  Rangamati: 'রাঙ্গামাটি', Rangpur: 'রংপুর', Satkhira: 'সাতক্ষীরা', Shariatpur: 'শরীয়তপুর', Sherpur: 'শেরপুর',
  Sirajganj: 'সিরাজগঞ্জ', Sunamganj: 'সুনামগঞ্জ', Sylhet: 'সিলেট', Tangail: 'টাঙ্গাইল', Thakurgaon: 'ঠাকুরগাঁও',
};

/* Thanas of the cities, and a few upazilas whose English spelling does not follow their sound. */
export const UPAZILAS_BN_BY_HAND = {
  Adabor: 'আদাবর', Badda: 'বাড্ডা', Banani: 'বনানী', Bangshal: 'বংশাল', 'Bhasan Tek': 'ভাষানটেক', Bhatara: 'ভাটারা',
  'Biman Bandar': 'বিমানবন্দর', Bimanbandar: 'বিমানবন্দর', Cantonment: 'ক্যান্টনমেন্ট', 'Chak Bazar': 'চকবাজার', Chawkbazar: 'চকবাজার',
  Dakshinkhan: 'দক্ষিণখান', 'Dakshin Khan': 'দক্ষিণখান', 'Darus Salam': 'দারুস সালাম', Demra: 'ডেমরা', Dhanmondi: 'ধানমন্ডি',
  Gendaria: 'গেন্ডারিয়া', Gulshan: 'গুলশান', Hazaribagh: 'হাজারীবাগ', Jatrabari: 'যাত্রাবাড়ী', Kadamtali: 'কদমতলী', Kafrul: 'কাফরুল',
  Kalabagan: 'কলাবাগান', Kamrangirchar: 'কামরাঙ্গীরচর', 'Kamrangir Char': 'কামরাঙ্গীরচর', Khilgaon: 'খিলগাঁও', Khilkhet: 'খিলক্ষেত',
  Kotwali: 'কোতোয়ালী', Lalbagh: 'লালবাগ', Mirpur: 'মিরপুর', Mohammadpur: 'মোহাম্মদপুর', Motijheel: 'মতিঝিল', Mugda: 'মুগদা',
  'Mugda Para': 'মুগদাপাড়া', 'New Market': 'নিউমার্কেট', Pallabi: 'পল্লবী', Paltan: 'পল্টন', Ramna: 'রমনা', Rampura: 'রামপুরা',
  Rupnagar: 'রূপনগর', Sabujbag: 'সবুজবাগ', 'Shah Ali': 'শাহ আলী', Shahbag: 'শাহবাগ', Shahjahanpur: 'শাহজাহানপুর',
  'Sher-e-Bangla Nagar': 'শেরেবাংলা নগর', Shyampur: 'শ্যামপুর', Sutrapur: 'সূত্রাপুর', Tejgaon: 'তেজগাঁও',
  'Tejgaon Ind. Area': 'তেজগাঁও শিল্পাঞ্চল', 'Tejgaon Industrial Area': 'তেজগাঁও শিল্পাঞ্চল', Turag: 'তুরাগ', Uttara: 'উত্তরা',
  'Uttara Paschim': 'উত্তরা পশ্চিম', 'Uttara Purba': 'উত্তরা পূর্ব', 'Uttar Khan': 'উত্তরখান', Uttarkhan: 'উত্তরখান', Wari: 'ওয়ারী',
  Hatirjheel: 'হাতিরঝিল', Bakalia: 'বাকলিয়া', 'Bayejid Bostami': 'বায়েজিদ বোস্তামী', Chandgaon: 'চান্দগাঁও', 'Chattogram Port': 'চট্টগ্রাম বন্দর',
  'Double Mooring': 'ডবলমুরিং', Halishahar: 'হালিশহর', Khulshi: 'খুলশী', Pahartali: 'পাহাড়তলী', Panchlaish: 'পাঁচলাইশ', Patenga: 'পতেঙ্গা',
  Boalia: 'বোয়ালিয়া', Matihar: 'মতিহার', Rajpara: 'রাজপাড়া', 'Shah Makhdum': 'শাহ মখদুম', Daulatpur: 'দৌলতপুর', Khalishpur: 'খালিশপুর',
  'Khan Jahan Ali': 'খানজাহান আলী', Sonadanga: 'সোনাডাঙ্গা', 'Khulna Sadar': 'খুলনা সদর',
  Zanjira: 'জাজিরা', Goalandaghat: 'গোয়ালন্দ', 'Cumilla Adarsha Sadar': 'কুমিল্লা আদর্শ সদর', 'Cumilla Sadar Dakshin': 'কুমিল্লা সদর দক্ষিণ',
  'Khagrachari Sadar': 'খাগড়াছড়ি সদর', Ullahpara: 'উল্লাপাড়া', Debhata: 'দেবহাটা', Nesarabad: 'নেছারাবাদ', Boda: 'বোদা',
  Ranisankail: 'রাণীশংকৈল', 'Dakshin Sunamganj': 'দক্ষিণ সুনামগঞ্জ', Shahparan: 'শাহপরাণ', Sadarghat: 'সদরঘাট', Kashiadanga: 'কাশিয়াডাঙ্গা',
  'Narayanganj Sadar': 'নারায়ণগঞ্জ সদর', 'Chapainawabganj Sadar': 'চাঁপাইনবাবগঞ্জ সদর', 'Moulvibazar Sadar': 'মৌলভীবাজার সদর',
  Ramgarh: 'রামগড়', 'Char Rajibpur': 'চর রাজিবপুর', Purbadhala: 'পূর্বধলা',
  // Read off the registry, but most facilities there spell these another way than the upazila itself does.
  Hathazari: 'হাটহাজারী', Sitakunda: 'সীতাকুণ্ড', Mirsharai: 'মীরসরাই', 'Matlab Dakshin': 'মতলব দক্ষিণ', Gabtali: 'গাবতলী', Parbatipur: 'পার্বতীপুর',
  Sarishabari: 'সরিষাবাড়ী', Dighinala: 'দীঘিনালা', Katiadi: 'কটিয়াদী', Shalikha: 'শালিখা', Shibalaya: 'শিবালয়', Tongibari: 'টঙ্গীবাড়ী',
  Rupganj: 'রূপগঞ্জ', Khaliajuri: 'খালিয়াজুরী', Sonaimuri: 'সোনাইমুড়ী', Dumki: 'দুমকি', Rangabali: 'রাঙ্গাবালী', Mathbaria: 'মঠবাড়িয়া',
  Durgapur: 'দুর্গাপুর', Gangachara: 'গঙ্গাচড়া', Shyamnagar: 'শ্যামনগর', Kazipur: 'কাজীপুর', Bhuapur: 'ভূঞাপুর', Kalihati: 'কালিহাতী',
  Muladi: 'মুলাদী', Tazumuddin: 'তজুমদ্দিন', Mongla: 'মোংলা', Naikhongchari: 'নাইক্ষ্যংছড়ি', Khetlal: 'ক্ষেতলাল', Bhurungamari: 'ভূরুঙ্গামারী',
  Belabo: 'বেলাবো',
  // Two upazilas of one English name that are not written alike: this one by its district.
  'Chattogram|Lohagara': 'লোহাগাড়া',
};

const KEEPS = /[^\u0980-\u09ff]+/; // what stands between Bangla words: spaces, commas, brackets, the joiner some typists leave in
const PARTS = /[,;:()[\]{}|/\\।.–—-]+/; // what stands between the parts of a name
/** A name by its sound, as one word: "Char Sindur", "চর সিন্দুর" and "চরসিন্দুর" are all "crsndr". In English "chh" is one
    letter of Bangla (ছ), not a "ch" and an "h". */
export const soundKey = (text) => soundOf(String(text || '').replace(/chh/gi, 'ch')).replace(/ /g, '');
/** A Bangla name's sounds: as it is written, and with the nasal sign said as an "n" ("গাঁও" is "gaon", "সাঁথিয়া" is "Santhia"),
    which English sometimes writes and sometimes leaves out ("চাঁপাই" is "Chapai"). */
const banglaKeys = (text) => [soundKey(text), soundKey(String(text).replace(/ঁ/g, 'ন'))];
const tidy = (bangla) => bangla.normalize('NFC').replace(/অা/g, 'আ').replace(/\s+/g, ' ').trim();

/* Words that say what a facility is or where it stands in the order of things: a place name is what comes before
   one of the first, and is never one of the second. */
const AFTER_A_UNION = /^(ইউনিয়|ইউনিয়|ইউপি|ইউঃ|ইউ$)/;
const AFTER_AN_UPAZILA = /^(উপজেলা|থানা|পৌরসভা|পৌর)/;
const NO_PLACE_NAME = /^(ইউনিয়|ইউনিয়|উপজেলা|জেলা|সদর|স্বাস্থ্য|উপ|কেন্দ্র|কমিউনিটি|ক্লিনিক|হাসপাতাল|পরিবার|কল্যাণ|কমপ্লেক্স|ও|এন্ড|এবং)$/;

/**
 * The pieces of one facility's Bangla name that sound like `wanted` (a soundKey), each with how far it can be
 * trusted: 4 before the word for a union or an upazila, 3 as a part of its own between commas, 1 anywhere else.
 */
function piecesLike(bangla, wanted, after) {
  const found = [];
  const parts = String(bangla || '').normalize('NFC').split(PARTS).map((part) => part.split(KEEPS).filter(Boolean)).filter((words) => words.length);
  parts.forEach((words) => {
    for (let from = 0; from < words.length; from += 1) {
      for (let to = from + 1; to <= Math.min(words.length, from + 4); to += 1) {
        const piece = words.slice(from, to);
        if (piece.some((word) => NO_PLACE_NAME.test(word)) || !banglaKeys(piece.join(' ')).includes(wanted)) continue;
        const trust = after.test(words[to] || '') ? 4 : from === 0 && to === words.length ? 3 : 1;
        found.push({ name: tidy(piece.join(' ')), trust });
      }
    }
  });
  return found;
}

/** The spelling the most facilities use, counted by how far each can be trusted. `words`: how many words the English name has. */
function mostUsed(votes, words) {
  const ranked = [...votes].sort((a, b) => b[1] - a[1] || Math.abs(a[0].split(' ').length - words) - Math.abs(b[0].split(' ').length - words) || a[0].localeCompare(b[0], 'bn'));
  return ranked[0]?.[0] || null;
}

/**
 * `rows`: the registry's facilities as { district, upazila, union, bangla }, the names as the app writes them.
 * Gives { upazila(district, upazila), union(district, upazila, union) }: the Bangla name, or null.
 */
export function areaNames(rows) {
  const inUpazila = new Map();
  const inUnion = new Map();
  const everywhere = new Map(); // an upazila's name, wherever an upazila of that name is
  const add = (index, key, row) => { if (!index.has(key)) index.set(key, []); index.get(key).push(row); };
  for (const row of rows) {
    if (!row.bangla || !row.upazila) continue;
    add(inUpazila, `${row.district}|${row.upazila}`, row);
    add(everywhere, row.upazila, row);
    if (row.union) add(inUnion, `${row.district}|${row.upazila}|${row.union}`, row);
  }
  const read = (english, pool, after, least) => {
    const wanted = soundKey(english);
    if (!wanted) return null;
    const votes = new Map();
    for (const row of pool || []) {
      for (const { name, trust } of piecesLike(row.bangla, wanted, after)) {
        // A short name ("Adra", two consonants) sounds like many words: it counts only where a place name stands.
        if (trust >= least && (trust > 1 || wanted.length >= 4)) votes.set(name, (votes.get(name) || 0) + trust);
      }
    }
    return mostUsed(votes, String(english).trim().split(/\s+/).length);
  };
  const upazilas = new Map();
  const unions = new Map();
  return {
    upazila(district, upazila) {
      const key = `${district}|${upazila}`;
      if (!upazilas.has(key)) {
        const sadar = upazila === `${district} Sadar` && DISTRICTS_BN[district] ? `${DISTRICTS_BN[district]} সদর` : null;
        upazilas.set(key, sadar || UPAZILAS_BN_BY_HAND[key] || UPAZILAS_BN_BY_HAND[upazila]
          || read(upazila, inUpazila.get(key), AFTER_AN_UPAZILA, 1)
          // Nothing in the upazila itself spells it out: an upazila of the same name elsewhere is written the same way.
          || read(upazila, everywhere.get(upazila), AFTER_AN_UPAZILA, 3)
          || (upazila === district ? DISTRICTS_BN[district] : null) || null);
      }
      return upazilas.get(key);
    },
    union(district, upazila, union) {
      const key = `${district}|${upazila}|${union}`;
      if (!unions.has(key)) {
        // A town's wards are numbered, not named: "Urban Ward No-04".
        const ward = /^Urban Ward No-?\s*0*(\d+)\b/i.exec(union);
        unions.set(key, ward ? `পৌর ওয়ার্ড ${Number(ward[1]).toLocaleString('bn-BD-u-nu-beng')}` : read(union, inUnion.get(key), AFTER_A_UNION, 3) || null);
      }
      return unions.get(key);
    },
  };
}
