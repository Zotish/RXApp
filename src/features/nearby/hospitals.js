/* =============================================
   VEDA - Finding hospitals (no React)
   Saved Dhaka hospitals are shown at once; the country's places (country.js) and
   live results from OpenStreetMap are added when they arrive.
   ============================================= */
import bangladeshHospitals from '../../data/bangladeshHospitals.js';
import { divisionFromTags, divisionHospitalQuery, myDivisionQuery, nearestDivision } from '../../data/divisions.js';
import { HOSPITAL_NAMES_BN } from '../../data/hospitalNamesBn.js';
import { isCarePlace, isPersonsName, kindOf, plainName, properName, splitScripts, tidyName } from './placeRules.js';

export const RADII_KM = [1, 2, 3, 4, 5];
export const MAX_KM = RADII_KM[RADII_KM.length - 1];
export const DEFAULT_AREA = 'near-5';
/** 'near-3' → 3. Division areas have no radius. */
export const radiusOf = (area) => (area.startsWith('near-') ? Number(area.slice(5)) : null);

const OVERPASS = 'https://overpass-api.de/api/interpreter';

export function distanceKm([lat1, lon1], [lat2, lon2]) {
  const rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const savedEntry = (h) => ({ ...h, id: `bd-${h.id}`, name_bn: HOSPITAL_NAMES_BN[h.id] || null });
/** A place by its Bangla name when Veda is in Bangla and the name is known; otherwise as the map has it. */
export const placeName = (place, bangla) => (bangla && place.name_bn) || place.name;
export const savedWithin = (center, km) => bangladeshHospitals.filter((h) => distanceKm(center, [h.lat, h.lon]) <= km).map(savedEntry);
// The saved list only covers Dhaka city, so "closest division headquarters" places each entry correctly.
export const savedInDivision = (division) => bangladeshHospitals
  .filter((h) => nearestDivision([h.lat, h.lon]).id === division.id).map(savedEntry);
/** The saved hospital a map entry stands for, or null: within 400 m of it and named with one of its words (`aka`). */
export function savedFor(place) {
  const name = plainName(`${place.name} ${place.name_bn || ''}`);
  return bangladeshHospitals.find((h) => distanceKm([place.lat, place.lon], [h.lat, h.lon]) < 0.4 && h.aka.some((word) => name.includes(word))) || null;
}

/**
 * Are two map entries one place? The same name within 400 m, or one name inside the other within 250 m
 * ("NITOR" buildings, a hospital and its gate). A shared name alone is not enough: "City Hospital" stands in many towns.
 */
export function samePlace(a, b) {
  const km = distanceKm([a.lat, a.lon], [b.lat, b.lon]);
  if (km >= 0.4) return false;
  const names = (h) => [plainName(h.name), plainName(h.name_bn)].filter(Boolean);
  return names(a).some((x) => names(b).some((y) => x === y || (km < 0.25 && Math.min(x.length, y.length) >= 10 && (x.includes(y) || y.includes(x)))));
}

export const savedById = (id) => {
  const match = bangladeshHospitals.find((h) => `bd-${h.id}` === id);
  return match ? savedEntry(match) : null;
};
/** All of Veda's own hospitals. `also`: what a search may find them by besides the name and the area. */
export const savedPlaces = () => bangladeshHospitals.map((h) => ({ ...savedEntry(h), also: `${h.address || ''} ${h.district || ''}` }));
/** A place's own page. The address names the division its file is in, so a link sent to somebody opens without
    looking through the whole country (useHospitals findPlace). */
export const placePath = (place) => `/nearby/${encodeURIComponent(place.id)}${place.division ? `?in=${encodeURIComponent(place.division)}` : ''}`;

async function overpass(query, signal) {
  const res = await fetch(`${OVERPASS}?data=${encodeURIComponent(query)}`, { signal });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  return (await res.json()).elements || [];
}

function addressOf(tags = {}) {
  if (tags['addr:full']) return tags['addr:full'];
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  return [street, tags['addr:suburb'], tags['addr:city'] || tags['addr:district']].filter(Boolean).join(', ');
}

/**
 * The names a map entry gives a place: one for English, and its Bangla one when the map has it.
 * `name`, `en` and `bn` are the map's name, name:en and name:bn; any of them may hold both scripts at once.
 */
export function namesOf({ name, en, bn }) {
  const [main, english, bangla] = [name, en, bn].map(splitScripts);
  const latin = tidyName(properName(english.latin || main.latin || bangla.latin));
  const own = tidyName(properName(bangla.bangla || main.bangla || english.bangla));
  return { name: latin.name || own.name, name_bn: latin.name && own.name ? own.name : null, rest: latin.rest || own.rest };
}

/** OpenStreetMap elements → places. Entries without a position or a name, and ones that are no place of care, are dropped. */
export const toPlaces = (elements) => elements
  .filter((el) => el.type !== 'area')
  .map((el) => {
    const tags = el.tags || {};
    const { name, name_bn, rest } = namesOf({ name: tags.name, en: tags['name:en'], bn: tags['name:bn'] });
    return {
      id: `osm-${el.type?.[0] || 'n'}${el.id}`,
      name,
      name_bn,
      lat: el.lat ?? el.center?.lat,
      lon: el.lon ?? el.center?.lon,
      phone: tags.phone || tags['contact:phone'] || null,
      address: addressOf(tags) || rest,
      type: kindOf(`${name} ${name_bn || ''}`, tags.amenity === 'clinic' ? 'clinic' : 'hospital'),
    };
  })
  .filter((h) => h.lat && h.lon && isCarePlace(h.name) && isCarePlace(h.name_bn || h.name) && !isPersonsName(h.name));

export async function fetchNearby([lat, lon], signal) {
  const around = `(around:${MAX_KM * 1000},${lat},${lon})`;
  return toPlaces(await overpass(`[out:json][timeout:25];(node["amenity"~"hospital|clinic"]${around};way["amenity"~"hospital|clinic"]${around};);out center 60;`, signal));
}

export const fetchDivision = async (division, signal) => toPlaces(await overpass(divisionHospitalQuery(division), signal));

/** Finds the division around a point and its hospitals; falls back to the closest headquarters. */
export async function fetchMyDivision(point, signal) {
  const elements = await overpass(myDivisionQuery(point), signal);
  const boundary = elements.find((el) => el.type === 'area');
  const division = boundary ? divisionFromTags(boundary.tags) : null;
  if (division) return { division, places: toPlaces(elements) };
  const guess = nearestDivision(point);
  return { division: guess, places: await fetchDivision(guess, signal) };
}

/**
 * Adds live map results to the places already listed. A result that is already there (the same map entry, a saved
 * hospital under the map's name for it, or the same name on the same spot) only fills in what was missing, and gives
 * a place from the registry the position the map has for it.
 */
export function mergePlaces(known, live) {
  const merged = known.map((h) => ({ ...h }));
  const byId = new Map(merged.map((h) => [h.id, h]));
  for (const place of live) {
    const saved = savedFor(place);
    // Half a kilometre north or south is looked at first: the list may hold a whole division.
    const twin = byId.get(place.id) || (saved ? byId.get(`bd-${saved.id}`) : merged.find((m) => Math.abs(m.lat - place.lat) < 0.005 && samePlace(m, place)));
    if (twin) {
      // A registry place the map has too: now it is known where it is.
      if (twin.unsure && twin.id !== place.id) Object.assign(twin, { lat: place.lat, lon: place.lon, unsure: false, search: undefined, source: undefined });
      if (!twin.phone && place.phone) Object.assign(twin, { phone: place.phone, phoneFrom: undefined }); // the map's own number
      twin.address ||= place.address;
      twin.name_bn ||= place.name_bn;
    } else if (!saved) { // a saved hospital that is outside this list stays outside it
      merged.push(place);
      byId.set(place.id, place);
    }
  }
  return merged;
}

/**
 * Groups map pins that would sit on top of each other, so each group can be one pin with a number.
 * `at(place)` gives the pin's position in pixels; `gap` is how close two pins may be.
 */
export function groupPins(places, at, gap) {
  const groups = [];
  for (const place of places) {
    const { x, y } = at(place);
    const near = groups.find((g) => Math.hypot(g.x - x, g.y - y) < gap);
    if (near) near.places.push(place);
    else groups.push({ x, y, places: [place] });
  }
  return groups.map((g) => g.places);
}

export const telHref = (number) => `tel:${String(number).replace(/[^\d+]/g, '')}`;

/** Every number listed for a place, each shown once. */
const NUMBER_FIELDS = ['phone', 'emergency', 'ambulance', 'helpline'];
/**
 * The entry for a hospital's own page. `fresh` is what the app knows now; `copy` is an older one (carried over from
 * the list, or saved by the person) that may still know a phone number or an address the fresh one lacks.
 * For one of Veda's own hospitals (`own`) every number comes from the app as it is now: a copy saved under an older
 * version can hold numbers that have since been corrected or taken out.
 */
export function freshPlace(fresh, copy, own = false) {
  if (!fresh || !copy) return fresh || copy || null;
  const numbers = own ? Object.fromEntries(NUMBER_FIELDS.map((field) => [field, fresh[field]])) : null;
  const phone = fresh.phone ? { phone: fresh.phone, phoneFrom: fresh.phoneFrom } : { phone: copy.phone, phoneFrom: copy.phoneFrom };
  return { ...copy, ...fresh, ...phone, address: fresh.address || copy.address, ...numbers };
}

export function phoneNumbers(place) {
  const seen = new Set();
  return [
    ['Emergency', place.emergency], ['Phone', place.phone], ['Ambulance', place.ambulance], ['Helpline', place.helpline],
  ].filter(([, number]) => {
    const key = number && telHref(number);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(([label, number]) => ({ label, number }));
}

/**
 * Directions go to the place's position; for Veda's own hospitals whose position is only roughly known, to `find`,
 * a name every map service knows.
 * A place from the registry (`search`) opens the map service's search for its name instead. Its typed-in position
 * may be kilometres off, and asked for directions to a name it does not know, the map service quietly leads to
 * some other place: a search shows the person what was found, and directions are one tap further.
 */
export const directionsUrl = (h) => (h.search
  ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.search)}`
  : `https://www.google.com/maps/dir/?api=1&destination=${h.find ? encodeURIComponent(h.find) : `${h.lat},${h.lon}`}`);
