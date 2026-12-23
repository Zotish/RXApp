/* The hospital search, kept outside React so the list, the map and a hospital's
   own page all show the same results, and going back does not search again. */
import { useSyncExternalStore } from 'react';
import { DIVISIONS, nearestDivision } from '../../data/divisions.js';
import {
  DEFAULT_AREA, MAX_KM, distanceKm, fetchDivision, fetchMyDivision, fetchNearby, mergePlaces, radiusOf,
  savedInDivision, savedMatching, savedWithin,
} from './hospitals.js';

const DHAKA = [23.8103, 90.4125];
const NEARBY_TIMEOUT_MS = 12000;
const DIVISION_TIMEOUT_MS = 25000;
const MAX_LISTED = 40;
const MAX_LISTED_DIVISION = 80;

let state = {
  area: DEFAULT_AREA, // 'near-1'…'near-5', 'mine' or a division id
  location: null,
  usingDefault: false, // location unknown, so central Dhaka stands in for it
  locating: false,
  places: [],
  status: 'idle', // idle | loading | done | failed
  myDivisionId: null,
};
let holds = null; // what `places` contains: 'nearby', 'mine' or a division id
let controller = null;
const listeners = new Set();

const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
};

/** Shows the saved hospitals at once, then adds live map results when they arrive. */
function load(kind, saved, fetchLive, timeoutMs) {
  holds = kind;
  controller?.abort();
  const mine = new AbortController();
  controller = mine;
  const timer = setTimeout(() => mine.abort(), timeoutMs);
  set({ places: saved, status: 'loading' });
  fetchLive(mine.signal)
    .then((live) => { if (controller === mine) set({ places: mergePlaces(saved, live), status: 'done' }); })
    .catch(() => { if (controller === mine) set({ status: 'failed' }); })
    .finally(() => clearTimeout(timer));
}

function loadArea() {
  const { area, location } = state;
  const division = DIVISIONS.find((d) => d.id === area);
  if (division) {
    load(division.id, savedInDivision(division), (signal) => fetchDivision(division, signal), DIVISION_TIMEOUT_MS);
  } else if (!location) {
    locate();
  } else if (area === 'mine') {
    const guess = nearestDivision(location);
    set({ myDivisionId: guess.id });
    load('mine', savedInDivision(guess), async (signal) => {
      const found = await fetchMyDivision(location, signal);
      if (controller?.signal === signal) set({ myDivisionId: found.division.id });
      return found.places;
    }, DIVISION_TIMEOUT_MS);
  } else {
    // Everything within 5 km is loaded once; the 1–5 km choices only filter it.
    load('nearby', savedWithin(location, MAX_KM), (signal) => fetchNearby(location, signal), NEARBY_TIMEOUT_MS);
  }
}

function locate() {
  const arrive = (location, usingDefault) => {
    set({ location, usingDefault, locating: false });
    // A picked division does not depend on where the person is.
    if (radiusOf(state.area) !== null || state.area === 'mine') loadArea();
  };
  set({ locating: true });
  if (!navigator.geolocation) { arrive(DHAKA, true); return; }
  navigator.geolocation.getCurrentPosition(
    (pos) => arrive([pos.coords.latitude, pos.coords.longitude], false),
    () => arrive(DHAKA, true),
    { timeout: 10000 },
  );
}

/** Starts the first search; later visits keep what is already loaded. */
export function startHospitals() {
  if (!state.location && !state.locating) locate();
}
export function chooseArea(area) {
  const sameList = radiusOf(area) !== null && holds === 'nearby';
  set({ area });
  if (!sameList) loadArea();
}
export function retryLocation() { locate(); }
export function retryHospitals() { loadArea(); }

/** Voice: "hospitals in Mirpur". Returns false when nothing saved matches. */
export function showMatching(words) {
  const found = savedMatching(words);
  if (!found.length) return false;
  controller?.abort();
  controller = null;
  holds = 'search';
  set({ area: DEFAULT_AREA, places: found, location: [found[0].lat, found[0].lon], usingDefault: false, locating: false, status: 'idle' });
  return true;
}

const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function useHospitals() {
  const s = useSyncExternalStore(subscribe, () => state);
  const radiusKm = radiusOf(s.area);
  const picked = DIVISIONS.find((d) => d.id === s.area) || null;
  const division = picked || (s.area === 'mine' ? DIVISIONS.find((d) => d.id === s.myDivisionId) || null : null);
  const knowsWhere = Boolean(s.location) && !s.usingDefault && !s.locating;
  const ready = Boolean(picked) || (Boolean(s.location) && !s.locating);
  // Measured from the person when we know where they are; otherwise from the picked division's main city.
  const from = picked && !knowsWhere ? picked.center : s.location;

  const listed = ready && from
    ? s.places
      .map((h) => ({ ...h, km: distanceKm(from, [h.lat, h.lon]) }))
      .filter((h) => radiusKm === null || h.km <= radiusKm)
      .sort((a, b) => a.km - b.km)
      .slice(0, radiusKm === null ? MAX_LISTED_DIVISION : MAX_LISTED)
    : [];

  return { ...s, radiusKm, division, knowsWhere, ready, listed, showDistance: !picked || knowsWhere };
}
