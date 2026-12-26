/* The places of care of the whole country (src/data/hospitals/, made by scripts/build-hospitals.mjs).
   Each division is its own file, fetched the first time Nearby needs it and kept by the offline cache with the rest
   of the app, so it is there without a connection too. No React here. */
import { DIVISIONS } from '../../data/divisions.js';
import { AREAS, LOADERS, OWN_AREAS } from '../../data/hospitals/index.js';
import { cellOf } from './cells.js';
import { distanceKm } from './hospitals.js';
import { KINDS, plainName } from './placeRules.js';

/* A village clinic is asked for by its position as the registry gives it: no map service knows it by name.
   A hospital, clinic or diagnostic centre from the registry is searched for by name, because its position may be off
   (hospitals.js directionsUrl). */
const FOUND_BY_POSITION = new Set(['community-clinic', 'health-centre']);

/**
 * Rows of one division's file → places like the ones the live map search gives.
 * `area` is "Upazila, District", with the union before it where the registry names one: for a village clinic that
 * nobody can place, the union is the nearest thing to an address. `area_bn` is the same in Bangla, as far as the
 * file knows the Bangla names (a part without one stays as it is); it is left off where it would say nothing new.
 * The first letter of a row's id says where its position comes from, and so how far it can be trusted:
 * - "n", "w", "r": drawn on the map by somebody who looked at the place. The place's id starts with "osm-".
 * - "g": the government's registry, as the facility typed it in; nobody has checked it against a map, so the place
 *   is `unsure`. The id starts with "gov-", as for the next three.
 * - "c": the registry's position, and Overture's pin for the same facility lies beside it: two sources, so it counts.
 * - "q": a registry facility at Overture's pin, because its own position was missing or elsewhere: `unsure`.
 * - "a": a facility of which only the upazila or the union is known: `rough` as well; its position is a point
 *   somewhere in that area, good for listing it among the places there and for nothing else.
 * - "o": a place only Overture has, at Overture's pin: `unsure`, and nobody has checked that it is still there. The
 *   id starts with "ovt-".
 * - "p": a place only Overture has, whose pin is the point of its whole town (three or more pages share it): `rough`
 *   like "a", known by its district alone, or by its upazila where a registry row names it. The id starts with "ovt-".
 * `source` is 'overture' where the position is Overture's pin ("q" and "o").
 * A phone number says whose it is (`phoneFrom`): the registry's, or Overture's when the file marks it with "~".
 */
export const decode = (divisionId, { PLACES, DISTRICTS, UPAZILAS, DISTRICTS_BN = [], UPAZILAS_BN = [], UNIONS_BN = {} }) => PLACES.map((row) => {
  const from = row[0][0];
  const rough = from === 'a' || from === 'p';
  const registered = 'gcqa'.includes(from);
  const pinned = from === 'q' || from === 'o';
  const [type, upazila, district] = [KINDS[row[5]], UPAZILAS[row[7]], DISTRICTS[row[6]]];
  const number = String(row[8] || '');
  // A union that is called like its upazila ("Kishoreganj, Kishoreganj") is said once.
  const union = registered && row[9] && String(row[9]).toLowerCase() !== String(upazila || '').toLowerCase() ? row[9] : null;
  const place = {
    id: registered ? `gov-${row[0].slice(1)}` : from === 'o' || from === 'p' ? `ovt-${row[0].slice(1)}` : `osm-${row[0]}`,
    name: row[1],
    name_bn: row[2] || null,
    lat: row[3],
    lon: row[4],
    type,
    division: divisionId,
    area: [union, upazila, district].filter(Boolean).join(', '),
    address: (!registered && row[9]) || '',
    phone: number.replace(/^~/, '') || null,
  };
  const inBangla = [union && (UNIONS_BN[`${row[7]}|${union}`] || union), upazila && (UPAZILAS_BN[row[7]] || upazila), district && (DISTRICTS_BN[row[6]] || district)].filter(Boolean).join(', ');
  if (inBangla !== place.area) place.area_bn = inBangla;
  if (place.phone) place.phoneFrom = number[0] === '~' ? 'overture' : 'registry';
  if (pinned) place.source = 'overture';
  if (from === 'g' || rough || pinned) {
    place.unsure = true;
    if (rough) place.rough = true;
    // A pin or a typed-in position may be off: such a place is searched for by name. A village clinic is not on
    // any map by name, so it is asked for by the registry's position.
    if (rough || pinned || !FOUND_BY_POSITION.has(type)) place.search = [row[1], rough && union, upazila, district].filter(Boolean).join(', ');
  }
  return place;
});

