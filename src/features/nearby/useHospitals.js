/* The hospital search, kept outside React so the list, the map and a hospital's
   own page all show the same results, and going back does not search again.
   Places come from three sides: Veda's own Dhaka hospitals (at once), the country's places that come with the app
   (a moment later, also without a connection: only the divisions the person needs), and the live map search (when it
   answers: phone numbers, new places). */
import { useMemo, useSyncExternalStore } from 'react';
import { DIVISIONS, nearestDivision } from '../../data/divisions.js';
import {
  countryPlace, divisionAt, divisionNear, divisionsAt, isCountryId, loadAll, loadAround, loadDivision, loadedCount, loadedPlaces, ownArea, placesWithin,
} from './country.js';
import {
  DEFAULT_AREA, MAX_KM, distanceKm, fetchDivision, fetchMyDivision, fetchNearby, mergePlaces, phoneNumbers, radiusOf, savedInDivision, savedPlaces, savedWithin,
} from './hospitals.js';
import { findPlaces, nameSaid } from './searchNames.js';
import { takesAnybody } from './placeRules.js';

const DHAKA = [23.8103, 90.4125];
const FIRST_FIX_MS = 10000; // how long the list waits for the phone's position before central Dhaka stands in
const MOVED_KM = 0.15; // the list is placed again once the person is this far from where it was placed
const SAME_LIVE_KM = 1; // within this distance the last answer of the live map search is used again
const NEARBY_TIMEOUT_MS = 12000;
const DIVISION_TIMEOUT_MS = 25000;
const HOME_KM = 40; // how far around the person their division is read off the places there
const ROUGH_KM = 2; // a place known by its area only counts as at least this far away: a smaller circle leaves it out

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
  kind: 'all', // 'all', or the one kind of place the person wants to see (placeRules.js KINDS)
  query: '', // a name the person typed: the list then holds the places called so, however far away
  everywhere: 'no', // 'no' | 'loading' | 'done': whether the typed search has fetched the whole country's places
};
let holds = null; // what `places` contains: 'nearby', 'mine' or a division id
let liveNear = null; // the last answer of the live map search for "nearby", and where it was asked from
let watching = null; // the phone's position is followed only while Nearby is open
let firstFix = null;
let controller = null;
const listeners = new Set();

const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
};

/**
 * Fills `places` for one area. `ask()` fetches the part of the country's places the area needs. `listFor(list)` gives
 * everything Veda knows there by itself: with `null` only its own Dhaka hospitals, with that part those plus its
 * places. `fetchLive` asks the live map; with `afterList` it waits for the country's places first, because it needs
 * something `listFor` works out from them.
 * The live search is an extra: once Veda's own places are shown, its failing is not worth a message.
 */
function load(kind, ask, listFor, fetchLive, timeoutMs, afterList = false) {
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
  ask()
    .then((list) => { if (current()) { listed = listFor(list); own = 'ready'; } return list; }, () => { own = 'missing'; return null; })
    .then((list) => { if (!current()) return; publish(); if (afterList) askLive(list); });
}

