/* Builds src/data/hospitals/: the hospitals, clinics, health centres, community clinics and diagnostic centres Nearby
   shows all over Bangladesh, also offline. One file for each division, so a phone only loads the part it is in.

   Three sources are put together:
   1. The map. "Bangladesh Health Facilities (OpenStreetMap Export)" by the Humanitarian OpenStreetMap Team,
      https://data.humdata.org/dataset/hotosm_bgd_health_facilities  (© OpenStreetMap contributors, ODbL).
      Download its GeoJSON zip and unpack it.
   2. The government's list. The DGHS Facility Registry, https://hrm.dghs.gov.bd/public/facility-registry , exported to
      Excel and turned into rows by scripts/read-registry.py (that file says which columns to export).
   3. Overture's places. Overture Maps Foundation, https://overturemaps.org : one list of places for the whole world,
      mostly from Meta's pages here. scripts/fetch-overture.mjs reads Bangladesh's places of care out of it.

     node scripts/build-hospitals.mjs --map path/to/health_facilities.geojson --registry path/to/rows.jsonl \\
       --overture path/to/overture-places.jsonl --overture-release 2026-12-16.0 \\
       --found path/to/found.json --wanted path/to/wanted.json

   --wanted writes the large hospitals the map's export does not have; scripts/find-on-map.mjs looks for them on the
   map by name and writes --found; then this script is run again.

   The map's positions were drawn by people looking at the place. The registry's were typed in by each facility, and
   measured against the map about a third of them are a kilometre or more off. So:
   - a registry row is left out when its position is rough, is shared by three or more different facilities (a town's
     centre typed in for everyone), lies where the map knows another district, or lies far from the rest of its own
     upazila or union;
   - a facility both sources have is listed once, at the map's position;
   - what is left of the registry is listed with its id starting "g", and the app shows it as a place whose position
     is not confirmed (src/features/nearby/country.js);
   - a large hospital is not left out for want of a position: it is looked for on the map by name, and failing that
     listed with its id starting "a", in the middle of its upazila, as a place known by its area only.
   Overture knows many private hospitals, clinics and diagnostic centres that neither of the two has, and where they
   are: measured against the map, three of four of its positions are within 200 m, but one in seven is more than a
   kilometre off, and nobody has checked that a place is still there. So:
   - a place of Overture's is taken only when its own name says what it is and Overture is fairly sure of it;
   - a pin far from where the other places with the same address or postcode stand is left out, and so is an
     upazila health complex that is none of the registry's: such pins were dropped on the wrong town;
   - a place that the map has too is listed once, at the map's position;
   - a place that the registry has too is listed once, as the registry's entry: where the registry's own position
     agrees with Overture's pin its id starts with "c" (two sources, so the position counts as confirmed); where
     it does not, or there is none, the entry is moved to the pin and its id starts with "q", but only when the
     pin lies in the upazila the registry names;
   - what only Overture has is listed with its id starting "o"; the app shows "q" and "o" as places whose position
     is not confirmed;
   - a pin that three or more of Overture's rows share is the middle of a town or of a neighbourhood, given to every
     page whose owner named only that: it is not where any of them stands. No registry entry is moved to such a
     pin, and a place that only Overture has there is listed with its id starting "p": by its district alone,
     without a pin on the map, like the places known by their area only;
   - a registry row that was left out for its position is still used when the map or Overture has that facility:
     it gives the place its Bangla name, its number and its upazila.
   One mobile number and one name in one district is one place, listed once (village clinics apart). A number that
   then still stands at differently named places in more than one upazila is shown at none of them: it cannot be
   the number of each.
   What counts as a place of care, its kind and how its name is written is decided by src/features/nearby/placeRules.js.
   The script prints what it did, so a new export can be checked. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import saved from '../src/data/bangladeshHospitals.js';
import { DIVISIONS } from '../src/data/divisions.js';
import { distanceKm, namesOf, samePlace, savedFor } from '../src/features/nearby/hospitals.js';
import { KINDS, isCarePlace, isPersonsName, kindOf, plainName, properName, statedKind, tidyName } from '../src/features/nearby/placeRules.js';
import { CELL, MARGIN, cellOf } from '../src/features/nearby/cells.js';
import { DISTRICTS_BN, areaNames } from './area-names.mjs';
import { alsoCalled, isTheHospital } from './map-names.mjs';
import { SPELT_NOW, soundOf, soundsAlike, soundsWithin } from './name-sounds.mjs';

const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const [mapFile, registryFile] = [arg('--map'), arg('--registry')];
if (!mapFile || !registryFile) { console.error('usage: node scripts/build-hospitals.mjs --map health_facilities.geojson --registry rows.jsonl'); process.exit(1); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/data/hospitals');
const readme = path.join(path.dirname(mapFile), 'README.txt');
const mapDay = (fs.existsSync(readme) && /Snapshot:\s*(\d{4}-\d{2}-\d{2})/.exec(fs.readFileSync(readme, 'utf8'))?.[1]) || '';
const registryDay = arg('--registry-day') || fs.statSync(registryFile).mtime.toISOString().slice(0, 10);
const overtureFile = arg('--overture');
const overtureDay = overtureFile ? (/^\d{4}-\d{2}-\d{2}/.exec(arg('--overture-release') || '')?.[0] || '') : '';

const INSIDE = { lat: [20.5, 26.7], lon: [87.9, 92.8] }; // Bangladesh, generously
const inside = (lat, lon) => lat >= INSIDE.lat[0] && lat <= INSIDE.lat[1] && lon >= INSIDE.lon[0] && lon <= INSIDE.lon[1];
const divisionOf = (name) => DIVISIONS.findIndex((d) => d.names.some((n) => n.toLowerCase() === String(name || '').toLowerCase()));
/* Districts are written the way the government writes them now; the map's export still has some older spellings. */
const DISTRICT_NOW = { Barisal: 'Barishal', Bogra: 'Bogura', Brahamanbaria: 'Brahmanbaria', Nawabganj: 'Chapainawabganj', Chittagong: 'Chattogram', Comilla: 'Cumilla', Jessore: 'Jashore', Jhalokati: 'Jhalokathi', Maulvibazar: 'Moulvibazar', Netrakona: 'Netrokona', Khagrachari: 'Khagrachhari' };
const district = (name) => DISTRICT_NOW[name] || name || '';
/* An upazila is written one way. The registry and the map spell 47 of them differently ("Banaripara" and "Banari
   Para", "Bogura Sadar" and "Bogra Sadar"), and so one upazila showed under two names. The spelling on the right is
   the registry's, which is the government's own; where the registry itself has two, or an older one than the
   district's ("Maulvibazar Sadar" in Moulvibazar, "Chittogram Port"), the one that goes with the district's name.
   Each pair was looked at: Dhamrai and Demra, Ramganj and Ramgati, Nasirnagar and Nabinagar, Amtali and Taltali
   sound alike and are four pairs of different upazilas. */
const UPAZILA_NOW = {
  Sabujbagh: 'Sabujbag', Shahbagh: 'Shahbag', 'Sher-e-bangla Nagar': 'Sher-e-Bangla Nagar', 'Kuliar Char': 'Kuliarchar', 'Tungi Para': 'Tungipara',
  'Kotali Para': 'Kotalipara', 'Shib Char': 'Shibchar', 'Balia Kandi': 'Baliakandi', Roypur: 'Raipur', 'Noakhali Sadar (Sudharam)': 'Noakhali Sadar',
  'Baghai Chhari': 'Baghaichari', 'Belai Chhari': 'Belaichari', 'Jurai Chhari': 'Juraichari', 'Kawkhali (Betbunia)': 'Kowkhali', 'Brahman Para': 'Brahmanpara',
  Manoharganj: 'Monoharganj', 'Comilla Adarsha Sadar': 'Cumilla Adarsha Sadar', 'Comilla Sadar Dakshin': 'Cumilla Sadar Dakshin', Fatikchhari: 'Fatikchari',
  'Chittagong Port': 'Chattogram Port', 'Chittogram Port': 'Chattogram Port', 'Haim Char': 'Haimchar', Naikhongchhari: 'Naikhongchari', Rowangchhari: 'Rowangchari',
  Manikchhari: 'Manikchari', 'Ullah Para': 'Ullahpara', 'Bogra Sadar': 'Bogura Sadar', 'Nawabganj Sadar': 'Chapainawabganj Sadar', Paikgachha: 'Paikgacha',
  'Bagher Para': 'Bagherpara', Chaugachha: 'Chaugacha', Jhikargachha: 'Jhikargacha', Manirampur: 'Monirampur', 'Mujib Nagar': 'Mujibnagar', 'Kala Para': 'Kalapara',
  'Banari Para': 'Banaripara', 'Barisal Sadar (Kotwali)': 'Barishal Sadar', Burhanuddin: 'Borhanuddin', 'Char Fasson': 'Charfasson', Charfession: 'Charfasson',
  'Jhalokati Sadar': 'Jhalokathi Sadar', 'Maulvibazar Sadar': 'Moulvibazar Sadar', 'Maulvi Bazar Sadar': 'Moulvibazar Sadar', 'Beani Bazar': 'Beanibazar',
  Golabganj: 'Golapganj', Saghatta: 'Saghata', 'Mitha Pukur': 'Mithapukur', Gaffargaon: 'Gafargaon', Gauripur: 'Gouripur', Muktagachha: 'Muktagacha',
};
const upazilaNow = (name) => UPAZILA_NOW[name] || name || '';
const spaced = (text) => String(text || '').replace(/\s+/g, ' ').trim();
const left = (table, why) => { table[why] = (table[why] || 0) + 1; };
const fromRegistryId = (h) => h.id[0] === 'g' || h.id[0] === 'a'; // "a": known by its area only, see "the large hospitals"
const fromOvertureId = (h) => h.id[0] === 'o';
const fromMapId = (h) => !fromRegistryId(h) && !fromOvertureId(h);
const km = (a, b) => distanceKm([a.lat, a.lon], [b.lat, b.lon]);

// A grid, so "what is near this point" does not mean looking at every place.
const grid = (cell) => {
  const cells = new Map();
  const key = (lat, lon) => `${Math.floor(lat / cell)}:${Math.floor(lon / cell)}`;
  return {
    add(place) { const k = key(place.lat, place.lon); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(place); },
    *near({ lat, lon }, rings = 1) {
      const [row, col] = [Math.floor(lat / cell), Math.floor(lon / cell)];
      for (let r = row - rings; r <= row + rings; r += 1) for (let c = col - rings; c <= col + rings; c += 1) yield* (cells.get(`${r}:${c}`) || []);
    },
  };
};

/* What a name is called by, without the words every such place has: "Ama Clinic" and "Ama Clinic and Diagnostic
   Centre Ltd." are both "ama". `core1` leaves off what follows a comma, which is usually the town. */
const EVERY_PLACE_HAS = new Set(['ltd', 'limited', 'pvt', 'private', 'and', 'the', 'of', 'unit', 'hospital', 'hospitals', 'clinic', 'diagnostic', 'diagnostics', 'center',
  'centre', 'complex', 'consultation', 'consultancy', 'lab', 'laboratory', 'pathology', 'services', 'service', 'nursing', 'home', 'general', 'specialized', 'specialised']);
