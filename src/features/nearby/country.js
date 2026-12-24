/* The hospitals and clinics of the whole country (src/data/hospitalsBangladesh.js, made by scripts/build-hospitals.mjs).
   The list is its own file, fetched the first time Nearby needs it and kept by the offline cache with the rest of the
   app, so it is there without a connection too. No React here. */
import { DIVISIONS } from '../../data/divisions.js';
import { distanceKm } from './hospitals.js';
import { plainName } from './placeRules.js';

let wanted = null; // the request, so the file is asked for once
let places = null; // the list, once it is here

/** Rows of the data file → places like the ones the live map search gives. `area` is "Upazila, District". */
export const decode = ({ PLACES, DISTRICTS, UPAZILAS }) => PLACES.map((row) => ({
  id: `osm-${row[0]}`,
  name: row[1],
  name_bn: row[2] || null,
  lat: row[3],
  lon: row[4],
  type: row[5] ? 'clinic' : 'hospital',
  division: DIVISIONS[row[6]].id,
  area: [UPAZILAS[row[8]], DISTRICTS[row[7]]].filter(Boolean).join(', '),
  address: row[9] || '',
  phone: null,
}));

/** Resolves with the whole list. A failed try is forgotten, so the next one asks again. */
export function loadCountry() {
  wanted ||= import('../../data/hospitalsBangladesh.js').then(
    (file) => { places = decode(file); return places; },
    (err) => { wanted = null; throw err; },
  );
  return wanted;
}

/** The list when it is here, otherwise null. */
export const countryList = () => places;

/** One place by its id, or null: also null while the list is not here yet. */
export const countryPlace = (id) => places?.find((h) => h.id === id) || null;

const DEGREE_KM = 111; // one degree of latitude; a degree of longitude is shorter, so the box below is never too small
export function placesWithin(list, [lat, lon], km) {
  const reach = km / DEGREE_KM;
  return list.filter((h) => Math.abs(h.lat - lat) <= reach && Math.abs(h.lon - lon) <= reach * 1.2 && distanceKm([lat, lon], [h.lat, h.lon]) <= km);
}
export const placesInDivision = (list, divisionId) => list.filter((h) => h.division === divisionId);

/**
 * The division a point lies in, read off the places closest to it: each place carries the division its map boundary
 * puts it in, which is far closer to the truth than "the nearest of eight main cities". Null for an empty list.
 */
export function divisionNear(list, point, sample = 5) {
  const nearest = list.map((h) => ({ division: h.division, km: distanceKm(point, [h.lat, h.lon]) })).sort((a, b) => a.km - b.km).slice(0, sample);
  const votes = new Map();
  for (const { division } of nearest) votes.set(division, (votes.get(division) || 0) + 1);
  const [winner] = [...votes].sort((a, b) => b[1] - a[1])[0] || [];
  return DIVISIONS.find((d) => d.id === winner) || null;
}

/** Places whose name or area has these words: "mirpur", "sylhet", "eye hospital". */
export function placesMatching(list, words) {
  const said = plainName(words);
  if (said.length < 3) return [];
  return list.filter((h) => [h.name, h.name_bn, h.area].some((field) => plainName(field).includes(said)));
}