function loadArea() {
  const { area, location } = state;
  const picked = DIVISIONS.find((d) => d.id === area);
  const inDivision = (division, list) => [...savedInDivision(division), ...(list || [])];
  if (picked) {
    load(picked.id, () => loadDivision(picked.id), (list) => inDivision(picked, list), (signal) => fetchDivision(picked, signal), DIVISION_TIMEOUT_MS);
  } else if (!location) {
    follow();
  } else if (area === 'mine') {
    // Which division this is: a guess from the eight main cities until the places around can say it properly.
    let division = divisionAt(location) || nearestDivision(location);
    set({ myDivisionId: division.id });
    load('mine', async () => {
      division = divisionNear(placesWithin(await loadAround(location), location, HOME_KM), location) || division;
      return loadDivision(division.id);
    }, (list) => {
      if (list) set({ myDivisionId: division.id });
      return inDivision(division, list);
    }, async (signal, list) => {
      if (list) return fetchDivision(division, signal);
      // Without the country's places the map's own boundaries say which division it is.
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
    load('nearby', () => loadAround(location), (list) => [...savedWithin(location, MAX_KM), ...(list ? placesWithin(list, location, MAX_KM) : [])],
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
  if (!placed || distanceKm(state.location, here) > MOVED_KM) arrive(here, false);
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
  // Fetched while the phone is still finding where it is, when it is already known which division will be needed.
  const picked = DIVISIONS.find((d) => d.id === state.area);
  (picked ? loadDivision(picked.id) : state.location ? loadAround(state.location) : Promise.resolve()).catch(() => {});
  follow();
  return unfollow;
}
/** 'all', or one kind of place: the list and the map then show only that kind. */
export function chooseKind(kind) { set({ kind }); }
/** A name to look for ("square", "ad-din", "mirpur"). Empty: the list of the chosen area again. */
export function chooseQuery(query) { if (query !== state.query) set({ query }); }
/** The typed search found too little in the divisions that are here: the other divisions are fetched as well. */
export function searchEverywhere() {
  if (state.everywhere !== 'no') return;
  set({ everywhere: 'loading' });
  loadAll().then(() => set({ everywhere: 'done' }), () => set({ everywhere: 'no' }));
}
/**
 * For a place opened by its address (a saved link, a reload): fetches the file it is in. `near` is where it is said
 * to be and `division` the division its link names, when either is known. The files are fetched one after the other,
 * the likeliest first, and no more once the place is found: on a phone that has none of them yet, all eight at once
 * took 18 seconds. Resolves when there is nothing more to wait for.
 */
export async function findPlace(id, near, division) {
  if (!isCountryId(id) || countryPlace(id)) return;
  const likely = [division, ...(near ? divisionsAt(near) : []), ...(state.location ? divisionsAt(state.location) : [])];
  const order = [...new Set([...likely, ...DIVISIONS.map((d) => d.id)])].filter((key) => DIVISIONS.some((d) => d.id === key));
  for (const key of order) {
    try { await loadDivision(key); } catch { /* not reachable: another file may be kept on the phone */ }
    if (countryPlace(id)) return;
  }
}
export function chooseArea(area) {
  const sameList = radiusOf(area) !== null && holds === 'nearby';
  set({ area });
  if (!sameList) loadArea();
}
export function retryLocation() { follow(true); }
export function retryHospitals() { loadArea(); }

/* Veda's own hospitals with their area, and every place that is on the phone: what a name is looked for among. */
let own = null;
function onPhone() {
  own ||= savedPlaces().map((h) => ({ ...h, ...ownArea(h.id) }));
  return [...own, ...loadedPlaces()];
}
/** Voice: the name of a place or an area in what was said ("মিরপুরের" → "মিরপুর"), or null. `whole`: all that was said has to be the name. */
export const namedPlace = (words, whole = false) => nameSaid(onPhone(), words, { whole });
/**
 * Voice: "মিরপুরের হাসপাতাল", "রংপুর মেডিকেল". The list then holds the places called so, like a name typed into its search. When no
 * place on the phone has the name, the rest of the country is fetched and looked through as well. Resolves with the words the list is
 * searched by, or null when nothing in Bangladesh is called so: the list is then left as it was. When only some of the words are a name
 * on the phone, the country is looked through first too: "সব ঢাকার দেখাচ্ছেন, আমি থাকি চিটাগাং হালিশহরে" is not about Dhaka.
 */
export async function showNamed(words) {
  let name = namedPlace(words, true);
  if (!name && state.everywhere !== 'done') {
    set({ everywhere: 'loading', query: words }); // the page shows what is being looked for meanwhile
    try { await loadAll(); set({ everywhere: 'done' }); } catch { set({ everywhere: 'no' }); }
    if (!namedPlace(words) && state.query === words) set({ query: '' });
  }
  name ||= namedPlace(words);
  if (name) set({ query: name });
  return name;
}

/* The list as it was last shown, so that "another one" on a hospital's page can go on to the next. */
let shownList = [];
export function rememberList(places) { shownList = places; }
/**
 * The place after this one in the list it was opened from; the first when it is not in it; null when there is no other. After a hospital
 * the next hospital, and not the test centre between the two, as long as there is one. `withNumber`: one that can be phoned.
 */
export function placeAfter(id, { withNumber = false } = {}) {
  const at = shownList.findIndex((h) => h.id === id);
  const after = shownList.slice(at + 1);
  const here = shownList[at];
  const alike = here ? after.filter((h) => h.type === here.type && (takesAnybody(h) || !takesAnybody(here))) : [];
  const next = [...alike, ...after].find((h) => !withNumber || phoneNumbers(h).length) || after[0];
  return next && next.id !== id ? next : null;
}

const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

/** The division the person is in, worked out once for each position and each time more of the country's places arrive. */
let home = { location: null, files: -1, division: null };
function homeDivision(location) {
  const files = loadedCount();
  if (home.location !== location || home.files !== files) {
    home = { location, files, division: divisionAt(location) || nearestDivision(location) };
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
  const { places, kind, query, everywhere } = s;
  // A typed name is looked for among every place that is on the phone, not only inside the chosen circle: someone
  // who types "Square Hospital" wants that hospital, 8 km away or not. `places` and `everywhere` are named because
  // more places are on the phone each time one of them changes.
  const named = useMemo(() => {
    const words = query.trim();
    if (words.length < 3) return null;
    return new Map(findPlaces(onPhone(), words).map(({ place, rank }) => [place.id, { place, rank }]));
  }, [query, places, everywhere]); // eslint-disable-line react-hooks/exhaustive-deps
  // The nearest first; for a typed name, first the places that are called just so.
  const rankOf = (h) => named?.get(h.id)?.rank || 0;
  const inReach = useMemo(() => (ready && from
    ? (named ? [...named.values()].map(({ place }) => place) : places)
      // A place known by its area only is measured to a point somewhere in that area: it is never taken to be
      // nearer than a couple of kilometres, and it comes after the places whose distance is known.
      .map((h) => ({ ...h, km: Math.max(distanceKm(from, [h.lat, h.lon]), h.rough ? ROUGH_KM : 0) }))
      .filter((h) => named || radiusKm === null || h.km <= radiusKm)
      .sort((a, b) => (a.rough === b.rough ? rankOf(a) - rankOf(b) || a.km - b.km : a.rough ? 1 : -1))
    : []), [ready, from, places, named, radiusKm]); // eslint-disable-line react-hooks/exhaustive-deps
  // One kind only, when the person asked for that. `total` still says how many places of any kind there are.
  const listed = useMemo(() => (kind === 'all' ? inReach : inReach.filter((h) => (h.type || 'hospital') === kind)), [inReach, kind]);

  return { ...s, radiusKm, division, knowsWhere, ready, listed, total: inReach.length, showDistance: !away, searching: Boolean(named) };
}
