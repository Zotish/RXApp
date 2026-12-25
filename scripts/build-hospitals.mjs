/* Builds src/data/hospitals/: the hospitals, clinics, health centres, community clinics and diagnostic centres Nearby
   shows all over Bangladesh, also offline. One file for each division, so a phone only loads the part it is in.

   Two sources are put together:
   1. The map. "Bangladesh Health Facilities (OpenStreetMap Export)" by the Humanitarian OpenStreetMap Team,
      https://data.humdata.org/dataset/hotosm_bgd_health_facilities  (© OpenStreetMap contributors, ODbL).
      Download its GeoJSON zip and unpack it.
   2. The government's list. The DGHS Facility Registry, https://hrm.dghs.gov.bd/public/facility-registry , exported to
      Excel and turned into rows by scripts/read-registry.py (that file says which columns to export).

     node scripts/build-hospitals.mjs --map path/to/health_facilities.geojson --registry path/to/rows.jsonl

   The map's positions were drawn by people looking at the place. The registry's were typed in by each facility, and
   measured against the map about a third of them are a kilometre or more off. So:
   - a registry row is left out when its position is rough, is shared by three or more different facilities (a town's
     centre typed in for everyone), lies where the map knows another district, or lies far from the rest of its own
     upazila or union;
   - a facility both sources have is listed once, at the map's position;
   - what is left of the registry is listed with its id starting "g", and the app shows it as a place whose position
     is not confirmed (src/features/nearby/country.js).
   What counts as a place of care, its kind and how its name is written is decided by src/features/nearby/placeRules.js.
   The script prints what it did, so a new export can be checked. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import saved from '../src/data/bangladeshHospitals.js';
import { DIVISIONS } from '../src/data/divisions.js';
import { distanceKm, namesOf, samePlace, savedFor } from '../src/features/nearby/hospitals.js';
import { KINDS, isCarePlace, kindOf, plainName, properName, tidyName } from '../src/features/nearby/placeRules.js';
import { CELL, MARGIN, cellOf } from '../src/features/nearby/cells.js';

const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const [mapFile, registryFile] = [arg('--map'), arg('--registry')];
if (!mapFile || !registryFile) { console.error('usage: node scripts/build-hospitals.mjs --map health_facilities.geojson --registry rows.jsonl'); process.exit(1); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/data/hospitals');
const readme = path.join(path.dirname(mapFile), 'README.txt');
const mapDay = (fs.existsSync(readme) && /Snapshot:\s*(\d{4}-\d{2}-\d{2})/.exec(fs.readFileSync(readme, 'utf8'))?.[1]) || '';
const registryDay = arg('--registry-day') || fs.statSync(registryFile).mtime.toISOString().slice(0, 10);

const INSIDE = { lat: [20.5, 26.7], lon: [87.9, 92.8] }; // Bangladesh, generously
const inside = (lat, lon) => lat >= INSIDE.lat[0] && lat <= INSIDE.lat[1] && lon >= INSIDE.lon[0] && lon <= INSIDE.lon[1];
const divisionOf = (name) => DIVISIONS.findIndex((d) => d.names.some((n) => n.toLowerCase() === String(name || '').toLowerCase()));
/* Districts are written the way the government writes them now; the map's export still has some older spellings. */
const DISTRICT_NOW = { Barisal: 'Barishal', Bogra: 'Bogura', Brahamanbaria: 'Brahmanbaria', Nawabganj: 'Chapainawabganj', Chittagong: 'Chattogram', Comilla: 'Cumilla', Jessore: 'Jashore', Jhalokati: 'Jhalokathi', Maulvibazar: 'Moulvibazar', Netrakona: 'Netrokona', Khagrachari: 'Khagrachhari' };
const district = (name) => DISTRICT_NOW[name] || name || '';
const spaced = (text) => String(text || '').replace(/\s+/g, ' ').trim();
const left = (table, why) => { table[why] = (table[why] || 0) + 1; };
const fromRegistryId = (h) => h.id.startsWith('g');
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
  'centre', 'complex', 'consultation', 'consultancy', 'lab', 'laboratory', 'pathology', 'services', 'service', 'nursing', 'home', 'general', 'specialized', 'specialised', 'community']);
