/* The hospital search, kept outside React so the list, the map and a hospital's
   own page all show the same results, and going back does not search again.
   Places come from three sides: Veda's own Dhaka hospitals (at once), the country's list that comes with the app
   (a moment later, also without a connection), and the live map search (when it answers: phone numbers, new places). */
import { useMemo, useSyncExternalStore } from 'react';
import { DIVISIONS, nearestDivision } from '../../data/divisions.js';
import {
  countryList, divisionNear, loadCountry, placesInDivision, placesMatching, placesWithin,
} from './country.js';
import {
  DEFAULT_AREA, MAX_KM, distanceKm, fetchDivision, fetchMyDivision, fetchNearby, mergePlaces, radiusOf,
  savedInDivision, savedMatching, savedWithin,
} from './hospitals.js';

const DHAKA = [23.8103, 90.4125];
const FIRST_FIX_MS = 10000; // how long the list waits for the phone's position before central Dhaka stands in
const MOVED_KM = 0.15; // the list is placed again once the person is this far from where it was placed
const SAME_LIVE_KM = 1; // within this distance the last answer of the live map search is used again
const NEARBY_TIMEOUT_MS = 12000;
const DIVISION_TIMEOUT_MS = 25000;
const MAX_MATCHES = 80; // for a spoken search such as "hospitals in Mirpur"

let state = {
  area: DEFAULT_AREA, // 'near-1'…'near-5', 'mine' or a division id
  location: null, // where the list is placed: distances, the circle, "my division"
  usingDefault: false, // location unknown, so central Dhaka stands in for it
  here: null, // the phone's latest position, for the dot on the map; it moves without the list being loaded again
  accuracy: null, // metres, as the phone reports it
  locating: false,
  places: [],
  status: 'idle', // idle | loading | done | failed
  myDivisionId: null,
  country: 'idle', // the country's list: idle | loading | ready | missing
};
let holds = null; // what `places` contains: 'nearby', 'mine', a division id or 'search'
let liveNear = null; // the last answer of the live map search for "nearby", and where it was asked from
let watching = null; // the phone's position is followed only while Nearby is open
let firstFix = null;
let controller = null;
const listeners = new Set();

const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
};

/** Asks for the country's list once, and says in `country` how that went. */
export function wantCountry() {
  if (state.country === 'idle' || state.country === 'missing') {
    set({ country: 'loading' });
    loadCountry().then(() => set({ country: 'ready' }), () => set({ country: 'missing' }));
  }
  return loadCountry();
}

/**
 * Fills `places` for one area. `listFor(list)` gives everything Veda knows there by itself: with `null` only its own
 * Dhaka hospitals, with the country's list those plus the list's. `fetchLive` asks the live map; with `afterList` it
 * waits for the country's list first, because it needs something `listFor` works out from it.
 * The live search is an extra: once Veda's own places are shown, its failing is not worth a message.
 */
function load(kind, listFor, fetchLive, timeoutMs, afterList = false) {
  holds = kind;
  controller?.abort();
  const mine = new AbortController();
  controller = mine;
  const current = () => controller === mine;
  let listed = listFor(null);
  let live = null;
  let own = 'loading';
  let extra = 'loading';
  const publish = () => {
    const status = own === 'ready' || extra === 'ready' ? 'done' : own === 'loading' || extra === 'loading' ? 'loading' : 'failed';
    set({ places: live ? mergePlaces(listed, live) : listed, status });
  };
  const askLive = (list) => {
    const timer = setTimeout(() => mine.abort(), timeoutMs);
    fetchLive(mine.signal, list)
      .then((found) => { live = found; extra = 'ready'; }, () => { extra = 'failed'; })
      .finally(() => { clearTimeout(timer); if (current()) publish(); });
  };
  set({ places: listed, status: 'loading' });
  if (!afterList) askLive(null);
  wantCountry()
    .then((list) => { if (current()) { listed = listFor(list); own = 'ready'; } return list; }, () => { own = 'missing'; return null; })
    .then((list) => { if (!current()) return; publish(); if (afterList) askLive(list); });
}

function loadArea() {
  const { area, location } = state;
  const picked = DIVISIONS.find((d) => d.id === area);
  const inDivision = (division, list) => [...savedInDivision(division), ...(list ? placesInDivision(list, division.id) : [])];
  if (picked) {
    load(picked.id, (list) => inDivision(picked, list), (signal) => fetchDivision(picked, signal), DIVISION_TIMEOUT_MS);
  } else if (!location) {
    follow();
  } else if (area === 'mine') {
    // Which division this is: a guess from the eight main cities until the country's list can say it properly.
    let division = nearestDivision(location);
    set({ myDivisionId: division.id });
    load('mine', (list) => {
      if (list) {
        division = divisionNear(list, location) || division;
        set({ myDivisionId: division.id });
      }
      return inDivision(division, list);
    }, async (signal, list) => {
      if (list) return fetchDivision(division, signal);
      // Without the country's list the map's own boundaries say which division it is.
      const found = await fetchMyDivision(location, signal);
      if (controller?.signal === signal) set({ myDivisionId: found.division.id });
      return found.places;
    }, DIVISION_TIMEOUT_MS, true);
  } else {
    // Everything within 5 km is loaded once; the 1–5 km choices only filter it.
    // After a short move the last answer of the live map search still holds, so the search is not asked again.
    const kept = liveNear && distanceKm(liveNear.at, location) < SAME_LIVE_KM ? liveNear.places : null;
    const askLive = async (signal) => {
      const found = await fetchNearby(location, signal);
      liveNear = { at: location, places: found };
      return found;
    };
    load('nearby', (list) => [...savedWithin(location, MAX_KM), ...(list ? placesWithin(list, location, MAX_KM) : [])],
      kept ? async () => kept : askLive, NEARBY_TIMEOUT_MS);
  }
}

