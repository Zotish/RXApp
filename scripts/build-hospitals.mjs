/* Builds src/data/hospitalsBangladesh.js: the hospitals and clinics Nearby shows all over Bangladesh, also offline.

   Source: "Bangladesh Health Facilities (OpenStreetMap Export)" by the Humanitarian OpenStreetMap Team,
   https://data.humdata.org/dataset/hotosm_bgd_health_facilities  (© OpenStreetMap contributors, ODbL).
   Download its GeoJSON zip, unpack it, and run:

     node scripts/build-hospitals.mjs path/to/health_facilities.geojson

   What is kept: hospitals and clinics with a name, tidied and filtered by src/features/nearby/placeRules.js.
   What is left out: entries that are one of Veda's own Dhaka hospitals (src/data/bangladeshHospitals.js), and
   second entries for a place that is already in. The script prints what it did, so a new export can be checked. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import saved from '../src/data/bangladeshHospitals.js';
import { DIVISIONS } from '../src/data/divisions.js';
import { distanceKm, namesOf, samePlace, savedFor } from '../src/features/nearby/hospitals.js';
import { isCarePlace } from '../src/features/nearby/placeRules.js';

const [input] = process.argv.slice(2);
if (!input) { console.error('usage: node scripts/build-hospitals.mjs path/to/health_facilities.geojson'); process.exit(1); }
const OUTPUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/data/hospitalsBangladesh.js');
// The export's own README names the day the map data was taken.
const readme = path.join(path.dirname(input), 'README.txt');
const snapshot = (fs.existsSync(readme) && /Snapshot:\s*(\d{4}-\d{2}-\d{2})/.exec(fs.readFileSync(readme, 'utf8'))?.[1]) || '';

const KINDS = ['hospital', 'clinic'];
const INSIDE = { lat: [20.5, 26.7], lon: [87.9, 92.8] }; // Bangladesh, generously
const dropped = { 'another kind of place (pharmacy, dentist, doctor…)': 0, 'no name': 0, 'not a place of care, or one room of a hospital': 0, 'no position, or outside Bangladesh': 0, 'no division': 0, 'a second entry for the same place': 0, 'one of the saved Dhaka hospitals': 0 };

const centre = ({ type, coordinates }) => {
  if (type === 'Point') return [coordinates[1], coordinates[0]];
  const ring = (type === 'Polygon' ? coordinates[0] : coordinates[0][0]).slice(0, -1);
  return [ring.reduce((sum, p) => sum + p[1], 0) / ring.length, ring.reduce((sum, p) => sum + p[0], 0) / ring.length];
};
const divisionOf = (name) => DIVISIONS.findIndex((d) => d.names.some((n) => n.toLowerCase() === String(name || '').toLowerCase()));

const features = JSON.parse(fs.readFileSync(input, 'utf8')).features;
const found = [];
for (const { properties: p, geometry } of features) {
  const kind = KINDS.includes(p.amenity) ? p.amenity : (!p.amenity && KINDS.includes(p.healthcare) ? p.healthcare : null);
  if (!kind) { dropped['another kind of place (pharmacy, dentist, doctor…)'] += 1; continue; }
  const { name, name_bn, rest } = namesOf({ name: p.name, en: p.name_en, bn: p.name_bn });
  if (!name) { dropped['no name'] += 1; continue; }
  if (![p.name, p.name_en, p.name_bn, name, name_bn].filter(Boolean).every(isCarePlace)) { dropped['not a place of care, or one room of a hospital'] += 1; continue; }
  const [lat, lon] = geometry ? centre(geometry) : [];
  if (!(lat >= INSIDE.lat[0] && lat <= INSIDE.lat[1] && lon >= INSIDE.lon[0] && lon <= INSIDE.lon[1])) { dropped['no position, or outside Bangladesh'] += 1; continue; }
  const division = divisionOf(p.adm1_name);
  if (division < 0) { dropped['no division'] += 1; continue; }
  const [type, number] = String(p.id).split('/');
  found.push({
    id: `${type[0]}${number}`, name, name_bn, lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)), kind, division,
    district: p.adm2_name || '', upazila: p.adm3_name || '', address: (p.addr_full || rest || '').replace(/\s+/g, ' ').trim(),
    shape: geometry.type !== 'Point',
  });
}

// The fullest entry of a place is kept: a hospital before a clinic, a mapped building before a single point.
const worth = (h) => (h.kind === 'hospital' ? 4 : 0) + (h.shape ? 2 : 0) + (h.name_bn ? 1 : 0) + (h.address ? 0.5 : 0);
found.sort((a, b) => worth(b) - worth(a) || a.id.localeCompare(b.id));

const CELL = 0.005; // about 500 m: places that could be the same are in the same or a neighbouring cell
const cellOf = (h) => [Math.floor(h.lat / CELL), Math.floor(h.lon / CELL)];
const cells = new Map();
const kept = [];
const twins = [];
const savedTwins = new Map(saved.map((h) => [h.id, []]));
for (const place of found) {
  const own = savedFor(place);
  if (own) { dropped['one of the saved Dhaka hospitals'] += 1; savedTwins.get(own.id).push(place); continue; }
  const [row, col] = cellOf(place);
  let twin = null;
  for (let r = row - 1; r <= row + 1 && !twin; r += 1) for (let c = col - 1; c <= col + 1 && !twin; c += 1) twin = (cells.get(`${r}:${c}`) || []).find((k) => samePlace(k, place)) || null;
  if (twin) {
    dropped['a second entry for the same place'] += 1;
    twin.name_bn ||= place.name_bn;
    twin.address ||= place.address;
    twins.push(`${place.name}  ≈  ${twin.name}`);
    continue;
  }
  kept.push(place);
  const key = `${row}:${col}`;
  cells.set(key, [...(cells.get(key) || []), place]);
}
kept.sort((a, b) => a.division - b.division || a.id.localeCompare(b.id));

const districts = [...new Set(kept.map((h) => h.district))].sort();
const upazilas = [...new Set(kept.map((h) => h.upazila))].sort();
const rows = kept.map((h) => {
  const row = [h.id, h.name, h.name_bn || 0, h.lat, h.lon, KINDS.indexOf(h.kind), h.division, districts.indexOf(h.district), upazilas.indexOf(h.upazila)];
  if (h.address) row.push(h.address);
  return JSON.stringify(row);
});

fs.writeFileSync(OUTPUT, `/* Hospitals and clinics in Bangladesh, from OpenStreetMap (© OpenStreetMap contributors, Open Database License).
   Written by scripts/build-hospitals.mjs${snapshot ? ` from the map as it was on ${snapshot}` : ''}. Do not edit by hand: run the script again.
   The map's volunteers have covered towns better than villages, and it has no phone numbers. */