/* The same words as the registry's typists spell them: "Diagonistic", "Dignostic", "Hspital", "Hosptal". */
const MISSPELT = /^(d[ai]{1,2}g[a-z]*st[a-z]*cs?|h[ao]?sp[a-z]*t[a-z]*ls?|cl[ie]n[ie][ck]s?|cent[aeiou]?rs?)$/;
const coreOf = (name) => [...new Set(plainName(String(name).replace(/[’']s\b/gi, 's')).split(' ').filter((w) => w && !EVERY_PLACE_HAS.has(w) && !MISSPELT.test(w)))].sort().join(' ');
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
const named = (place) => Object.assign(place, {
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
const fromMap = [];
for (const { properties: p, geometry } of features) {
  const [lat, lon] = geometry ? centre(geometry) : [];
  if (inside(lat, lon) && p.adm2_name) everyDistrict.add({ lat, lon, district: district(p.adm2_name), division: divisionOf(p.adm1_name) });
  const tag = tagged(p);
  if (!tag) { left(mapLeft, 'another kind of place (pharmacy, dentist, single doctor…)'); continue; }
  const { name, name_bn, rest } = namesOf({ name: p.name, en: p.name_en, bn: p.name_bn });
  if (!name) { left(mapLeft, 'no name'); continue; }
  if (![p.name, p.name_en, p.name_bn, name, name_bn].filter(Boolean).every(isCarePlace) || (tag === 'named' && !SAYS_CARE.test(`${name} ${name_bn || ''}`))) { left(mapLeft, 'not a place of care, or one room of a hospital'); continue; }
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
/** The registry's own kind of facility → Nearby's kind; null for what Nearby does not list. */
const registryKind = (type, name) => {
  if (/alternative|dental|jail|blood bank|office|zone|warehouse/i.test(type)) return null;
  if (type === 'Community Clinic') return 'community-clinic';
  if (/^(Union Health|Maternal & Child|Urban Dispensary|Specialized Health Center)/.test(type)) return 'health-centre';
  if (/^(Chest Disease|School Health|Family Planning|Leprosy) Clinic/.test(type)) return 'clinic';
  if (type === 'Consultancy & Diagnostic Center') return kindOf(name, 'diagnostic');
  if (/^(Private|NGO) Hospital/.test(type)) return kindOf(name, 'clinic');
  return /hospital|health complex|trauma/i.test(type) ? 'hospital' : null;
};
const decimals = (text) => (String(text).split('.')[1] || '').length;
const mobile = (text) => { const digits = String(text || '').replace(/\D/g, '').replace(/^88/, ''); return /^01[3-9]\d{8}$/.test(digits) ? digits : ''; };
const banglaName = (text) => {
  const { name } = tidyName(properName(text));
  return /[\u0980-\u09ff]/.test(name) && !/[A-Za-z]{3}/.test(name) && name.length <= 80 && isCarePlace(name) ? name : null;
};

const registry = fs.readFileSync(registryFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
let candidates = [];
for (const r of registry) {
  if (!CARE.has(r.Function)) { left(registryLeft, 'not a place of care (an office, a college, a store…)'); continue; }
  const { name } = tidyName(properName(r.Name));
  const kind = registryKind(r.Type, `${r.Name} ${r.Namebn}`);
  if (!kind) { left(registryLeft, 'a kind Nearby does not list (blood bank, dental, alternative medicine…)'); continue; }
  if (!name || ![r.Name, r.Namebn, name].filter(Boolean).every(isCarePlace)) { left(registryLeft, 'not a place of care by its name (pharmacy, dental, a doctor\'s own room…)'); continue; }
  const [lat, lon] = [Number(r.Lat), Number(r.Lon)];
  if (!r.Lat || !r.Lon || !inside(lat, lon)) { left(registryLeft, 'no position, or one outside Bangladesh'); continue; }
  if (Math.min(decimals(r.Lat), decimals(r.Lon)) < 3) { left(registryLeft, 'a position rounded to a kilometre or more'); continue; }
  const division = divisionOf(r.Division);
  if (division < 0) { left(registryLeft, 'no division'); continue; }
  candidates.push(named({
    id: `g${r.Id}`, name, name_bn: banglaName(r.Namebn), lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)), kind, division,
    district: district(spaced(r.District)), upazila: spaced(r.Upazila), extra: spaced(r.Union), phone: mobile(r.Mobile), shape: false,
  }));
}
const sift = (why, keep) => { candidates = candidates.filter((h) => keep(h) || (left(registryLeft, why), false)); };

// The same point for three or more different facilities is a town's centre typed in for everyone, not where any of
// them is. One hospital registered twice (as a hospital and for its laboratory) on one point is still one facility.
const point = (h) => `${h.lat.toFixed(5)},${h.lon.toFixed(5)}`;
const onPoint = new Map();
for (const h of candidates) { if (!onPoint.has(point(h))) onPoint.set(point(h), new Set()); onPoint.get(point(h)).add(h.core1 || h.plain); }
sift('a position shared by three or more different facilities', (h) => onPoint.get(point(h)).size < 3);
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
const farFromItsOwn = (groupOf, least, floorKm, times) => {
  const groups = new Map();
  for (const h of candidates) { const key = groupOf(h); if (key) { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(h); } }
  const far = new Set();
  for (const group of groups.values()) {
    if (group.length < least) continue;
    const at = { lat: middle(group.map((h) => h.lat)), lon: middle(group.map((h) => h.lon)) };
    const usual = middle(group.map((h) => km(h, at)));
    for (const h of group) if (km(h, at) > Math.max(floorKm, times * usual)) far.add(h);
  }
  return far;
};
const farInUpazila = farFromItsOwn((h) => `${h.district}/${h.upazila}`, 5, 10, 2.5);
sift('a position far from the rest of its upazila', (h) => !farInUpazila.has(h));
const farInUnion = farFromItsOwn((h) => (h.extra ? `${h.district}/${h.upazila}/${h.extra}` : null), 3, 6, 3);
sift('a position far from the rest of its union', (h) => !farInUnion.has(h));
// One mobile number for many facilities is an agent's, not a front desk's.
const calls = new Map();
for (const h of candidates) if (h.phone) calls.set(h.phone, (calls.get(h.phone) || 0) + 1);
for (const h of candidates) if (h.phone && calls.get(h.phone) > 2) h.phone = '';
const fromRegistry = candidates;

/* ---------- 3. one entry for each place ---------- */
// The fullest entry of a place is kept: the map before the registry, a hospital before a clinic, a mapped building before a point.
const RANK = { hospital: 5, 'community-clinic': 4, 'health-centre': 4, clinic: 3, diagnostic: 2 };
const worth = (h) => (fromRegistryId(h) ? 0 : 16) + RANK[h.kind] + (h.shape ? 0.5 : 0) + (h.name_bn ? 0.25 : 0) + (h.extra ? 0.1 : 0);
const all = [...fromMap, ...fromRegistry].sort((a, b) => worth(b) - worth(a) || a.id.localeCompare(b.id));
// A name that only one or two facilities in the country have ("Islami Bank Hospital Rajshahi") says which place it is.
const uses = new Map();
for (const h of all) if (h.core) uses.set(h.core, (uses.get(h.core) || 0) + 1);
const telling = (h) => Boolean(h.core) && uses.get(h.core) <= 4 && (h.core.includes(' ') || h.core.length >= 5);
/** One of Veda's own Dhaka hospitals: for a registry row its typed-in position may be further off than the map's. */
const ownHospital = (h) => savedFor(h) || (fromRegistryId(h) && saved.find((s) => km(h, s) < 1 && s.aka.some((word) => plainName(`${h.name} ${h.name_bn || ''}`).includes(word)))) || null;

const cells = grid(0.005); // about 500 m
const byName = new Map(); // district + name → kept places, for the same facility entered twice far apart
const byCore = new Map();
const index = (table, key, place) => { if (!table.has(key)) table.set(key, []); table.get(key).push(place); };
function twinOf(place) {
  const registered = fromRegistryId(place);
  for (const k of cells.near(place, 2)) {
    const [apart, both] = [km(k, place), fromRegistryId(k) && registered];
    if (!fromRegistryId(k) && !registered) { if (samePlace(k, place) || (apart <= 0.1 && speltAlike(k, place))) return k; continue; }
    if (apart <= 0.6 && (sameCore(k, place) || (!both && samePlace(k, place)))) return k;
    if (apart <= 0.25 && speltAlike(k, place, apart <= 0.1 && k.core.includes(' ') && place.core.includes(' ') ? 1 : 0)) return k;
  }
  // Further apart, a facility is only taken for another when the name leaves no doubt.
  for (const k of byName.get(`${place.district}|${place.plain}`) || []) {
    if (fromRegistryId(k) && registered && k.upazila === place.upazila && km(k, place) <= 20) return k;
  }
  for (const k of byCore.get(`${place.district}|${place.core}`) || []) {
    if (!telling(place) || km(k, place) > 20) continue;
    if (fromRegistryId(k) !== registered || k.upazila === place.upazila) return k;
  }
  return null;
}

const kept = [];
const twins = [];
const merged = { 'one of Veda\'s own Dhaka hospitals': 0, 'on the map twice': 0, 'in the registry twice': 0, 'on the map and in the registry': 0 };
const savedTwins = new Map(saved.map((h) => [h.id, []]));
for (const place of all) {
  const own = ownHospital(place);
  if (own) { merged['one of Veda\'s own Dhaka hospitals'] += 1; savedTwins.get(own.id).push(place); continue; }
  const twin = twinOf(place);
  if (twin) {
    const [first, second] = [fromRegistryId(twin), fromRegistryId(place)];
    merged[first && second ? 'in the registry twice' : !first && !second ? 'on the map twice' : 'on the map and in the registry'] += 1;
    // What the kept entry lacks, the other one may give: a Bangla name, a phone number, a name that says which place it is.
    twin.name_bn ||= place.name_bn;
    twin.phone ||= place.phone;
    twin.upazila ||= place.upazila;
    if (first === second) twin.extra ||= place.extra;
    if (RANK[place.kind] > RANK[twin.kind]) twin.kind = place.kind;
    if (!twin.core && place.core) Object.assign(twin, { name: place.name, plain: place.plain, core: place.core, core1: place.core1 });
    twins.push(`${String(Math.round(km(twin, place) * 1000)).padStart(6)} m  ${place.id.padEnd(13)} ${place.name.slice(0, 48).padEnd(48)} ≈ ${twin.id.padEnd(13)} ${twin.name.slice(0, 48)}`);
    continue;
  }
  kept.push(place);
  cells.add(place);
  index(byName, `${place.district}|${place.plain}`, place);
  if (place.core) index(byCore, `${place.district}|${place.core}`, place);
}

/* ---------- 4. one file for each division ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const quoted = (json) => `'${json.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const areas = {};
let bytes = 0;
DIVISIONS.forEach((d, at) => {
  const places = kept.filter((h) => h.division === at).sort((a, b) => a.id.localeCompare(b.id));
  const districts = [...new Set(places.map((h) => h.district))].sort();
  const upazilas = [...new Set(places.map((h) => h.upazila))].sort();
  const rows = places.map((h) => {
    const row = [h.id, h.name, h.name_bn || 0, h.lat, h.lon, KINDS.indexOf(h.kind), districts.indexOf(h.district), upazilas.indexOf(h.upazila), h.phone || 0, h.extra || 0];
    while (row.at(-1) === 0) row.pop();
    return JSON.stringify(row);
  });
  const file = path.join(OUT, `${d.id}.js`);
  fs.writeFileSync(file, `/* Places of care in ${d.en} division. Written by scripts/build-hospitals.mjs: do not edit by hand, run the script again.
   From OpenStreetMap (© OpenStreetMap contributors, Open Database License) and the DGHS Facility Registry. */
export const DISTRICTS = ${JSON.stringify(districts)};
export const UPAZILAS = ${JSON.stringify(upazilas)};
/** [id, name, Bangla name or 0, lat, lon, kind (its place in KINDS), district, upazila, mobile number or 0,
     for a map entry ("n…", "w…", "r…") its address, for a registry entry ("g…") its union]. Zeros at the end are left off. */
export const PLACES = JSON.parse(${quoted(`[${rows.join(',')}]`)});
`);
  bytes += fs.statSync(file).size;
  // Every square a place of this division is in or within reach of, so the app knows which files a point needs.
  const squares = new Set();
  for (const h of places) for (const lat of [h.lat - MARGIN, h.lat + MARGIN]) for (const lon of [h.lon - MARGIN, h.lon + MARGIN]) squares.add(cellOf(lat, lon));
  areas[d.id] = { count: places.length, cells: [...squares].sort((a, b) => a - b) };
});
fs.writeFileSync(path.join(OUT, 'index.js'), `/* What src/data/hospitals/ holds. Written by scripts/build-hospitals.mjs: do not edit by hand, run the script again. */
/** The day each source was taken. */
export const SNAPSHOT = ${JSON.stringify({ map: mapDay, registry: registryDay })};
/** For each division: how many places its file has, and the squares of the map (src/features/nearby/cells.js, ${CELL}° wide)
    from which one of them can be within reach. */
export const AREAS = ${JSON.stringify(areas)};
/** Each division's file is fetched only when someone needs that division. */
export const LOADERS = {
${DIVISIONS.map((d) => `  ${JSON.stringify(d.id)}: () => import('./${d.id}.js'),`).join('\n')}
};
`);

/* ---------- 5. what was done ---------- */
const table = (title, rows) => { console.log(`\n${title}`); for (const [why, n] of Object.entries(rows)) console.log(`  ${String(n).padStart(6)}  ${why}`); };
const count = (test) => kept.filter(test).length;
console.log(`${kept.length} places written to src/data/hospitals/ (${Math.round(bytes / 1024)} KB in ${DIVISIONS.length} files): ${count((h) => !fromRegistryId(h))} at the map's position${mapDay ? ` (map of ${mapDay})` : ''}, ${count(fromRegistryId)} at the registry's (registry of ${registryDay})`);
table(`The map: ${features.length} entries, ${fromMap.length} taken. Left out:`, mapLeft);
table(`The registry: ${registry.length} rows, ${fromRegistry.length} taken. Left out:`, registryLeft);
table('Listed once although found more than once:', merged);
table('By kind (at the map\'s position + at the registry\'s):', Object.fromEntries(KINDS.map((k) => [`${k}: ${count((h) => h.kind === k && !fromRegistryId(h))} + ${count((h) => h.kind === k && fromRegistryId(h))}`, count((h) => h.kind === k)])));
const shared = new Map();
for (const { cells: list } of Object.values(areas)) for (const c of list) shared.set(c, (shared.get(c) || 0) + 1);
console.log(`\nSquares of the map: ${shared.size}, of which ${[...shared.values()].filter((n) => n === 2).length} need two divisions' files and ${[...shared.values()].filter((n) => n > 2).length} need three or more`);
const crowded = new Map();
for (const h of kept) { const c = `${(Math.floor(h.lat / 0.005) * 0.005).toFixed(3)},${(Math.floor(h.lon / 0.005) * 0.005).toFixed(3)}`; crowded.set(c, [...(crowded.get(c) || []), h]); }
console.log('The fullest half-kilometre squares:'); [...crowded].sort((a, b) => b[1].length - a[1].length).slice(0, 4).forEach(([c, list]) => console.log(`  ${c}: ${list.length} places (${list.filter(fromRegistryId).length} from the registry, on ${new Set(list.map(point)).size} different points), such as ${list.slice(0, 3).map((h) => h.name).join(' | ')}`));
table('By division:', Object.fromEntries(DIVISIONS.map((d, i) => [`${d.en} (${Math.round(fs.statSync(path.join(OUT, `${d.id}.js`)).size / 1024)} KB, ${areas[d.id].cells.length} squares)`, count((h) => h.division === i)])));
console.log(`\n${new Set(kept.map((h) => h.district)).size} districts, ${count((h) => h.name_bn)} with a Bangla name, ${count((h) => h.phone)} with a mobile number (${count((h) => h.phone && !fromRegistryId(h))} of them at the map's position)`);
console.log('\nVeda\'s own Dhaka hospitals and the entries that are them:');
for (const h of saved) console.log(`  ${h.id.padEnd(16)} ${savedTwins.get(h.id).map((t) => `${t.name} (${fromRegistryId(t) ? 'registry' : 'map'}, ${Math.round(km(h, t) * 1000)} m)`).join(' | ') || '— none'}`);
const far = twins.filter((t) => Number(t.slice(0, 6)) > 600);
console.log(`\nEntries folded into another: ${twins.length}, ${far.length} of them more than 600 m apart. Some of each:`);
twins.filter((_, i) => i % Math.ceil(twins.length / 14) === 3).forEach((t) => console.log(`  ${t}`));
far.filter((_, i) => i % Math.ceil(far.length / 22) === 1).forEach((t) => console.log(`  ${t}`));
if (arg('--list')) fs.writeFileSync(arg('--list'), twins.join('\n'));