/** A position is settled on for the list: the phone's, or central Dhaka when the phone gives none. */
function arrive(location, usingDefault) {
  set({ location, usingDefault, locating: false });
  // A picked division does not depend on where the person is.
  if (radiusOf(state.area) !== null || state.area === 'mine') loadArea();
}

/** Each position the phone reports moves the dot. The first one places the list, and so does a real move later on. */
function onPosition({ coords }) {
  const here = [coords.latitude, coords.longitude];
  const accuracy = Math.round(coords.accuracy);
  if (!state.here || distanceKm(state.here, here) > 0.003 || Math.abs(state.accuracy - accuracy) > 10) set({ here, accuracy });
  const placed = state.location && !state.usingDefault && !state.locating;
  if (!placed || (holds !== 'search' && distanceKm(state.location, here) > MOVED_KM)) arrive(here, false);
}

function onNoPosition(error) {
  // Refused: the phone will not answer. Otherwise it keeps trying, and the timer in follow() decides what is shown meanwhile.
  if (error.code !== 1) return;
  unfollow();
  if (state.here) set({ here: null, accuracy: null }); // no dot for a position that is no longer followed
  if (!state.location || state.locating) arrive(DHAKA, true);
}

/**
 * Follows the phone's position, as exactly as the phone can give it (GPS when it has it).
 * `again`: the person asked for their position anew.
 */
function follow(again = false) {
  if (!navigator.geolocation) {
    if (!state.location || again) arrive(DHAKA, true);
    return;
  }
  if (watching === null) {
    watching = navigator.geolocation.watchPosition(onPosition, onNoPosition, { enableHighAccuracy: true, maximumAge: 15000, timeout: 30000 });
  }
  if (again && state.here) { // already followed: the latest position is the answer
    arrive(state.here, false);
  } else if (!state.location || again || state.locating) {
    set({ locating: true });
    clearTimeout(firstFix);
    // No answer in ten seconds: central Dhaka stands in. An answer that comes later still takes over.
    firstFix = setTimeout(() => { if (state.locating) arrive(state.here || DHAKA, !state.here); }, FIRST_FIX_MS);
  }
}
function unfollow() {
  if (watching !== null) navigator.geolocation.clearWatch(watching);
  watching = null;
  clearTimeout(firstFix);
}

/** Called when Nearby opens. Returns what to call when it closes, so the phone's position is not followed for nothing. */
export function startHospitals() {
  wantCountry().catch(() => {}); // fetched while the phone is still finding where it is
  follow();
  return unfollow;
}
export function chooseArea(area) {
  const sameList = radiusOf(area) !== null && holds === 'nearby';
  set({ area });
  if (!sameList) loadArea();
}
export function retryLocation() { follow(true); }
export function retryHospitals() { loadArea(); }

/** Voice: "hospitals in Mirpur". Returns false when no place Veda knows has those words. */
export function showMatching(words) {
  const list = countryList();
  const found = [...savedMatching(words), ...(list ? placesMatching(list, words) : [])].slice(0, MAX_MATCHES);
  if (!found.length) return false;
  controller?.abort();
  controller = null;
  holds = 'search';
  set({ area: DEFAULT_AREA, places: found, location: [found[0].lat, found[0].lon], usingDefault: false, locating: false, status: 'idle' });
  return true;
}

const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

/** The division the person is in, worked out once for each position (it takes a pass over the whole list). */
let home = { location: null, list: null, division: null };
function homeDivision(location) {
  const list = countryList();
  if (home.location !== location || home.list !== list) {
    home = { location, list, division: (list && divisionNear(list, location)) || nearestDivision(location) };
  }
  return home.division;
}

export function useHospitals() {
  const s = useSyncExternalStore(subscribe, () => state);
  const radiusKm = radiusOf(s.area);
  const picked = DIVISIONS.find((d) => d.id === s.area) || null;
  const division = picked || (s.area === 'mine' ? DIVISIONS.find((d) => d.id === s.myDivisionId) || null : null);
  const knowsWhere = Boolean(s.location) && !s.usingDefault && !s.locating;
  const ready = Boolean(picked) || (Boolean(s.location) && !s.locating);
  // Measured from the person, unless they picked a division they are not in: then from that division's main city,
  // so its own hospitals come first and not the ones on the border nearest to the person.
  const away = picked && !(knowsWhere && homeDivision(s.location).id === picked.id);
  const from = away ? picked.center : s.location;

  // Everything inside the chosen circle or division, nearest first. Nothing is cut off: in the middle of Dhaka the
  // nearest forty places all lie within about a kilometre, and the large hospitals a little further would be left out.
  const { places } = s;
  const listed = useMemo(() => (ready && from
    ? places
      .map((h) => ({ ...h, km: distanceKm(from, [h.lat, h.lon]) }))
      .filter((h) => radiusKm === null || h.km <= radiusKm)
      .sort((a, b) => a.km - b.km)
    : []), [ready, from, places, radiusKm]);

  return { ...s, radiusKm, division, knowsWhere, ready, listed, showDistance: !away };
}
