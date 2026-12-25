/* When is a place the map's search answers with the hospital that was asked for?
   scripts/find-on-map.mjs asks, scripts/build-hospitals.mjs checks the kept answers again with the same rules, so a
   rule that is made stricter here also weeds out answers that were kept before. No data here. */
import { distanceKm } from '../src/features/nearby/hospitals.js';
import { plainName } from '../src/features/nearby/placeRules.js';

/* Bangla names are written in Latin letters in more than one way: "Fulbari" and "Phulbari", "Shaheed" and "Shahid". */
const oneSpelling = (word) => word.replace(/ph/g, 'f').replace(/bh/g, 'v').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1/g, '$1');
/* Towns that are written two ways: a hospital named after one is the same hospital under either spelling. */
const TOWNS = { jessore: 'jashore', comilla: 'cumilla', chittagong: 'chattogram', chottogram: 'chattogram', barisal: 'barishal', bogra: 'bogura', netrakona: 'netrokona', maulvibazar: 'moulvibazar', jhalokati: 'jhalokathi', khagrachari: 'khagrachhari', coxs: 'cox' };
const SPELT_NOW = Object.fromEntries(Object.entries(TOWNS).map(([old, now]) => [oneSpelling(old), oneSpelling(now)]));

/* What the map must not answer with: a road, a shop or a bus stop that is named after the hospital. */
const NOT_A_PLACE = new Set(['highway', 'shop', 'railway', 'place', 'boundary', 'tourism', 'natural', 'waterway', 'leisure', 'public_transport', 'barrier', 'man_made', 'aeroway', 'historic', 'craft']);
const AMENITIES = new Set(['hospital', 'clinic', 'doctors', 'college', 'university', 'health_post', 'social_facility']);
const SAYS_HOSPITAL = /hospital|health complex|trauma cent|হাসপাতাল|হসপিটাল|স্বাস্থ্য কমপ্লেক্স/i;

/* Words that say what kind of hospital it is, not which one: "250 bed General Hospital" and "Adhunik Sadar Hospital". */
const KIND_WORDS = new Set([...['hospital', 'hospitals', 'district', 'sadar', 'general', 'govt', 'government', 'bed', 'beded', 'bedded', 'beds', 'modern', 'adhunik', 'zila', 'zilla', 'jila', 'jela',
  'the', 'and', 'of', 'center', 'centre', 'ltd', 'limited'].map(oneSpelling), 'হাসপাতাল', 'হসপিটাল', 'জেলা', 'সদর', 'জেনারেল', 'শয্যা', 'শয্যার', 'বিশিষ্ট', 'আধুনিক', 'সরকারি', 'বেড', 'ও']);