/** Where one of Veda's own Dhaka hospitals stands ("bd-…"), as the files know it: { area, area_bn }; null for any other place. */
export function ownArea(id) {
  const known = OWN_AREAS[String(id).replace(/^bd-/, '')];
  if (!known) return null;
  const [upazila, district, upazilaBn, districtBn] = known;
  const area = [upazila, district].filter(Boolean).join(', ');
  const inBangla = [upazilaBn || upazila, districtBn || district].filter(Boolean).join(', ');
  return inBangla === area ? { area } : { area, area_bn: inBangla };
}

/** Is this the id of a place from these files? Then a page opened by its address can look it up in them. */
export const isCountryId = (id) => /^(osm|gov|ovt)-/.test(String(id));

const wanted = new Map(); // division → the request for its file, so each file is asked for once
const lists = new Map(); // division → its places, once they are here
const byId = new Map();
const squares = Object.fromEntries(Object.entries(AREAS).map(([id, area]) => [id, new Set(area.cells)]));

/** Resolves with one division's places. A failed try is forgotten, so the next one asks again. */
export function loadDivision(id) {
  if (!LOADERS[id]) return Promise.resolve([]);
  if (!wanted.has(id)) {
    wanted.set(id, LOADERS[id]().then(
      (file) => {
        const list = decode(id, file);
        lists.set(id, list);
        for (const place of list) byId.set(place.id, place);
        return list;
      },
      (err) => { wanted.delete(id); throw err; },
    ));
  }
  return wanted.get(id);
}
const together = async (ids) => (await Promise.all(ids.map(loadDivision))).flat();

/** The divisions that have a place within reach of a point: one, or two or three near a border; none out at sea. */
export const divisionsAt = ([lat, lon]) => DIVISIONS.filter((d) => squares[d.id]?.has(cellOf(lat, lon))).map((d) => d.id);
/** Everything that can be within reach of a point. */
export const loadAround = (point) => together(divisionsAt(point));
export const loadAll = () => together(DIVISIONS.map((d) => d.id));

/** How many divisions are here, for anything that remembers an answer worked out from them. */
export const loadedCount = () => lists.size;
export const loadedPlaces = () => [...lists.values()].flat();
/** One place by its id, or null: also null while its file is not here yet. */
export const countryPlace = (id) => byId.get(id) || null;

const DEGREE_KM = 111; // one degree of latitude; a degree of longitude is shorter, so the box below is never too small
export function placesWithin(list, [lat, lon], km) {
  const reach = km / DEGREE_KM;
  return list.filter((h) => Math.abs(h.lat - lat) <= reach && Math.abs(h.lon - lon) <= reach * 1.2 && distanceKm([lat, lon], [h.lat, h.lon]) <= km);
}
export const placesInDivision = (list, divisionId) => list.filter((h) => h.division === divisionId);

/**
 * The division a point lies in, read off the places closest to it: each place carries the division its source
 * puts it in, which is far closer to the truth than "the nearest of eight main cities". Null for an empty list.
 */
export function divisionNear(list, point, sample = 5) {
  const nearest = list.map((h) => ({ division: h.division, km: distanceKm(point, [h.lat, h.lon]) })).sort((a, b) => a.km - b.km).slice(0, sample);
  const votes = new Map();
  for (const { division } of nearest) votes.set(division, (votes.get(division) || 0) + 1);
  const [winner] = [...votes].sort((a, b) => b[1] - a[1])[0] || [];
  return DIVISIONS.find((d) => d.id === winner) || null;
}

const BORDER_KM = 40; // how far around a point its division is read off
/**
 * The division a point lies in, as far as the files that are here can say: at once where only one division is
 * within reach, from the nearest places where two or three are. Null when that cannot be said yet.
 */
export function divisionAt(point) {
  const ids = divisionsAt(point);
  if (ids.length === 1) return DIVISIONS.find((d) => d.id === ids[0]);
  return divisionNear(placesWithin(ids.flatMap((id) => lists.get(id) || []), point, BORDER_KM), point);
}

/* A place's name and area as they are compared, worked out once for each place: a search typed letter by letter
   goes through tens of thousands of places every time. */
const searched = new WeakMap();
function searchedBy(place) {
  let fields = searched.get(place);
  if (!fields) {
    fields = [place.name, place.name_bn, place.area, place.area_bn].map(plainName);
    searched.set(place, fields);
  }
  return fields;
}

/** Places whose name or area has these words: "mirpur", "sylhet", "eye hospital". */
export function placesMatching(list, words) {
  const said = plainName(words);
  if (said.length < 3) return [];
  return list.filter((h) => searchedBy(h).some((field) => field.includes(said)));
}