/* The same words as the registry's typists spell them: "Diagonistic", "Dignostic", "Hspital", "Hosptal". */
const MISSPELT = /^(d[ai]{1,2}g[a-z]*st[a-z]*cs?|h[ao]?sp[a-z]*t[a-z]*ls?|cl[ie]n[ie][ck]s?|cent[aeiou]?rs?)$/;
/* Initials are one word however they are typed: "M.A.G Osmani", "M A G Osmani" and "MAG Osmani". */
const initialsJoined = (plain) => plain.replace(/\b([a-z]) (?=[a-z]\b)/g, '$1');
/* "Community" says nothing in "… Community Clinic", which every village clinic is called, but it does in "Rangpur
   Community Medical College Hospital", which is not Rangpur Medical College Hospital. */
const coreOf = (name) => [...new Set(initialsJoined(plainName(String(name).replace(/[’']s\b/gi, 's'))).replace(/\bcommunity (clinic|health ?care)s?\b/g, ' ').split(' ').filter((w) => w && !EVERY_PLACE_HAS.has(w) && !MISSPELT.test(w)).map((w) => SPELT_NOW[w] || w))].sort().join(' ');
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
/**
 * Two entries on the same spot whose names differ only as two typists would spell one name: "Womens & Childrens
 * General Hospital" and "Women and Children's General Hospital", "Al-Shefa" and "Al Shifa". Every word of the
 * shorter name must be in the other one; `spare` is how many more words the other one may have.
 */
function speltAlike(a, b, spare = 0) {
  const [few, many] = [a.core.split(' '), b.core.split(' ')].sort((x, y) => x.length - y.length);
  if (!few[0] || many.length - few.length > spare) return false;
  const free = [...many];
  return few.every((word) => {
    const at = free.findIndex((other) => other === word || (word.length >= 5 && other.length >= 5 && lettersApart(word, other) <= (word.length >= 8 ? 2 : 1)));
    if (at < 0) return false;
    free.splice(at, 1);
    return true;
  });
}
const says = (words) => new RegExp(words.normalize('NFC'), 'i');
/* "Bhola Diagnostic Centre" and "Bhola General Hospital" share the one word that tells, and are two places: where a
   name says only that tests are done there and the other only that it is a hospital or clinic, they are not one. */
const TESTS_ONLY = says('diagnos|patholog|\\blab\\b|imaging|ডায়াগ|ডায়গ|প্যাথলজি|ল্যাব');
const BEDS = says('hospital|clinic|nursing home|health complex|maternity|হাসপাতাল|হসপিটাল|ক্লিনিক|নার্সিং হোম|স্বাস্থ্য কমপ্লেক্স');
const sortOf = (h) => { const said = `${h.name} ${h.name_bn || ''}`.normalize('NFC'); return (BEDS.test(said) ? 'b' : '') + (TESTS_ONLY.test(said) ? 't' : ''); };
const twoSorts = (a, b) => { const [x, y] = [sortOf(a), sortOf(b)]; return (x === 'b' && y === 't') || (x === 't' && y === 'b'); };
/* An upazila health complex is told by its upazila alone, however its name is put together: "Trishal Upazila Health
   Complex", "Upazila Health Complex, Trishal; Mymensingh", or just "উপজেলা স্বাস্থ্য কমপ্লেক্স", where its place says which. */
const HEALTH_COMPLEX = says('up[ao]zill?a (health complex|hospital)|উপজেলা স্বাস্থ্য (কমপ্লেক্স|কেন্দ্র)|উপজেলা হাসপাতাল');
/* So is a district's own hospital by its district: "Netrokona Sadar Hospital", "250 Bedded General Hospital, Feni",
   "জেলা হাসপাতাল-বরগুনা" name nothing but the district and the kind of hospital. */
const DISTRICT_HOSPITAL = says('(district|sadar|zill?a|general) hospital|\\d+ ?bed|জেলা (সদর )?হাসপাতাল|সদর হাসপাতাল|জেনারেল হাসপাতাল');
const KIND_SOUNDS = new Set(['dstrkt', 'sdr', 'jl', 'dnk', 'mdrn', 'bdstd', 'gbt', 'gbrnmnt', 'srkr', 'srkar']);
const MEDICAL_COLLEGE = says('medical college|মেডিকেল কলেজ|মেডিক্যাল কলেজ');
const soundIn = (place, name) => {
  const sound = soundOf(name);
  const said = String(name).normalize('NFC');
  if (!place.district) return sound;
  const ofDistrict = new Set(soundOf(place.district).split(' '));
  const own = sound.split(' ').filter((word) => word && !ofDistrict.has(word));
  if (HEALTH_COMPLEX.test(said)) return `uhc ${(own.length ? own : soundOf(place.upazila).split(' ')).join(' ')}`.trim();
  if (DISTRICT_HOSPITAL.test(said) && !MEDICAL_COLLEGE.test(said) && own.every((word) => KIND_SOUNDS.has(word) || /^\d+$/.test(word))) return `dh ${[...ofDistrict].join(' ')}`;
  return sound;
};
/* What a medical college is called by, in sounds: without "medical college", its district, and its initials
   ("Chittagong Medical College Hospital CMCH" and "Chattogram Medical College Hospital" are called by nothing more). */
const collegeWords = (place) => {
  const said = place.name.replace(/\b[A-Z]{2,5}\b/g, ' ');
  return soundOf(said).split(' ').filter((word) => word.length >= 2 && !['mdkl', 'klj'].includes(word) && !districtSounds.has(word));
};
/** Two medical colleges that are called the same: every word of the shorter name is in the other ("Anam" and "Savar
    Anam"), or both are called by nothing but a district. "Rangpur Community Medical College" is not "Rangpur Medical College". */
const sameCollege = (a, b) => {
  const [few, many] = [collegeWords(a), collegeWords(b)].sort((x, y) => x.length - y.length);
  return few.length ? few.every((word) => many.includes(word)) : many.length === 0;
};
const named = (place) => Object.assign(place, {
  sound: soundIn(place, place.name), sound_bn: place.name_bn ? soundIn(place, place.name_bn) : '',
  plain: plainName(place.name).split(' ').filter((w) => !['ltd', 'limited', 'pvt', 'private', 'and', 'the'].includes(w)).join(' '),
  core: coreOf(place.name), core1: coreOf(place.name.split(',')[0]),
});
const sameCore = (a, b) => Boolean((a.core && a.core === b.core) || (a.core1 && a.core1 === b.core1));

/* ---------- 1. the map ---------- */
const mapLeft = {};
const centre = ({ type, coordinates }) => {
  if (type === 'Point') return [coordinates[1], coordinates[0]];
  const ring = (type === 'Polygon' ? coordinates[0] : coordinates[0][0]).slice(0, -1);
  return [ring.reduce((sum, p) => sum + p[1], 0) / ring.length, ring.reduce((sum, p) => sum + p[0], 0) / ring.length];
};
/** The map's tag for a place of care; null for pharmacies, dentists, single doctors and the like. */
const tagged = (p) => {
  if (['hospital', 'clinic'].includes(p.amenity)) return p.amenity;
  if (p.amenity) return null;
  if (['hospital', 'clinic'].includes(p.healthcare)) return p.healthcare;
  if (p.healthcare === 'laboratory') return 'diagnostic';
  if (['centre', 'yes', 'hospice'].includes(p.healthcare)) return 'named'; // only as good as its name
  return null;
};
const SAYS_CARE = /hospital|clinic|health|cent(re|er)|complex|হাসপাতাল|ক্লিনিক|স্বাস্থ্য|কেন্দ্র/i;
const features = JSON.parse(fs.readFileSync(mapFile, 'utf8')).features;
const everyDistrict = grid(0.15); // every named entry of the map with its district, to check the registry against
const whereabouts = grid(0.05); // which upazila stands where, for a place that only comes with a position (Overture's)
const fromMap = [];
for (const { properties: p, geometry } of features) {
  const [lat, lon] = geometry ? centre(geometry) : [];
  if (inside(lat, lon) && p.adm2_name) everyDistrict.add({ lat, lon, district: district(p.adm2_name), division: divisionOf(p.adm1_name) });
  // The export says in which upazila each entry lies, worked out from the borders: worth three of the registry's say-so.
  if (inside(lat, lon) && p.adm2_name && divisionOf(p.adm1_name) >= 0) whereabouts.add({ lat, lon, division: divisionOf(p.adm1_name), district: district(p.adm2_name), upazila: spaced(p.adm3_name), counts: 3 });
  const tag = tagged(p);
  if (!tag) { left(mapLeft, 'another kind of place (pharmacy, dentist, single doctor…)'); continue; }
  const { name, name_bn, rest } = namesOf({ name: p.name, en: p.name_en, bn: p.name_bn });
  if (!name) { left(mapLeft, 'no name'); continue; }
  if (![p.name, p.name_en, p.name_bn, name, name_bn].filter(Boolean).every(isCarePlace) || isPersonsName(name) || (tag === 'named' && !SAYS_CARE.test(`${name} ${name_bn || ''}`))) { left(mapLeft, 'not a place of care, or one room of a hospital'); continue; }
  if (!inside(lat, lon)) { left(mapLeft, 'no position, or outside Bangladesh'); continue; }
  const division = divisionOf(p.adm1_name);
  if (division < 0) { left(mapLeft, 'no division'); continue; }
  const [type, number] = String(p.id).split('/');
  fromMap.push(named({
    id: `${type[0]}${number}`, name, name_bn, lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)),
    kind: kindOf(`${name} ${name_bn || ''}`, tag === 'named' ? 'clinic' : tag), division,
    district: district(p.adm2_name), upazila: spaced(p.adm3_name), extra: spaced(p.addr_full || rest), phone: '',
    shape: geometry.type !== 'Point',
  }));
}

/* ---------- 2. the government's list ---------- */
const registryLeft = {};
const CARE = new Set(['Hospital/Clinic', 'Outpatient Clinic', 'Medical Practice/Diagnostic']);
/* The hospitals everybody in their district knows: medical college hospitals, district hospitals, national institutes,
   upazila health complexes and the like. Such a row is a hospital whatever else the registry says about it, and it is
   not given up because its typed-in position is weak: see "the large hospitals" below. */
const LARGE = /^(Medical College Hospital|Postgraduate Institute & Hospital|Specialized Hospital|District\/General Hospital|General Hospital \(Non District Hospital\)|Upazila Health Complex|\d+-bed Hospital|Chest Disease Hospital|Infectious Disease Hospital|Trauma Center|Combined Military Hospital|Leprosy Hospital|Other Hospital|Special Purpose Hospital|City Corporation \/ Municipality Hospital)$/;
const isLarge = (r) => LARGE.test(r.Type) || (r.Type === 'Other' && /(district|sadar|general) hospital/i.test(r.Name))
  || (/^(Private|NGO) Hospital/.test(r.Type) && /medical college/i.test(r.Name)); // a private medical college's hospital
/**
 * The registry's own type of facility → Nearby's kind; null for what Nearby does not list (offices, colleges, stores,
 * jail hospitals, blood banks, dental and alternative medicine). The type decides, not the "function" column: that
 * one is empty for thousands of hospitals and clinics, and says "Administration" for some district hospitals.
 */
const registryKind = (r, name) => {
  if (isLarge(r)) return kindOf(name, 'hospital');
  if (r.Type === 'Community Clinic') return 'community-clinic';
  if (/^(Union Health|Maternal & Child|Urban Dispensary|Urban Primary|Specialized Health Center)/.test(r.Type)) return 'health-centre';
  if (/^(Chest Disease|School Health|Family Planning) Clinic/.test(r.Type)) return 'clinic';
  if (r.Type === 'Consultancy & Diagnostic Center') return kindOf(name, 'diagnostic');
  if (/^(Private|NGO) Hospital/.test(r.Type)) return kindOf(name, 'clinic');
  // Two types hold all sorts of things: a row of theirs counts when it says it is a place of care.
  if (/^(Other|NGO for Government Health Service support)$/.test(r.Type) && (CARE.has(r.Function) || /hospital|clinic|হাসপাতাল|ক্লিনিক/i.test(name))) return kindOf(name, 'clinic');
  return null;
};
const decimals = (text) => (String(text).split('.')[1] || '').length;
const mobile = (text) => { const digits = String(text || '').replace(/\D/g, '').replace(/^88/, ''); return /^01[3-9]\d{8}$/.test(digits) ? digits : ''; };
const banglaName = (text) => {
  const { name } = tidyName(properName(text));
  return /[\u0980-\u09ff]/.test(name) && !/[A-Za-z]{3}/.test(name) && name.length <= 80 && isCarePlace(name) ? name : null;
};

/* A village clinic's row sometimes gives only where it stands ("Habla Dakshin", "Uttar") or whom it is named after
   ("Mst. Rahima Khatun"). The registry's type says that it is a community clinic, and so does its Bangla name. */
const SAYS_CLINIC = /cl[a-z]?n[a-z]?[ck]|\bc\.? ?c\b/i;
const registry = fs.readFileSync(registryFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
let candidates = [];
const unplaced = []; // large hospitals whose position cannot be used: another source has to say where they are
const adrift = []; // other rows left out for their position: still that facility's Bangla name, number and upazila
let completed = 0;
for (const r of registry) {
  const { name: asTyped } = tidyName(properName(r.Name));
  const unsaid = r.Type === 'Community Clinic' && /[A-Za-z]{2}/.test(asTyped) && !SAYS_CLINIC.test(asTyped);
  const name = unsaid ? `${asTyped} Community Clinic` : asTyped;
  if (unsaid) completed += 1;
  const kind = registryKind(r, `${r.Name} ${r.Namebn}`);
  if (!kind) { left(registryLeft, 'not a kind Nearby lists (an office, a college, a store, a blood bank, dental…)'); continue; }
  if (!name || ![r.Name, r.Namebn, name].filter(Boolean).every(isCarePlace)) { left(registryLeft, 'not a place of care by its name (pharmacy, dental, a doctor\'s own room…)'); continue; }
  // "… 50 Bed Hospital Building Was Handed Over To Ministry Of Education …": a note about the place, where its name should be.
  if (name.length > 90 || /handed over/i.test(name)) { left(registryLeft, 'a note in place of a name'); continue; }
  const division = divisionOf(r.Division);
  if (division < 0) { left(registryLeft, 'no division'); continue; }
  const large = isLarge(r);
  const [lat, lon] = [Number(r.Lat), Number(r.Lon)];
  const place = named({
    id: `g${r.Id}`, name, name_bn: banglaName(r.Namebn), lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)), kind, division,
    district: district(spaced(r.District)), upazila: spaced(r.Upazila), extra: spaced(r.Union), phone: mobile(r.Mobile), shape: false, large,
    programme: /^(NGO|Other)/.test(r.Type), // these types also hold an organisation's work in an upazila, which is no one place
  });
  // A large hospital may be rounded to about a kilometre: it is found by name anyway.
  const why = !r.Lat || !r.Lon || !inside(lat, lon) ? 'no position, or one outside Bangladesh' : Math.min(decimals(r.Lat), decimals(r.Lon)) < (large ? 2 : 3) ? 'a position rounded to a kilometre or more' : '';
  if (!why) candidates.push(place);
  else if (large) unplaced.push(Object.assign(place, { lost: why }));
  else { left(registryLeft, why); adrift.push(Object.assign(place, { lost: why })); }
}
/** Rows that fail a check are left out; a large hospital only loses its position. */
const sift = (why, keep) => {
  candidates = candidates.filter((h) => {
    if (keep(h)) return true;
    if (h.large) unplaced.push(Object.assign(h, { lost: why })); else { left(registryLeft, why); adrift.push(Object.assign(h, { lost: why })); }
    return false;
  });
};

// The same point for three or more different facilities is a town's centre typed in for everyone, not where any of
// them is. One hospital registered twice (as a hospital and for its laboratory) on one point is still one facility.
// A large hospital stays: it does stand in that town, and its position is marked as unconfirmed.
const point = (h) => `${h.lat.toFixed(5)},${h.lon.toFixed(5)}`;
const onPoint = new Map();
for (const h of candidates) { if (!onPoint.has(point(h))) onPoint.set(point(h), new Set()); onPoint.get(point(h)).add(h.core1 || h.plain); }
sift('a position shared by three or more different facilities', (h) => h.large || onPoint.get(point(h)).size < 3);
sift('a position where the map knows another district', (h) => {
  const around = [...everyDistrict.near(h, 1)].filter((m) => km(h, m) <= 15);
  return !around.length || around.some((m) => m.district === h.district);
});
// Where the map has nothing that close, at least the division must be one the map knows in that region.
sift('a position where the map knows another division', (h) => {
  const around = [...everyDistrict.near(h, 3)].filter((m) => km(h, m) <= 45);
  return !around.length || around.some((m) => m.division === h.division);
});
// Where the rest of its upazila or union lies: a row far outside that was typed in wrongly.
const middle = (numbers) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];
const groupsBy = (groupOf) => {
  const groups = new Map();
  for (const h of candidates) { const key = groupOf(h); if (key) { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(h); } }
  return groups;
};
/** Where a group lies: the middle of its rows, and how far from it a row usually is. */
const lieOf = (group) => {
  const at = { lat: middle(group.map((h) => h.lat)), lon: middle(group.map((h) => h.lon)) };
  return { ...at, usual: middle(group.map((h) => km(h, at))) };
};
/* A thana of a city is a few kilometres across: there, 10 km from its middle is another part of the town. "Labaid Cardiac Hospital"
   of Dhanmondi had its pin 5 km off, and many rows of Dhaka and Chattogram have the point the registry's own map opens with. Such a
   thana is known by having next to no village clinics in the whole registry. Of its rows more than 4 km from its middle, and more than four times as far as is usual
   there, every one whose true place the map knows was typed in wrongly (6 of 6); of the others, 19 of 245 are. */
const rowsOf = new Map(); // "district/upazila" → how many rows the registry has there, and how many of them are a village's
for (const r of registry) {
  const key = `${district(spaced(r.District))}/${spaced(r.Upazila)}`;
  if (!rowsOf.has(key)) rowsOf.set(key, [0, 0]);
  rowsOf.get(key)[0] += 1;
  if (/^(Community Clinic|Union )/.test(r.Type)) rowsOf.get(key)[1] += 1;
}
const inACity = (key, group, lie) => rowsOf.has(key) && group.length >= 8 && lie.usual < 2.5 && rowsOf.get(key)[1] < rowsOf.get(key)[0] / 20;
const farFromItsOwn = (groupOf, least, floorKm, times) => {
  const far = new Set();
  for (const [key, group] of groupsBy(groupOf)) {
    if (group.length < least) continue;
    const lie = lieOf(group);
    const reach = inACity(key, group, lie) ? Math.max(4, 4 * lie.usual) : Math.max(floorKm, times * lie.usual);
    for (const h of group) if (km(h, lie) > reach) far.add(h);
  }
  return far;
};
const upazilaOf = (h) => `${h.district}/${h.upazila}`;
const farInUpazila = farFromItsOwn(upazilaOf, 5, 10, 2.5);
sift('a position far from the rest of its upazila', (h) => !farInUpazila.has(h));
const farInUnion = farFromItsOwn((h) => (h.extra ? `${h.district}/${h.upazila}/${h.extra}` : null), 3, 6, 3);
sift('a position far from the rest of its union', (h) => !farInUnion.has(h));
// One mobile number for many facilities is an agent's, not a front desk's.
const calls = new Map();
for (const h of [...candidates, ...unplaced, ...adrift]) if (h.phone) calls.set(h.phone, (calls.get(h.phone) || 0) + 1);
for (const h of [...candidates, ...unplaced, ...adrift]) if (h.phone && calls.get(h.phone) > 2) h.phone = '';

/* ---------- the large hospitals ---------- */
/* The map's export only has what is tagged as a hospital or clinic. Many large hospitals are drawn as a building
   instead, and so are missing from it: Sher-e-Bangla Medical College Hospital in Barishal is one. scripts/find-on-map.mjs
   asks OpenStreetMap's search for each large hospital by name and keeps the answers in a file (--found). A hospital
   found there stands at the map's position, under the map's id. */
const found = arg('--found') && fs.existsSync(arg('--found')) ? JSON.parse(fs.readFileSync(arg('--found'), 'utf8')) : {};
const lookupKey = (h) => `${h.name}|${h.district}`;
const upazilaLies = new Map([...groupsBy(upazilaOf)].filter(([, group]) => group.length >= 3).map(([key, group]) => [key, lieOf(group)]));
const districtLies = new Map([...groupsBy((h) => h.district)].map(([key, group]) => [key, lieOf(group)]));
const districtSounds = new Map([...districtLies].map(([name, lie]) => [soundOf(name), { name, lie }]));
/** A large hospital as scripts/find-on-map.mjs is asked for it: its names, and where its upazila (or district) lies. */
const asWanted = (h) => {
  const lie = upazilaLies.get(upazilaOf(h)) || districtLies.get(h.district) || null;
  return { key: lookupKey(h), name: h.name, name_bn: h.name_bn || '', district: h.district, upazila: h.upazila,
    near: lie ? [lie.lat, lie.lon] : null, reachKm: lie ? Math.round(Math.max(upazilaLies.has(upazilaOf(h)) ? 12 : 45, 3 * lie.usual)) : null };
};
/** The map's answer for a large hospital, when it has one and the rules of scripts/map-names.mjs (still) take it. */
const onTheMap = (h) => {
  const hit = found[lookupKey(h)]?.hit;
  return hit && isTheHospital(hit, asWanted(h), hit.generic) ? hit : null;
};
/** A hospital the map knows under another name is listed under the name people know it by (scripts/map-names.mjs). */
const underItsOwnName = (h) => { const known = alsoCalled(h); return known ? named(Object.assign(h, { name: known.show })) : h; };
const onMapByName = { 'found on the map by name': 0, 'at the registry\'s position, unconfirmed': 0, 'at its medical college\'s position, unconfirmed': 0, 'known by its upazila only': 0,
  'on a point typed in for other facilities too, for want of anything better': 0, 'nowhere: not listed': 0 };
const SMALL_UPAZILA_KM = 8; // where an upazila's places usually lie this close to its middle, the middle says roughly where a hospital is
const colleges = registry.filter((r) => r.Type === 'Medical College' && r.Lat && r.Lon && inside(Number(r.Lat), Number(r.Lon)) && Math.min(decimals(r.Lat), decimals(r.Lon)) >= 3)
  .map((r) => ({ core: coreOf(r.Name), district: district(spaced(r.District)), lat: Number(Number(r.Lat).toFixed(5)), lon: Number(Number(r.Lon).toFixed(5)) }));
const nowhere = [];
/* A field ambulance or a base's sick bay is in the registry as a hospital, and is not one a person can walk into. */
const NOT_FOR_EVERYONE = /\b(mds|fd amb|bns|baf|med sqn|adhoc cmh|cantonment board)\b/i;
for (const h of [...candidates.filter((c) => c.large), ...unplaced]) {
  const hit = onTheMap(h);
  const hadPosition = !h.lost;
  // The point of three or more different facilities is where one of them stands at most: "Bashundhara Ad-din Medical
  // College Hospital" in Keraniganj was typed in on the point of its sister hospital across the river. Such a point
  // is only used when nothing better is known.
  const copied = hadPosition && onPoint.get(point(h)).size >= 3;
  if (hit) {
    underItsOwnName(Object.assign(h, { id: hit.osm, lat: Number(hit.lat.toFixed(5)), lon: Number(hit.lon.toFixed(5)), lost: '' }));
    onMapByName['found on the map by name'] += 1;
  } else if (hadPosition && !copied) {
    onMapByName['at the registry\'s position, unconfirmed'] += 1;
  } else {
    // A medical college hospital stands on or beside its college's grounds, and the registry has the college too.
    const college = colleges.find((c) => c.district === h.district && c.core && c.core === h.core);
    const lie = upazilaLies.get(upazilaOf(h));
    if (college) { Object.assign(h, { lat: college.lat, lon: college.lon, lost: '' }); onMapByName['at its medical college\'s position, unconfirmed'] += 1; }
    else if (lie && (lie.usual <= SMALL_UPAZILA_KM || (h.upazila && !copied))) {
      // Nobody says where it stands, only which upazila it is in: it is listed there, without a pin on the map.
      // In a large upazila its middle says little ("St. Martin 10 bed Hospital" is on an island off Teknaf), but the
      // row names the upazila, and a hospital that is left out is missed.
      Object.assign(h, { id: `a${h.id.slice(1)}`, lat: Number(lie.lat.toFixed(3)), lon: Number(lie.lon.toFixed(3)), lost: '', rough: true });
      onMapByName['known by its upazila only'] += 1;
    } else if (copied) onMapByName['on a point typed in for other facilities too, for want of anything better'] += 1;
    else if (!lie && districtLies.has(h.district) && !NOT_FOR_EVERYONE.test(h.name)) {
      // Nothing says where its upazila lies (a new upazila, or none is named): it is listed in its district's town.
      const town = districtLies.get(h.district);
      Object.assign(h, { id: `a${h.id.slice(1)}`, lat: Number(town.lat.toFixed(3)), lon: Number(town.lon.toFixed(3)), lost: '', rough: true });
      onMapByName['known by its upazila only'] += 1;
    } else { onMapByName['nowhere: not listed'] += 1; nowhere.push(h); }
  }
  if (!hadPosition && !h.lost) candidates.push(h);
}
/* Some medical colleges are in the registry as a college only, without a row for their hospital ("Dhaka National
   Medical College"). Such a hospital is listed when the map knows it by name; otherwise it stays out, because all
   the registry says of the college is that it teaches. */
// "Rangpur Community Hospital Medical College" is not "Rangpur Medical College": here every word but "hospital" counts.
const collegeOf = (h) => `${h.district}|${h.plain.split(' ').filter((w) => !/^hospitals?$/.test(w)).map((w) => SPELT_NOW[w] || w).join(' ')}`;
const largeNames = new Set([...candidates, ...unplaced].filter((h) => h.large).map(collegeOf));
const collegeHospitals = registry.filter((r) => r.Type === 'Medical College' && divisionOf(r.Division) >= 0)
  .map((r) => named({
    id: `g${r.Id}`, name: `${tidyName(properName(r.Name)).name.replace(/\s*(&|and)?\s*hospital$/i, '')} Hospital`, name_bn: null, lat: 0, lon: 0, kind: 'hospital', division: divisionOf(r.Division),
    district: district(spaced(r.District)), upazila: spaced(r.Upazila), extra: '', phone: '', shape: false, large: true, ofCollege: true,
  }))
  .filter((h) => h.core && !largeNames.has(collegeOf(h)) && isCarePlace(h.name));
for (const h of collegeHospitals) {
  const hit = onTheMap(h);
  if (!hit) continue;
  candidates.push(underItsOwnName(Object.assign(h, { id: hit.osm, lat: Number(hit.lat.toFixed(5)), lon: Number(hit.lon.toFixed(5)) })));
  onMapByName['found on the map by name'] += 1;
}
const fromRegistry = candidates;

/* ---------- 2b. Overture's places ---------- */
/* What Overture files as a hospital is often none: a doctor's own page, the office of an agent for hospitals abroad,
   a shop that mends telephones ("Mobile Hospital"). So the name has to say what the place is, the rules for every
   place of care (placeRules.js) have to let it through, Overture must not file it under something else altogether,
   and Overture has to be at least half sure that it exists. */
const overtureLeft = {};
const fromOverture = [];
const OVERTURE_SAYS = says('hospitals?\\b(?! (road|rd|more|mor|gate|para|market|lane|goli|field|bazar|mosque|masjid))|হাসপাতাল(?! ?(রোড|মোড়|গেট|পাড়া|মার্কেট|সড়ক|মাঠ|মসজিদ))|clinic|diagnos|nursing home|health (complex|cent(re|er))|medical cent(re|er)|maternity|patholog|হসপিটাল|ক্লিনিক|ডায়াগ|ডায়গ|নার্সিং হোম|স্বাস্থ্য (কমপ্লেক্স|কেন্দ্র)|মেডিকেল সেন্টার|প্যাথলজি');
/* A name that says it less plainly ("Epic Health Care", "Labscan Medical Services", "Enam Cancer Center", "Rx Point
   Lab") or is misspelt ("Helth Complex", "হাস্পাতাল"): taken only where Overture files the place under health care and
   is fairly sure of it, because a shop or a person's page is called such things too. */
const OVERTURE_SAYS_LESS = says('health ?care|medi ?care|medical (services?|care)|\\blabs?\\b|\\b(mri|ct scan|x-?ray|sono)|imaging|treatment cent'
  + '|(diabet|cancer|heart|cardiac|eye|kidney|trauma|spine|limb|fertility|dialysis|burn|chest|neuro|ortho|thyroid)[a-z]* (care )?(cent(re|er)|foundation|institute)'
  + '|institute of [a-z ]*(health|disease|medicine)|\\b(cmh|mcwc)\\b|h[ea]+lth complex|poli ?clini|হাস্পাতাল|সাস্থ্য কমপ্লেক্স|হেলথ ?কেয়ার|হেলথ সেন্টার|মেডিকেল সার্ভিস|মেডিকেল কেয়ার|ল্যাব');
const SAYS_HOSPITAL_LESS = says('cancer|heart|cardiac|eye|kidney|trauma|institute|foundation|\\bcmh\\b|complex|হাস্পাতাল|কমপ্লেক্স');
const FAIRLY_SURE = 0.6;
/* Not a place to go to when ill, whatever it is called: things that are mended in a "clinic", a page of doctors' lists
   or serial numbers, an office, a road or a crossing named after the hospital that stands there. */
const OVERTURE_NOT = says('\\b(mobile|gadget|computer|laptop|i?phone|android|servicing|software|car|bike|motor|watch|shoe|doll|toy|plant|tree|fish|cattle|poultry)\\b|মোবাইল|কম্পিউটার|গ্যাজেট'
  + '|doctors? ?list|ডাক্তার লিস্ট|ডাক্তারের তালিকা|serial|সিরিয়াল|appointment|helpline|\\bonline\\b|অনলাইন|\\binfo\\b|information|\\boffice\\b|অফিস(?!ি)|visa|tourism|\\b(india|chennai|vellore|bangalore|kolkata|bangkok|singapore)\\b'
  + '|\\bgate\\)?$|\\b(main|hospital|covid|emergency) gate\\b|gate no|গেট|canteen|parking|\\batm\\b|mosque|masjid|মসজিদ|জামে|quarter|staff|equipment|supplier|training|coaching|academy|academic|alumni|student|\\bjobs?\\b|career|campus'
  + '|(মোড়|রোড|গেট|পাড়া|মার্কেট|সড়ক|মাঠ)$| (more|mor|road|rd|gate|para|market|lane|goli|field|math)$'
  + '|\\((block|ward|building|covid|emergency|outdoor|indoor|opd)[^)]*\\)|-er$|বিভাগ(?!ীয়)|ওয়ার্ড|\\b(department|dept|casualty|radiotherapy|ward)\\b' // one part of a hospital
  + '|কোয়াটার|কোয়ার্টার|সামনে|সংলগ্ন|পাশে|বিপরীতে|\\b(opposite|in front of|beside|adjacent|behind)\\b' // what stands beside a hospital
  + '|ব্লাড ব্যা|ব্ল্যাড ব্যা|ambulance|এম্বুলেন্স|অ্যাম্বুলেন্স|এ্যাম্বুলেন্স'
  + '|hamdard|হামদর্দ|home care|হোম কেয়ার|\\bmedical (more|mor|road|rd)\\b'); // a herbal medicine shop, nursing at home, a crossing
/* Overture's shelves that are no place of care for Nearby, wherever in the tree they stand. */
const WRONG_SHELF = new Set(['veterinary_care', 'animal_or_pet_service', 'dental_clinic', 'complementary_and_alternative_medicine', 'physical_medicine_and_rehabilitation', 'pharmacy_and_drug_store',
  'medical_supply_store', 'ambulance_or_ems_service', 'blood_and_plasma_donation_center', 'home_health_care', 'abuse_and_addiction_treatment_center', 'b2b_service']);
/* A place of care is filed under health care; an upazila health complex often under government, a "nursing home"
   (here a small private hospital) under homes for the old, and many under nothing at all. A page filed under
   education is a medical college, and counts when it is named as the hospital. */
const rightShelf = (tree, said) => !tree.some((shelf) => WRONG_SHELF.has(shelf)) && (!tree.length || tree[0] === 'health_care' || tree[0] === 'community_and_government'
  || tree.includes('professional_service') || tree.includes('senior_living_facility') || (tree[0] === 'education' && /hospital|হাসপাতাল|হসপিটাল/i.test(said)));
const PAGE_WORDS = new RegExp('[\\s\\-–|(]*(official( fan)? ?page|\\(official\\)|main building|অফিসিয়াল (পেইজ|পেজ)|অফিশিয়াল (পেইজ|পেজ))\\)?'.normalize('NFC'), 'gi');
const SURE_ENOUGH = 0.3; // places Google Maps shows too are found down to here; below it most are pages nobody keeps
/* A page whose owner named only the town gets the town's point for a pin, and so do all the others: in the middle of
   Dhaka 83 rows stand on one point, among them a hospital in Keraniganj and a clinic whose address is in Barishal.
   Three rows or more on one point (of everything in the file, whatever it is) make it a town's point, or a
   neighbourhood's: it says which district the place is in, and not where it stands. */
const TOWNS_POINT = 3;
if (overtureFile) {
  const taken = new Set();
  const rowsOfOverture = fs.readFileSync(overtureFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const rowsOn = new Map();
  for (const r of rowsOfOverture) { const at = `${r.lat.toFixed(5)},${r.lon.toFixed(5)}`; rowsOn.set(at, (rowsOn.get(at) || 0) + 1); }
  for (const r of rowsOfOverture) {
    // "… Official Page", "… (Official)": what a page calls itself, not what the place is called.
    const { name, name_bn } = namesOf({ name: r.name.normalize('NFC').replace(PAGE_WORDS, ' ') });
    const said = `${name} ${name_bn || ''}`.normalize('NFC');
    const saysLess = !OVERTURE_SAYS.test(said) && OVERTURE_SAYS_LESS.test(said) && r.tree[0] === 'health_care' && r.confidence >= FAIRLY_SURE;
    if (!name || !(OVERTURE_SAYS.test(said) || saysLess)) { left(overtureLeft, 'a name that does not say hospital, clinic, diagnostic centre or the like'); continue; }
    if (![r.name, name, name_bn].filter(Boolean).every(isCarePlace) || isPersonsName(name) || name.length > 90) { left(overtureLeft, 'not a place of care by its name (pharmacy, dental, a doctor\'s own room, one ward…)'); continue; }
    if (OVERTURE_NOT.test(r.name.normalize('NFC')) || !rightShelf(r.tree, said)) { left(overtureLeft, 'something else by its name or by where Overture files it (a repair shop, an office, a road, a vet…)'); continue; }
    if (r.confidence < SURE_ENOUGH) { left(overtureLeft, 'Overture is not sure enough that it exists'); continue; }
    if (!inside(r.lat, r.lon)) { left(overtureLeft, 'outside Bangladesh'); continue; }
    const id = `o${r.id.replace(/-/g, '').slice(0, 12)}`;
    if (taken.has(id)) { left(overtureLeft, 'the same id twice'); continue; }
    taken.add(id);
    // Where the name does not say the kind, Overture's shelf does; "… Health Care" on the hospital shelf is a clinic.
    const shelf = r.tree.includes('diagnostics_imaging_or_lab_service') ? 'diagnostic' : r.tree.includes('hospital') && (!saysLess || SAYS_HOSPITAL_LESS.test(said)) ? 'hospital' : 'clinic';
    const phone = r.phones.map(mobile).find(Boolean) || '';
    fromOverture.push(named({
      id, name, name_bn, lat: Number(r.lat.toFixed(5)), lon: Number(r.lon.toFixed(5)), kind: kindOf(said, shelf), division: -1, district: '', upazila: '', extra: '',
      phone, phoneFrom: phone ? 'overture' : '', shape: false, sure: r.confidence, saidAt: [spaced(r.locality).toLowerCase(), spaced(r.postcode)],
      rough: rowsOn.get(`${r.lat.toFixed(5)},${r.lon.toFixed(5)}`) >= TOWNS_POINT,
    }));
  }
}
/* Overture gives a position and no upazila. The places around it say which one it is: the map's entries, whose upazila
   was worked out from the borders, and the registry's rows, which name theirs. Near a border this can name the
   neighbouring upazila. */
for (const h of fromRegistry) if (!h.rough) whereabouts.add({ lat: h.lat, lon: h.lon, division: h.division, district: h.district, upazila: h.upazila, counts: 1 });
const upazilaAt = (place) => {
  for (const [rings, reachKm, take] of [[1, 4, 9], [3, 15, 5]]) {
    const near = [...whereabouts.near(place, rings)].map((spot) => ({ spot, apart: km(place, spot) })).filter(({ apart }) => apart <= reachKm).sort((a, b) => a.apart - b.apart).slice(0, take);
    if (!near.length) continue;
    const votes = new Map();
    for (const { spot, apart } of near) { const key = `${spot.division}|${spot.district}|${spot.upazila}`; votes.set(key, (votes.get(key) || 0) + spot.counts / (0.2 + apart)); }
    const [division, districtName, upazila] = [...votes].sort((a, b) => b[1] - a[1])[0][0].split('|');
    return { division: Number(division), district: districtName, upazila };
  }
  return null;
};
for (const h of fromOverture) {
  Object.assign(h, upazilaAt(h) || {});
  if (h.rough) h.upazila = ''; // a town's point says which district, and no more
  named(h); // named again: a health complex sounds by its upazila
}
/* A page's pin is sometimes dropped where its owner sat, a district away from the place. Its address gives it away:
   the pins of one town or postcode lie together, and one that lies far from the rest is not where it says it is. */
const saidLies = new Map();
for (const which of [0, 1]) {
  const groups = new Map();
  for (const h of fromOverture) if (h.saidAt[which]) { if (!groups.has(h.saidAt[which])) groups.set(h.saidAt[which], []); groups.get(h.saidAt[which]).push(h); }
  for (const [said, group] of groups) if (group.length >= 5) saidLies.set(`${which}|${said}`, lieOf(group));
}
// A page may have a wrong postcode under the right town ("5700" in Bogura): the pin is only doubted when nothing of
// the address agrees with it.
const farFromItsAddress = (h) => {
  const lies = h.saidAt.map((said, which) => saidLies.get(`${which}|${said}`)).filter(Boolean);
  return lies.length > 0 && lies.every((lie) => km(h, lie) > Math.max(25, 4 * lie.usual));
};
/* "Mymensingh Medical College Hospital" with its pin in Dhaka: a medical college hospital or a district's own hospital
   that is named after one district and stands in another, far from the first, has a pin that was dropped wrongly.
   (An ordinary "Dhaka Clinic" stands in many towns, and stays.) */
const NAMED_AFTER_ITS_DISTRICT = says('medical college|(district|sadar|zill?a|general) hospital|\\d+ ?bed|মেডিকেল কলেজ|জেলা|সদর হাসপাতাল');
const inAnotherDistrict = (h) => {
  const said = `${h.name} ${h.name_bn || ''}`.normalize('NFC');
  if (!NAMED_AFTER_ITS_DISTRICT.test(said)) return false;
  const named = `${h.sound} ${h.sound_bn}`.split(' ').map((word) => districtSounds.get(word)).filter(Boolean);
  return named.length > 0 && named.every((d) => d.name !== h.district && km(h, d.lie) > Math.max(40, 3 * d.lie.usual));
};
const placedOverture = fromOverture.filter((h) => {
  if (h.division < 0) { left(overtureLeft, 'nothing around it says which upazila it is in'); return false; }
  if (farFromItsAddress(h)) { left(overtureLeft, 'a pin far from the other places of its town or postcode'); return false; }
  if (inAnotherDistrict(h)) { left(overtureLeft, 'a hospital named after one district with its pin in another'); return false; }
  return true;
});

/* ---------- 3. one entry for each place ---------- */
// The fullest entry of a place is kept: the map before the registry and the registry before Overture (its name is the
// official one, and its id stays), a hospital before a clinic, a mapped building before a point; of Overture's own,
// the one it is surest of, and one with a name in Latin letters before one in Bangla only (which then gives it its
// Bangla name).
const RANK = { hospital: 5, 'community-clinic': 4, 'health-centre': 4, clinic: 3, diagnostic: 2 };
const VILLAGE = new Set(['community-clinic', 'health-centre']);
const banglaOnly = (h) => /[\u0980-\u09ff]/.test(h.name);
const worth = (h) => (fromOvertureId(h) ? (h.sure || 0) * 0.9 + (banglaOnly(h) ? 0 : 0.05) : fromRegistryId(h) ? 8 : 20) + RANK[h.kind] + (h.shape ? 0.5 : 0) + (h.name_bn ? 0.25 : 0) + (h.extra ? 0.1 : 0);
const all = [...fromMap, ...placedOverture, ...fromRegistry].sort((a, b) => worth(b) - worth(a) || a.id.localeCompare(b.id));
// A name that only one or two facilities in the country have ("Islami Bank Hospital Rajshahi") says which place it is.
// Rows of the registry that were found to be one place on the map count once. One facility is in up to three
// sources, so each source is counted by itself and the largest count stands: a chain has many places in each.
const uses = new Map();
const counted = new Set();
const sourceOf = (h) => (fromRegistryId(h) ? 2 : fromOvertureId(h) ? 1 : 0);
for (const h of [...all, ...adrift]) for (const [kind, word] of [['core', h.core], ['sound', h.sound], ['sound', h.sound_bn]]) {
  const key = `${kind}|${word}`;
  if (!word || counted.has(`${h.id}|${key}`)) continue;
  counted.add(`${h.id}|${key}`);
  if (!uses.has(key)) uses.set(key, [0, 0, 0]);
  uses.get(key)[sourceOf(h)] += 1;
}
const used = (kind, word) => Math.max(...(uses.get(`${kind}|${word}`) || [0]));
const telling = (h) => Boolean(h.core) && used('core', h.core) <= 4 && (h.core.includes(' ') || h.core.length >= 5);
/** The same for a name by its sound: longer, because a sound says less than a spelling. */
const tellingSounds = (h) => [h.sound, h.sound_bn].filter((sound) => sound && (sound.length >= 6 || /^(uhc|dh) ./.test(sound)) && used('sound', sound) <= 4);
/** One of Veda's own Dhaka hospitals: for a registry row its typed-in position may be further off than the map's. */
/* A page may write the name in one word or with an "and": "Greenlife Medical College Hospital", "Bangladesh Medical
   College & Hospital". Further than a kilometre off it is another place: Anwer Khan Modern has a hospital in Mirpur too. */
const squashed = (text) => plainName(text).replace(/\band\b/g, '').replace(/\s+/g, '');
const ownHospital = (h) => savedFor(h) || (!fromMapId(h) && saved.find((s) => km(h, s) < (h.rough ? 15 : 1)
  && s.aka.some((word) => plainName(`${h.name} ${h.name_bn || ''}`).includes(word) || (fromOvertureId(h) && squashed(h.name).includes(squashed(word)))))) || null;

const cells = grid(0.005); // about 500 m
const byName = new Map(); // district + name → kept places, for the same facility entered twice far apart
const byCore = new Map();
const bySound = new Map();
const byNumber = new Map(); // mobile number → kept places
const index = (table, key, place) => { if (!table.has(key)) table.set(key, []); table.get(key).push(place); };
const indexed = (place) => {
  if (place.phone) index(byNumber, place.phone, place);
  index(byName, `${place.district}|${place.plain}`, place);
  if (place.core) index(byCore, `${place.district}|${place.core}`, place);
  for (const sound of [place.sound, place.sound_bn]) if (sound) index(bySound, `${place.district}|${sound}`, place);
};
const keptById = new Map();
const colleges30 = []; // every kept place that is named as a medical college
/* "… (Uttara, Unit- 1)" and "… (Uttara, Unit- 02)" are two houses of one laboratory, 3 km apart. */
const unitOf = (h) => Number((/\b(?:unit|branch)\W{0,3}0?(\d)\b/i.exec(h.name) || [])[1] || 0);
const otherUnit = (a, b) => unitOf(a) > 0 && unitOf(b) > 0 && unitOf(a) !== unitOf(b) && (a.rough || b.rough || km(a, b) > 0.15);
function twinOf(place) {
  if (keptById.has(place.id)) return keptById.get(place.id); // the same map object, from the export and from a search by name
  const registered = fromRegistryId(place);
  // A place known by its area only has no position to compare: only its name can say it is listed already.
  for (const k of place.rough ? [] : cells.near(place, 2)) {
    if (otherUnit(k, place)) continue;
    const [apart, both] = [km(k, place), fromRegistryId(k) && registered];
    // Overture's pin and another's on the same spot: one name, however it is spelt or in whichever script, is one
    // place; so is one telephone number. A very short name must stand on the very same spot.
    if ((fromOvertureId(k) || fromOvertureId(place)) && !k.rough) {
      if (apart <= 0.3 && (sameCore(k, place) || (k.phone && k.phone === place.phone))) return k;
      if (apart <= 0.15 && soundsAlike(k, place)) return k;
      if (apart <= 0.3 && !twoSorts(k, place) && soundsWithin(k, place)) return k;
      if (apart <= 0.04 && soundsAlike(k, place, 2)) return k;
    }
    if (!fromRegistryId(k) && !registered) { if (samePlace(k, place) || (apart <= 0.1 && speltAlike(k, place))) return k; continue; }
    if (apart <= 0.6 && (sameCore(k, place) || (!both && samePlace(k, place)))) return k;
    if (apart <= 0.25 && speltAlike(k, place, apart <= 0.1 && k.core.includes(' ') && place.core.includes(' ') ? 1 : 0)) return k;
  }
  // Further apart, a facility is only taken for another when the name leaves no doubt.
  for (const k of byName.get(`${place.district}|${place.plain}`) || []) {
    if (fromRegistryId(k) && registered && k.upazila === place.upazila && km(k, place) <= 20) return k;
  }
  /** One telling name in one district, up to 20 km apart, is one place: a typed-in position or one of Overture's
      pins is the doubtful one. Two registry rows, or two entries of the map, must also name one upazila. */
  const within = (k, reachKm = 20) => {
    const overtures = fromOvertureId(k) || fromOvertureId(place);
    if ((overtures && twoSorts(k, place)) || otherUnit(k, place)) return false;
    return km(k, place) <= reachKm && (overtures || fromRegistryId(k) !== registered || k.upazila === place.upazila);
  };
  // One of Overture's medical colleges within 30 km of a listed one that is called the same is that college: its
  // hospital, a second page, or a pin dropped a town away.
  if (fromOvertureId(place) && MEDICAL_COLLEGE.test(`${place.name} ${place.name_bn || ''}`.normalize('NFC'))) {
    const one = colleges30.filter((k) => km(k, place) <= 30 && sameCollege(k, place)).sort((a, b) => km(a, place) - km(b, place))[0];
    if (one) return one;
  }
  if (telling(place)) for (const k of byCore.get(`${place.district}|${place.core}`) || []) if (within(k)) return k;
  // The same by sound, where one of the two is Overture's: its names are in either script and spelt any way.
  // A district has one hospital of its own and an upazila one health complex: a pin of that name 40 km off is still it.
  for (const sound of tellingSounds(place)) {
    for (const k of bySound.get(`${place.district}|${sound}`) || []) if ((fromOvertureId(k) || fromOvertureId(place)) && within(k, /^(uhc|dh) /.test(sound) ? 40 : 20)) return k;
  }
  // One mobile number and one name in one district is one place listed twice: a hospital's second page, or the
  // registry's row for a place whose page has its pin somewhere else. With the number the same, the name may be
  // short ("Raisa"), in the other script, or have a word or two more ("… Hospital Sylhet"). A hospital and its
  // laboratory share a number too, and stay two; so do two rows of the registry that name two upazilas, which are
  // two branches. Village clinics are left alone: two of one union often give one number, and are two clinics.
  if (place.phone && !VILLAGE.has(place.kind)) {
    for (const k of byNumber.get(place.phone) || []) {
      if (k === place || VILLAGE.has(k.kind) || k.district !== place.district || twoSorts(k, place) || otherUnit(k, place)) continue;
      if (fromRegistryId(k) && registered && k.upazila !== place.upazila) continue;
      if (sameCore(k, place) || speltAlike(k, place, 2) || soundsAlike(k, place, 2) || soundsWithin(k, place)) return k;
    }
  }
  return null;
}

const kept = [];
const twins = [];
const merged = { 'one of Veda\'s own Dhaka hospitals': 0, 'on the map twice': 0, 'in the registry twice': 0, 'on the map and in the registry': 0,
  'on the map and in Overture': 0, 'in Overture twice': 0, 'in Overture and in the registry': 0 };
const AGREES_KM = 0.35; // the registry's typed-in position this close to Overture's pin: two sources say where it is
/**
 * Overture's pin for a facility of the registry. Where the registry's own position is that close, the position is
 * confirmed and stays. Otherwise the entry moves to the pin, which is right more often than a typed-in position,
 * but only when the pin lies where the rest of the facility's upazila does: a pin outside it was dropped on another town.
 */
function pinTo(row, pin) {
  if (row.agreed || row.pinned || pin.rough) return; // a town's point confirms nothing and places nothing
  if (!row.rough && km(row, pin) <= AGREES_KM) { row.agreed = true; return; }
  const lie = upazilaLies.get(upazilaOf(row));
  if (lie ? km(pin, lie) > Math.max(8, 2.5 * lie.usual) : pin.upazila !== row.upazila) { left(overtureLeft, 'a pin outside the upazila the registry names for that facility'); return; }
  Object.assign(row, { lat: pin.lat, lon: pin.lon, pinned: true, rough: false });
  cells.add(row);
}
/** What a kept place takes from another entry of the same place. */
function takeFrom(twin, place) {
  const hadBangla = Boolean(twin.name_bn);
  twin.name_bn ||= place.name_bn || (banglaOnly(place) && !banglaOnly(twin) ? place.name : null);
  if (!twin.phone && place.phone) { Object.assign(twin, { phone: place.phone, phoneFrom: place.phoneFrom || '' }); index(byNumber, twin.phone, twin); }
  if (RANK[place.kind] > RANK[twin.kind] && !(fromOvertureId(place) && fromMapId(twin))) {
    // One facility in the registry twice, as the hospital and again for its laboratory or its clinic ("Holy Health
    // Diagnostic Center" and "Holy Health Hospital and Diagnostic Center"): the row that says it is the hospital has
    // the name to show. It is put in when the files are written, so that nothing is matched by another name meanwhile.
    const both = (h) => `${h.name} ${h.name_bn || ''}`;
    if (fromRegistryId(twin) && fromRegistryId(place) && statedKind(both(twin)) && statedKind(both(place)) === place.kind) twin.shown = { name: place.name, name_bn: place.name_bn || null };
    twin.kind = place.kind;
  }
  if (fromOvertureId(twin) && fromRegistryId(place)) {
    // A row that was left out for its position names one of Overture's places. The registry names the facility's
    // upazila itself, which is surer than what stands around the pin; and where the page has a Bangla name only, or
    // the row is a large hospital's, the registry's name is the one to show.
    Object.assign(twin, { division: place.division, district: place.district, upazila: place.upazila || twin.upazila, registered: true });
    if ((place.large && !twin.large) || (banglaOnly(twin) && !banglaOnly(place))) {
      Object.assign(twin, { name_bn: place.name_bn || twin.name_bn || (banglaOnly(twin) ? twin.name : null), name: place.name, plain: place.plain, core: place.core, core1: place.core1, large: twin.large || place.large });
      if (place.large) twin.kind = place.kind;
    }
    Object.assign(twin, { sound: soundIn(twin, twin.name), sound_bn: twin.name_bn ? soundIn(twin, twin.name_bn) : '' });
    indexed(twin);
  } else {
    twin.upazila ||= place.upazila;
    if (!hadBangla && twin.name_bn) { twin.sound_bn = soundIn(twin, twin.name_bn); indexed(twin); }
  }
}

const savedTwins = new Map(saved.map((h) => [h.id, []]));
for (const place of all) {
  const own = ownHospital(place);
  if (own) { merged['one of Veda\'s own Dhaka hospitals'] += 1; savedTwins.get(own.id).push(place); continue; }
  const twin = twinOf(place);
  if (twin) {
    const [first, second] = [fromRegistryId(twin), fromRegistryId(place)];
    const sources = [twin, place].map(sourceOf).sort().join('');
    merged[{ '00': 'on the map twice', '01': 'on the map and in Overture', '02': 'on the map and in the registry', 11: 'in Overture twice', 12: 'in Overture and in the registry', 22: 'in the registry twice' }[sources]] += 1;
    // What the kept entry lacks, the other one may give: a Bangla name, a phone number, a name that says which place it
    // is; and a registry entry may be given Overture's pin.
    if (first && fromOvertureId(place)) pinTo(twin, place);
    // A page that was kept on its town's point takes the pin of the place's other page.
    if (fromOvertureId(twin) && twin.rough && fromOvertureId(place) && !place.rough) {
      Object.assign(twin, { lat: place.lat, lon: place.lon, upazila: place.upazila, rough: false });
      cells.add(twin);
    }
    takeFrom(twin, place);
    if (first === second && sourceOf(twin) === sourceOf(place)) twin.extra ||= place.extra;
    // The registry's official name is shown where the map has none that tells, and for a large hospital found by name.
    if ((!twin.core && place.core) || (place.large && twin.id === place.id && !twin.large)) {
      Object.assign(twin, { name: place.name, plain: place.plain, core: place.core, core1: place.core1, sound: place.sound, large: place.large });
      indexed(twin); // its other rows in the registry ask for it by this name
    }
    twins.push(`${String(Math.round(km(twin, place) * 1000)).padStart(6)} m  ${place.id.padEnd(13)} ${place.name.slice(0, 48).padEnd(48)} ≈ ${twin.id.padEnd(13)} ${twin.name.slice(0, 48)}`);
    continue;
  }
  // Every upazila health complex is in the registry. One of Overture's that is none of them has its pin in the wrong
  // upazila, or a name that says nothing.
  if (fromOvertureId(place) && HEALTH_COMPLEX.test(`${place.name} ${place.name_bn || ''}`.normalize('NFC'))) { left(overtureLeft, 'a health complex that is none of the registry\'s where its pin stands'); continue; }
  kept.push(place);
  keptById.set(place.id, place);
  if (!place.rough) cells.add(place);
  if (MEDICAL_COLLEGE.test(`${place.name} ${place.name_bn || ''}`.normalize('NFC'))) colleges30.push(place);
  indexed(place);
}

/* Rows of the registry that were left out for their position, and large hospitals that nothing could place: where
   the map or Overture has one place of that name in the row's district, within reach of its upazila, the row is
   that facility. The place takes the row's Bangla name, number and upazila; a row that finds no such place stays
   out, as before. */
let adopted = 0;
const adoptedLarge = new Set();
for (const row of [...adrift, ...nowhere]) {
  const lie = upazilaLies.get(upazilaOf(row)) || districtLies.get(row.district);
  if (!lie || !row.core) continue;
  const reach = upazilaLies.has(upazilaOf(row)) ? Math.max(12, 3 * lie.usual) : 45;
  const pins = new Set();
  if (telling(row)) for (const k of byCore.get(`${row.district}|${row.core}`) || []) pins.add(k);
  for (const sound of tellingSounds(row)) for (const k of bySound.get(`${row.district}|${sound}`) || []) if (fromOvertureId(k)) pins.add(k);
  const there = [...pins].filter((k) => !fromRegistryId(k) && km(k, lie) <= reach && !twoSorts(k, row) && !otherUnit(k, row));
  if (there.length !== 1) continue;
  takeFrom(there[0], row);
  // A page on its town's point now has the row's upazila, and is listed in the middle of that.
  if (there[0].rough && upazilaLies.has(upazilaOf(row))) Object.assign(there[0], { lat: Number(lie.lat.toFixed(3)), lon: Number(lie.lon.toFixed(3)) });
  adopted += 1;
  row.adopted = true;
  if (row.large) adoptedLarge.add(row);
  twins.push(`${'—'.padStart(6)}    ${row.id.padEnd(13)} ${row.name.slice(0, 48).padEnd(48)} ≈ ${there[0].id.padEnd(13)} ${there[0].name.slice(0, 48)}`);
}

/* What is left of those rows: a hospital, a clinic or a diagnostic centre that the registry has, and so is there, but
   that nobody can place. Leaving it out made Nearby miss places people know (around six towns, 14 of the 201 places
   Google Maps shows were such rows). It is listed like a large hospital without a position: by its upazila only,
   without a pin, and searched for by name. Where its typed-in position was only rounded, or was the town's centre
   typed in for everyone, that point still says roughly where in the upazila it is, and decides whether it is within
   reach of the person; otherwise the middle of the upazila does. */
const ROUGHLY_THERE = new Set(['a position rounded to a kilometre or more', 'a position shared by three or more different facilities']);
/* A village clinic or a union's health centre without a usable position (a third of the union centres and a tenth of
   the community clinics have none at all in the registry) is listed by its union: a union is a few kilometres
   across, and where it lies is known from its other facilities. Nobody finds such a clinic on a map by its name,
   but its row says that it is there, in which union, and often gives a number to call. */
const unionOf = (h) => (h.extra ? `${h.district}/${h.upazila}/${h.extra}` : null);
const unionLies = new Map([...groupsBy((h) => (h.rough ? null : unionOf(h)))].filter(([, group]) => group.length >= 2).map(([key, group]) => [key, lieOf(group)]));
const byAreaOnly = { 'a hospital, clinic or diagnostic centre listed by its upazila': 0, 'a village clinic or union centre listed by its union': 0, 'a village clinic or union centre listed by its upazila (no union named)': 0,
  'the same facility as one that is listed': 0, 'not listed: its name does not say what it is (an organisation\'s programme in that upazila)': 0, 'not listed: nothing says where its upazila lies': 0 };
for (const row of adrift.filter((r) => !r.adopted).sort((x, y) => worth(y) - worth(x) || x.id.localeCompare(y.id))) {
  const village = VILLAGE.has(row.kind);
  // "Swanirvar Bangladesh-Bhairab" is an organisation's work in an upazila, not a door to knock on: without a place
  // on the map, a row of the types that hold such work has to say by its name that it is a hospital or a clinic.
  if (row.programme && !row.large && !OVERTURE_SAYS.test(`${row.name} ${row.name_bn || ''}`.normalize('NFC'))) { byAreaOnly['not listed: its name does not say what it is (an organisation\'s programme in that upazila)'] += 1; continue; }
  // A large upazila's middle says little, but the list is cut to a few kilometres round the person anyway, and the
  // row says which upazila it is.
  const lie = upazilaLies.get(upazilaOf(row));
  if (!lie || !row.upazila) { byAreaOnly['not listed: nothing says where its upazila lies'] += 1; continue; }
  const itsUnion = village ? unionLies.get(unionOf(row)) : null;
  const near = itsUnion || (ROUGHLY_THERE.has(row.lost) && km(row, lie) <= Math.max(8, 2.5 * lie.usual) ? row : lie);
  Object.assign(row, { id: `a${row.id.slice(1)}`, lat: Number(near.lat.toFixed(3)), lon: Number(near.lon.toFixed(3)), rough: true, lost: '' });
  const own = ownHospital(row);
  if (own) { merged['one of Veda\'s own Dhaka hospitals'] += 1; savedTwins.get(own.id).push(row); continue; }
  // Two village clinics of one name stand in two unions of one upazila ("Uttar Para Community Clinic"): only the
  // same name in the same union is the same clinic. The map names no union, so there the upazila has to do.
  const twin = village
    ? (byName.get(`${row.district}|${row.plain}`) || []).find((k) => k.upazila === row.upazila && (!fromRegistryId(k) || (k.extra || '') === (row.extra || '')))
    : twinOf(row);
  if (twin) {
    takeFrom(twin, row);
    if (twin.rough && fromOvertureId(twin)) Object.assign(twin, { lat: row.lat, lon: row.lon }); // a page on its town's point: now in the row's union or upazila
    byAreaOnly['the same facility as one that is listed'] += 1;
    continue;
  }
  kept.push(row);
  keptById.set(row.id, row);
  indexed(row);
  byAreaOnly[!village ? 'a hospital, clinic or diagnostic centre listed by its upazila' : row.extra ? 'a village clinic or union centre listed by its union' : 'a village clinic or union centre listed by its upazila (no union named)'] += 1;
}

/* ---------- whose number it is ---------- */
/* One mobile number at different places in more than one upazila cannot be the number of each: it is an agent's or
   a slip of the typist, and nobody can say which place it reaches. It is shown at none of them. It stays within
   one upazila, where a hospital and its laboratory share a desk and the upazila's health office answers for its
   clinics, and for places of one name wherever they stand: the branches of one organisation. */
const callsTo = new Map();
for (const h of kept) if (h.phone) index(callsTo, h.phone, h);
let numbersTaken = 0;
for (const group of callsTo.values()) {
  if (group.length < 2) continue;
  const [first] = group;
  const upazilas = new Set(group.filter((h) => h.upazila).map((h) => `${h.district}/${upazilaNow(h.upazila)}`));
  if (new Set(group.map((h) => h.district)).size === 1 && upazilas.size <= 1) continue;
  if (group.every((h) => h === first || sameCore(h, first) || speltAlike(h, first, 2) || soundsAlike(h, first, 3) || soundsWithin(h, first))) continue;
  for (const h of group) { Object.assign(h, { phone: '', phoneFrom: '' }); numbersTaken += 1; }
}

/* ---------- what a place is shown as ---------- */
/* A hospital, a clinic or a diagnostic centre is what its name says: one entry may have taken a higher kind from
   another entry of the same place ("Diba Nishi Diagnostic Centre" from a page called "Diba Nishi Clinic"), and then
   stood in the list with one kind's name and another kind's mark. Where the name says nothing, the kind it was given
   stays. A village clinic or a union's centre is what the registry's type says, whatever its typist made of the name. */
const BY_ITS_NAME = new Set(['hospital', 'clinic', 'diagnostic']);
let renamed = 0;
let rekinded = 0;
for (const h of kept) {
  if (h.shown && h.shown.name !== h.name) { Object.assign(h, h.shown); renamed += 1; }
  const said = BY_ITS_NAME.has(h.kind) ? statedKind(`${h.name} ${h.name_bn || ''}`) : null;
  if (BY_ITS_NAME.has(said) && said !== h.kind) { h.kind = said; rekinded += 1; }
}

/* The Bangla names of the areas, read off the registry's own Bangla names (scripts/area-names.mjs). */
const areasBn = areaNames(registry.map((r) => ({ district: district(spaced(r.District)), upazila: upazilaNow(spaced(r.Upazila)), union: spaced(r.Union), bangla: r.Namebn })));
const inBangla = { upazilas: [0, 0], unions: [0, 0] };

/* ---------- 4. one file for each division ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const quoted = (json) => `'${json.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const areas = {};
let bytes = 0;
DIVISIONS.forEach((d, at) => {
  const places = kept.filter((h) => h.division === at).sort((a, b) => a.id.localeCompare(b.id));
  const districts = [...new Set(places.map((h) => h.district))].sort();
  const upazilas = [...new Set(places.map((h) => upazilaNow(h.upazila)))].sort();
  // Each upazila's district, to ask for its Bangla name: two upazilas of one name in two districts may be written differently.
  const districtOf = new Map(places.map((h) => [upazilaNow(h.upazila), h.district]));
  const upazilasBn = upazilas.map((name) => (name && areasBn.upazila(districtOf.get(name), name)) || 0);
  upazilas.forEach((name, i) => { if (name) { inBangla.upazilas[1] += 1; if (upazilasBn[i]) inBangla.upazilas[0] += 1; } });
  const unionsBn = {};
  for (const h of places) {
    if (!fromRegistryId(h) || !h.extra) continue;
    const key = `${upazilas.indexOf(upazilaNow(h.upazila))}|${h.extra}`;
    if (key in unionsBn) continue;
    unionsBn[key] = areasBn.union(h.district, upazilaNow(h.upazila), h.extra) || 0;
    inBangla.unions[1] += 1;
    if (unionsBn[key]) inBangla.unions[0] += 1;
  }
  for (const key of Object.keys(unionsBn)) if (!unionsBn[key]) delete unionsBn[key];
  const rows = places.map((h) => {
    // A registry entry whose position Overture's pin confirms ("c"), or that was moved to the pin ("q"); Overture's number is marked.
    // One of Overture's alone whose pin is its town's point ("p"): listed by its area, at a point that says no more than that.
    const townsPoint = fromOvertureId(h) && h.rough;
    const id = fromRegistryId(h) && (h.agreed || h.pinned) ? `${h.agreed ? 'c' : 'q'}${h.id.slice(1)}` : townsPoint ? `p${h.id.slice(1)}` : h.id;
    const row = [id, h.name, h.name_bn || 0, townsPoint ? Number(h.lat.toFixed(3)) : h.lat, townsPoint ? Number(h.lon.toFixed(3)) : h.lon, KINDS.indexOf(h.kind), districts.indexOf(h.district), upazilas.indexOf(upazilaNow(h.upazila)), h.phone ? `${h.phoneFrom === 'overture' ? '~' : ''}${h.phone}` : 0, h.extra || 0];
    while (row.length > 8 && row.at(-1) === 0) row.pop(); // only the mobile number and the address or union may be left off
    return JSON.stringify(row);
  });
  const file = path.join(OUT, `${d.id}.js`);
  fs.writeFileSync(file, `/* Places of care in ${d.en} division. Written by scripts/build-hospitals.mjs: do not edit by hand, run the script again.
   From OpenStreetMap (© OpenStreetMap contributors, Open Database License), the DGHS Facility Registry and
   Overture Maps Foundation's places (overturemaps.org; from Meta and Microsoft under CDLA Permissive 2.0,
   https://cdla.dev/permissive-2-0/ , and from Foursquare, © 2024 Foursquare Labs, Inc., under Apache 2.0). */
export const DISTRICTS = ${JSON.stringify(districts)};
export const UPAZILAS = ${JSON.stringify(upazilas)};
/** The same in Bangla, name for name; 0 where no Bangla name is known. The upazilas' names are read off the registry's
    own Bangla names (scripts/area-names.mjs), as are the unions' below. */
export const DISTRICTS_BN = ${JSON.stringify(districts.map((name) => DISTRICTS_BN[name] || 0))};
export const UPAZILAS_BN = ${JSON.stringify(upazilasBn)};
/** A union's Bangla name, by "its upazila's place in UPAZILAS|its name as the rows write it". A union that is not here has none. */
export const UNIONS_BN = JSON.parse(${quoted(JSON.stringify(unionsBn))});
/** [id, name, Bangla name or 0, lat, lon, kind (its place in KINDS), district, upazila, mobile number or 0,
     for a map entry ("n…", "w…", "r…") its address, for a registry entry ("g…", or "a…" when only its upazila is known) its union].
     A registry entry whose own position Overture's pin confirms starts with "c" instead of "g"; one that was moved
     to Overture's pin with "q". An entry that only Overture has starts with "o": its place is the pin, and nothing follows it.
     With "p" its pin is the point of a whole town, so only its district is known (its upazila too, where a registry row names it).
     A mobile number that starts with "~" is Overture's; any other is the registry's.
     A zero for the last one, or for the last two, is left off. */
export const PLACES = JSON.parse(${quoted(`[${rows.join(',')}]`)});
`);
  bytes += fs.statSync(file).size;
  // Every square a place of this division is in or within reach of, so the app knows which files a point needs.
  const squares = new Set();
  for (const h of places) for (const lat of [h.lat - MARGIN, h.lat + MARGIN]) for (const lon of [h.lon - MARGIN, h.lon + MARGIN]) squares.add(cellOf(lat, lon));
  areas[d.id] = { count: places.length, cells: [...squares].sort((a, b) => a - b) };
});
/* Veda's own Dhaka hospitals (src/data/bangladeshHospitals.js) carry no address. Their district is plain. Their
   upazila (in the city, the thana) is another matter: the map's export reads it off borders that are coarse in the
   city, a registry row gives the one the facility typed in, and for these hospitals the two differ as often as
   not (Evercare is "Badda" on the map and "Bhatara" in the registry). So the upazila is given only where the map's
   entry and a registry row for the hospital name the same one; otherwise the district stands alone. */
const ownAreas = {};
for (const h of saved) {
  const entries = savedTwins.get(h.id);
  const named = (from) => new Set(entries.filter(from).map((e) => upazilaNow(e.upazila)).filter(Boolean));
  const [onMap, inRegistry] = [named(fromMapId), named(fromRegistryId)];
  const agreed = [...onMap].filter((name) => inRegistry.has(name));
  const districtName = upazilaAt(h)?.district || entries.find((e) => e.district)?.district;
  if (!districtName) continue;
  const upazila = agreed.length === 1 ? agreed[0] : '';
  ownAreas[h.id] = [upazila || 0, districtName, (upazila && areasBn.upazila(districtName, upazila)) || 0, DISTRICTS_BN[districtName] || 0];
}
fs.writeFileSync(path.join(OUT, 'index.js'), `/* What src/data/hospitals/ holds. Written by scripts/build-hospitals.mjs: do not edit by hand, run the script again. */
/** The day each source was taken. */
export const SNAPSHOT = ${JSON.stringify({ map: mapDay, registry: registryDay, overture: overtureDay })};
/** For each division: how many places its file has, and the squares of the map (src/features/nearby/cells.js, ${CELL}° wide)
    from which one of them can be within reach. */
export const AREAS = ${JSON.stringify(areas)};
/** Where each of Veda's own Dhaka hospitals stands (src/data/bangladeshHospitals.js, by its id there):
    [upazila, or 0 where the map and the registry do not name the same one, district, and the two in Bangla or 0]. */
export const OWN_AREAS = ${JSON.stringify(ownAreas)};
/** Each division's file is fetched only when someone needs that division. */
export const LOADERS = {
${DIVISIONS.map((d) => `  ${JSON.stringify(d.id)}: () => import('./${d.id}.js'),`).join('\n')}
};
`);

/* ---------- 5. what was done ---------- */
const table = (title, rows) => { console.log(`\n${title}`); for (const [why, n] of Object.entries(rows)) console.log(`  ${String(n).padStart(6)}  ${why}`); };
const count = (test) => kept.filter(test).length;
const atRegistry = (h) => fromRegistryId(h) && !h.pinned && !h.rough;
console.log(`${kept.length} places written to src/data/hospitals/ (${Math.round(bytes / 1024)} KB in ${DIVISIONS.length} files): ${count(fromMapId)} at the map's position${mapDay ? ` (map of ${mapDay})` : ''}, ${count(atRegistry)} at the registry's (registry of ${registryDay}), ${count((h) => h.pinned || (fromOvertureId(h) && !h.rough))} at Overture's pin${overtureDay ? ` (release of ${overtureDay})` : ''}, ${count((h) => h.rough)} known by their area only (${count((h) => h.rough && fromOvertureId(h))} of them Overture's, whose pin is a town's point)`);
if (overtureFile) console.log(`Overture: ${count((h) => h.agreed)} registry entries stand where Overture's pin confirms them, ${count((h) => h.pinned)} were moved to its pin, and ${count(fromOvertureId)} places are Overture's alone (${count((h) => fromOvertureId(h) && h.registered)} of them named by a registry row that had been left out for its position: ${adopted} such rows in all).`);
console.log(`Names: ${completed} village clinics whose row does not say "community clinic" have it added. Numbers: ${numbersTaken} places lost a mobile number that stands at differently named places in more than one upazila.`);
console.log(`Shown: ${renamed} places under the name of the row that says they are a hospital or clinic, ${rekinded} as the kind their name says. Bangla names for ${inBangla.upazilas[0]} of ${inBangla.upazilas[1]} upazilas and ${inBangla.unions[0]} of ${inBangla.unions[1]} unions.`);
table(`The map: ${features.length} entries, ${fromMap.length} taken. Left out:`, mapLeft);
table(`The registry: ${registry.length} rows, ${fromRegistry.length} taken. Left out:`, registryLeft);
table(`Registry rows left out for their position that no pin could be found for (${Object.values(byAreaOnly).reduce((sum, n) => sum + n, 0)}):`, byAreaOnly);
if (overtureFile) table(`Overture: ${fromOverture.length + Object.values(overtureLeft).reduce((sum, n) => sum + n, 0) - (overtureLeft['nothing around it says which upazila it is in'] || 0)} rows, ${placedOverture.length} taken. Left out:`, overtureLeft);
table(`The registry's large hospitals (${Object.values(onMapByName).reduce((a, b) => a + b, 0)} rows):`, onMapByName);
const stillNowhere = nowhere.filter((h) => !adoptedLarge.has(h));
if (nowhere.length) console.log(`  Of the last, ${adoptedLarge.size} are a place the map or Overture has. Not listed, for want of any position: ${stillNowhere.slice(0, 40).map((h) => `${h.name} (${h.district})`).join(' | ')}${stillNowhere.length > 40 ? ' …' : ''}`);
table('Listed once although found more than once:', merged);
table('By kind (the map\'s + the registry\'s + Overture\'s alone):', Object.fromEntries(KINDS.map((k) => [`${k}: ${count((h) => h.kind === k && fromMapId(h))} + ${count((h) => h.kind === k && fromRegistryId(h))} + ${count((h) => h.kind === k && fromOvertureId(h))}`, count((h) => h.kind === k)])));
const shared = new Map();
for (const { cells: list } of Object.values(areas)) for (const c of list) shared.set(c, (shared.get(c) || 0) + 1);
console.log(`\nSquares of the map: ${shared.size}, of which ${[...shared.values()].filter((n) => n === 2).length} need two divisions' files and ${[...shared.values()].filter((n) => n > 2).length} need three or more`);
const crowded = new Map();
for (const h of kept) { const c = `${(Math.floor(h.lat / 0.005) * 0.005).toFixed(3)},${(Math.floor(h.lon / 0.005) * 0.005).toFixed(3)}`; crowded.set(c, [...(crowded.get(c) || []), h]); }
console.log('The fullest half-kilometre squares:'); [...crowded].sort((a, b) => b[1].length - a[1].length).slice(0, 4).forEach(([c, list]) => console.log(`  ${c}: ${list.length} places (${list.filter(fromRegistryId).length} from the registry, on ${new Set(list.map(point)).size} different points), such as ${list.slice(0, 3).map((h) => h.name).join(' | ')}`));
table('By division:', Object.fromEntries(DIVISIONS.map((d, i) => [`${d.en} (${Math.round(fs.statSync(path.join(OUT, `${d.id}.js`)).size / 1024)} KB, ${areas[d.id].cells.length} squares)`, count((h) => h.division === i)])));
console.log(`\n${new Set(kept.map((h) => h.district)).size} districts, ${count((h) => h.name_bn)} with a Bangla name, ${count((h) => h.phone)} with a mobile number (${count((h) => h.phone && h.phoneFrom === 'overture')} of them Overture's, the others the registry's)`);
console.log('\nVeda\'s own Dhaka hospitals and the entries that are them:');
for (const h of saved) console.log(`  ${h.id.padEnd(16)} ${savedTwins.get(h.id).map((t) => `${t.name} (${fromRegistryId(t) ? 'registry' : 'map'}, ${Math.round(km(h, t) * 1000)} m)`).join(' | ') || '— none'}`);
const far = twins.filter((t) => Number(t.slice(0, 6)) > 600);
console.log(`\nEntries folded into another: ${twins.length}, ${far.length} of them more than 600 m apart. Some of each:`);
twins.filter((_, i) => i % Math.ceil(twins.length / 14) === 3).forEach((t) => console.log(`  ${t}`));
far.filter((_, i) => i % Math.ceil(far.length / 22) === 1).forEach((t) => console.log(`  ${t}`));
if (arg('--list')) fs.writeFileSync(arg('--list'), twins.join('\n'));
// What scripts/find-on-map.mjs should look for: each large hospital the map has not placed yet, with where it should lie.
if (arg('--wanted')) {
  const confirmed = new Set(kept.filter((h) => !fromRegistryId(h)).map((h) => h.id));
  const wanted = new Map();
  for (const h of [...fromRegistry.filter((c) => c.large), ...nowhere, ...collegeHospitals]) {
    if (wanted.has(lookupKey(h))) continue;
    if (!fromRegistryId(h) && confirmed.has(h.id)) continue;
    // Listed under the same name at the map's position already (folded into it, or the map has it and the registry row had no position).
    if (keptById.get(h.id) !== h && kept.some((k) => !fromRegistryId(k) && k.district === h.district && (h.ofCollege ? collegeOf(k) === collegeOf(h) : k.core === h.core || k.plain === h.plain))) continue;
    wanted.set(lookupKey(h), asWanted(h));
  }
  fs.writeFileSync(arg('--wanted'), JSON.stringify([...wanted.values()], null, 1));
  console.log(`\n${wanted.size} large hospitals are not on the map by name (${[...wanted.keys()].filter((key) => found[key] === undefined).length} of them not looked for yet) → ${arg('--wanted')}`);
}