const BANGLA = /[\u0980-\u09ff]/;
/* A short form or a note in brackets is not part of the name: "(NICVD)", "(CMH)". */
const wordsOf = (name) => plainName(String(name || '').replace(/\([^)]*\)|\{[^}]*\}/g, ' ').replace(/[’']s\b/gi, 's')).replace(/\b([a-z]) (?=[a-z]\b)/g, '$1').split(' ') // initials are one word
  .filter((w) => (BANGLA.test(w) ? w.length > 1 : w.length > 1 && !/^\d+$/.test(w))).map((w) => (BANGLA.test(w) ? w : SPELT_NOW[oneSpelling(w)] || oneSpelling(w)));
/** The words of a name that say which hospital it is, in one script: `bangla` picks which. */
export const telling = (name, bangla = false) => [...new Set(wordsOf(name).filter((w) => BANGLA.test(w) === bangla && !KIND_WORDS.has(w)))];

/* Hospitals the map knows under another name than the registry's. Each was looked at by hand, and its place on the
   map compared with Google Maps (25 December 2026: every one within 140 m). One that was not taken: the map's
   "Shaheed Tajuddin Ahmad Medical College Hospital" in Gazipur stands 2 km from where Google Maps has that hospital.
   `asked`: how the registry's name begins. `map`: what the map calls the place. `show`: the name Nearby lists it under.
   `college`: the map only has the medical college; its hospital is in the same buildings or beside them.
   `upazila`: only the branch in that upazila, for a hospital that has more than one. */
export const ALSO_CALLED = [
  { asked: 'Sarkari Karmachari Hospital', district: 'Dhaka', map: 'Government Employees Hospital', show: 'Sarkari Karmachari Hospital' },
  { asked: 'Dhaka National Medical College', district: 'Dhaka', map: 'Dhaka National Medical College', show: 'Dhaka National Medical College Hospital', college: true },
  { asked: 'Rangpur Community Hospital Medical College', district: 'Rangpur', map: 'Rangpur Community Medical Hospital', show: 'Rangpur Community Medical College Hospital' },
  // It moved from Bashundhara Riverview to the Container Port road, where the map has the college under its new name.
  { asked: 'Bashundhara Ad-din Medical College Hospital', district: 'Dhaka', map: 'Ad-din Momin Medical College', show: 'Bashundhara Ad-din Medical College Hospital', college: true },
  { asked: 'Gopalganj Medical College Hospital', district: 'Gopalganj', map: 'Seikh Sayera Khatun Medical College Hospital', show: 'Gopalganj Medical College Hospital' }, // its name until 2024
  { asked: 'Rajshahi Medical College Hospital', district: 'Rajshahi', map: 'Rajshahi Medical College', show: 'Rajshahi Medical College Hospital', college: true },
  { asked: 'Brahmanbaria Medical College Hospital', district: 'Brahmanbaria', map: 'Brahmanbaria Medical College', show: 'Brahmanbaria Medical College Hospital', college: true },
  { asked: 'TMSS Medical College', district: 'Bogura', map: 'TMSS Medical College Hospital', show: 'TMSS Medical College & Rafatullah Community Hospital' },
  { asked: 'Community Based Medical College Hospital', district: 'Mymensingh', map: 'Community Based Medical College & Hospital', show: 'Community Based Medical College Hospital' },
  { asked: 'Asgar Ali Medical College', district: 'Dhaka', map: 'Asgar Ali Hospital', show: 'Asgar Ali Hospital' },
  { asked: 'Zainul Haque Sikder Womens Medical College', district: 'Dhaka', upazila: 'Dhanmondi', map: 'Sikder Medical College Hospital', show: 'Zainul Haque Sikder Women\'s Medical College & Hospital' },
  { asked: 'Zainul Haque Sikder Womens Medical College', district: 'Dhaka', upazila: 'Gulshan', map: 'Z.H. Sikder W.M.C. General and Cardiac Hospital', show: 'Zainul Haque Sikder Women\'s Medical College & Hospital, Gulshan' },
];
/** The entry of that table for a hospital, or null. */
export const alsoCalled = (h) => ALSO_CALLED.find((known) => known.district === h.district && (!known.upazila || known.upazila === h.upazila) && plainName(h.name).startsWith(plainName(known.asked))) || null;

/** How many letters must be changed, added or taken away to turn one word into the other. */
function lettersApart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const alike = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && lettersApart(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1));
const within = (some, all) => some.every((word) => all.some((other) => alike(word, other)));

/* The registry adds what the map leaves out: "… Hospital Ltd", "… (Pvt.) Limited". The map's search wants every word
   it is given, so such a name finds nothing: it is asked for without them as well. */
const withoutExtras = (name) => String(name).replace(/\([^)]*\)/g, ' ').replace(/\b(ltd|limited|pvt|private|plc)\b\.?/gi, ' ').replace(/[\s.,]+$/, '').replace(/\s+/g, ' ').trim();

