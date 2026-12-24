/* =============================================
   VEDA - Finding hospitals (no React)
   Saved Dhaka hospitals are shown at once; live results from OpenStreetMap
   are added when they arrive.
   ============================================= */
import bangladeshHospitals from '../../data/bangladeshHospitals.js';
import { divisionFromTags, divisionHospitalQuery, myDivisionQuery, nearestDivision } from '../../data/divisions.js';
import { HOSPITAL_NAMES_BN } from '../../data/hospitalNamesBn.js';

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
export const savedById = (id) => {
  const match = bangladeshHospitals.find((h) => `bd-${h.id}` === id);
  return match ? savedEntry(match) : null;
};
export function savedMatching(words) {
  const q = words.toLowerCase();
  return bangladeshHospitals
    .filter((h) => [h.district, h.address, h.name, HOSPITAL_NAMES_BN[h.id]].some((field) => field?.toLowerCase().includes(q)))
    .map(savedEntry);
}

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

/** OpenStreetMap elements → places. Entries without a position are dropped. */
export const toPlaces = (elements) => elements
  .filter((el) => el.type !== 'area')
  .map((el) => ({
    id: `osm-${el.type?.[0] || 'n'}${el.id}`,
    name: el.tags?.name || (el.tags?.amenity === 'clinic' ? 'Clinic' : 'Hospital'),
    name_bn: el.tags?.['name:bn'] || null,
    lat: el.lat ?? el.center?.lat,
    lon: el.lon ?? el.center?.lon,
    phone: el.tags?.phone || el.tags?.['contact:phone'] || null,
    address: addressOf(el.tags),
    type: el.tags?.amenity === 'clinic' ? 'clinic' : 'hospital',
  }))
  .filter((h) => h.lat && h.lon);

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

/** Adds live map results to the saved list, skipping places that are already listed. */
export function mergePlaces(saved, live) {
  const merged = saved.map((h) => ({ ...h }));
  for (const place of live) {
    const name = place.name.toLowerCase();
    const known = merged.find((m) =>
      distanceKm([place.lat, place.lon], [m.lat, m.lon]) < 0.5 ||
      m.name.toLowerCase() === name ||
      (name.length > 4 && m.name.toLowerCase().includes(name)));
    if (!known) merged.push(place);
    else {
      known.phone ||= place.phone;
      known.address ||= place.address;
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

export const directionsUrl = (h) => `https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lon}`;