export const SNAPSHOT = ${JSON.stringify(snapshot)};
export const DISTRICTS = ${JSON.stringify(districts)};
export const UPAZILAS = ${JSON.stringify(upazilas)};
/** [id, name, Bangla name or 0, lat, lon, 0 hospital or 1 clinic, division (its place in DIVISIONS), district, upazila, address if the map has one] */
export const PLACES = [
${rows.join(',\n')},
];
`);

const size = fs.statSync(OUTPUT).size;
console.log(`${features.length} entries in the export, ${kept.length} places written (${Math.round(size / 1024)} KB)${snapshot ? `, map of ${snapshot}` : ''}`);
console.log('\nLeft out:'); for (const [why, n] of Object.entries(dropped)) console.log(`  ${String(n).padStart(5)}  ${why}`);
console.log('\nBy division:'); DIVISIONS.forEach((d, i) => console.log(`  ${String(kept.filter((h) => h.division === i).length).padStart(5)}  ${d.en}`));
console.log(`\n${districts.length} districts, ${upazilas.length} upazilas, ${kept.filter((h) => h.kind === 'hospital').length} hospitals, ${kept.filter((h) => h.kind === 'clinic').length} clinics, ${kept.filter((h) => h.name_bn).length} with a Bangla name beside the English one, ${kept.filter((h) => h.address).length} with an address`);
console.log('\nSaved Dhaka hospitals and the map entries that are them:');
for (const h of saved) console.log(`  ${h.id.padEnd(16)} ${savedTwins.get(h.id).map((t) => `${t.name} (${Math.round(distanceKm([h.lat, h.lon], [t.lat, t.lon]) * 1000)} m)`).join(' | ') || '— none in this export'}`);
console.log(`\nSecond entries folded into the first (${twins.length}), for example:`); twins.slice(0, 12).forEach((t) => console.log(`  ${t}`));