/** The searches to try for one hospital, the likeliest first. A `generic` one names the kind of hospital and its area. */
export function searchesFor(h) {
  const list = [];
  const area = [h.district, h.upazila].flatMap((place) => wordsOf(place));
  const known = alsoCalled(h);
  if (known) list.push({ q: `${known.map}, ${h.district}` });
  if (/upazill?a health complex/i.test(h.name) && h.upazila) list.push({ q: `Upazila Health Complex, ${h.upazila}, ${h.district}`, generic: 'upazila' });
  else {
    list.push({ q: `${h.name}, ${h.district}` });
    if (withoutExtras(h.name) !== h.name) list.push({ q: `${withoutExtras(h.name)}, ${h.district}` });
  }
  // "Jamalpur 250 bed General Hospital": named after its district and nothing else, so it is that district's main hospital.
  if (/hospital/i.test(h.name) && !/upazil|medical college/i.test(h.name) && within(telling(h.name), wordsOf(h.district)) && (telling(h.name).length || /district|sadar|general/i.test(h.name))) {
    for (const kind of ['District', 'Sadar', 'General']) list.push({ q: `${kind} Hospital, ${h.district}`, generic: 'district' });
  }
  if (h.name_bn) list.push({ q: h.name_bn });
  return { list, area };
}

/**
 * Is this answer of the map's search the hospital `h` that was asked for? `answer` has the map's `category` and `type`
 * (its tag), `name`, `name_en`, and `lat`, `lon`; `generic` is the kind of search that gave it, if it was one.
 */
export function isTheHospital(answer, h, generic) {
  if (NOT_A_PLACE.has(answer.category) || (answer.category === 'amenity' && !AMENITIES.has(answer.type))) return false;
  const names = [answer.name, answer.name_en].filter(Boolean);
  const tagged = (answer.category === 'amenity' && ['hospital', 'clinic'].includes(answer.type)) || (answer.category === 'building' && answer.type === 'hospital') || answer.category === 'healthcare';
  const known = alsoCalled(h);
  // A college is not its hospital, except for the few that are known to share their buildings.
  if (!tagged && !names.some((name) => SAYS_HOSPITAL.test(name)) && !known?.college) return false;
  if (h.near && distanceKm([answer.lat, answer.lon], h.near) > h.reachKm) return false;
  // Known under another name on the map: the answer must be called exactly that.
  if (known && !generic && names.some((name) => { const got = telling(name); return got.length > 0 && within(got, telling(known.map)) && within(telling(known.map), got); })) return true;
  const area = [h.district, h.upazila].flatMap((place) => wordsOf(place));
  const said = (bangla) => names.flatMap((name) => telling(name, bangla));
  if (generic === 'upazila') {
    // "[Its upazila] Upazila Health Complex", in either script, and nothing else: not a union's centre in that upazila.
    if (!names.some((name) => /health complex|স্বাস্থ্য কমপ্লেক্স/i.test(name)) || names.some((name) => /union|sub.?cent|ইউনিয়ন|উপ-?স্বাস্থ্য/i.test(name))) return false;
    return within(said(false), ['upazila', 'thana', 'health', 'complex'].map(oneSpelling).concat(area));
  }
  if (generic === 'district') {
    // "[Its district] General Hospital" or "Adhunik Sadar Hospital": a hospital with a name of its own is another one.
    return names.some((name) => /hospital|হাসপাতাল/i.test(name)) && within(said(false), area) && said(true).every((word) => !/মেডিকেল|কলেজ|ক্লিনিক|চক্ষু|শিশু/.test(word));
  }
  // Asked for by its own name: the answer must be called the same, give or take a letter, in one of the two scripts.
  // Its town does not count on either side ("…, Dinajpur"), and what follows a comma may be an address.
  const elsewhere = (word) => !area.some((place) => alike(place, word));
  return [false, true].some((script) => {
    const whole = String((script ? h.name_bn : h.name) || '');
    const got = said(script).filter((word) => script || elsewhere(word));
    return [whole, whole.split(/,|\.\s|\s-\s|-\s/)[0]].some((form) => {
      const want = telling(form, script).filter((word) => script || elsewhere(word));
      return want.length > 0 && got.length > 0 && within(want, got) && within(got, want);
    });
  });
}
