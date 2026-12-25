/* The places of care of the whole country (src/data/hospitals/, made by scripts/build-hospitals.mjs).
   Each division is its own file, fetched the first time Nearby needs it and kept by the offline cache with the rest
   of the app, so it is there without a connection too. No React here. */
import { DIVISIONS } from '../../data/divisions.js';
import { AREAS, LOADERS } from '../../data/hospitals/index.js';
import { cellOf } from './cells.js';
import { distanceKm } from './hospitals.js';
import { KINDS, plainName } from './placeRules.js';

/* A village clinic is asked for by its position as the registry gives it: no map service knows it by name.
   A hospital, clinic or diagnostic centre from the registry is searched for by name, because its position may be off
   (hospitals.js directionsUrl). */
const FOUND_BY_POSITION = new Set(['community-clinic', 'health-centre']);

/**
 * Rows of one division's file → places like the ones the live map search gives.
 * `area` is "Upazila, District", with the union before it where the registry names one.
 * A place taken from the government's registry ("g…") has `unsure`: its position is what the facility typed in, and
 * nobody has checked it against the map. Its phone number is the registry's too (`phoneFrom`).
 * A large hospital of which only the upazila is known ("a…") has `rough` as well: its position is the middle of that
 * upazila, good for listing it among the places there and for nothing else.
 */
export const decode = (divisionId, { PLACES, DISTRICTS, UPAZILAS }) => PLACES.map((row) => {
  const rough = row[0][0] === 'a';
  const registered = rough || row[0][0] === 'g';
  const [type, upazila, district] = [KINDS[row[5]], UPAZILAS[row[7]], DISTRICTS[row[6]]];
  const place = {
    id: registered ? `gov-${row[0].slice(1)}` : `osm-${row[0]}`,
    name: row[1],
    name_bn: row[2] || null,
    lat: row[3],
    lon: row[4],
    type,
    division: divisionId,
    area: [registered && !rough && row[9], upazila, district].filter(Boolean).join(', '),
    address: (!registered && row[9]) || '',
    phone: row[8] || null,
  };
  if (place.phone) place.phoneFrom = 'registry';
  if (registered) {
    place.unsure = true;
    if (rough) place.rough = true;
    if (rough || !FOUND_BY_POSITION.has(type)) place.search = [row[1], upazila, district].filter(Boolean).join(', ');
  }
  return place;
});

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

/** Places whose name or area has these words: "mirpur", "sylhet", "eye hospital". */
export function placesMatching(list, words) {
  const said = plainName(words);
  if (said.length < 3) return [];
  return list.filter((h) => [h.name, h.name_bn, h.area].some((field) => plainName(field).includes(said)));
}
