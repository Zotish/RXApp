import { useState, useEffect, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Phone, Navigation, MapPin, LocateFixed, LoaderCircle, Hospital, Ambulance, RefreshCw } from 'lucide-react';
import { useVoice } from '../../context/VoiceContext';
import bangladeshHospitals from '../../data/bangladeshHospitals';
import {
  DIVISIONS, divisionHospitalQuery, myDivisionQuery, divisionFromTags, nearestDivision,
} from '../../data/divisions';
import FilterMenu from '../../components/FilterMenu/FilterMenu';
import './Nearby.css';

/* Leaflet's default marker images do not resolve under Vite; point them at the CDN copies. */
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const redIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
});

const blueIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
});

const DHAKA = [23.8103, 90.4125];
const RADII_KM = [1, 2, 3, 4, 5];
const DEFAULT_AREA = 'near-5';
const LIVE_TIMEOUT_MS = 12000;
const DIVISION_TIMEOUT_MS = 25000;
const MAX_LISTED = 40;
const MAX_LISTED_DIVISION = 80;
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const CIRCLE_STYLE = { color: '#175c4b', weight: 2, fillColor: '#175c4b', fillOpacity: 0.08 };

function distanceKm([lat1, lon1], [lat2, lon2]) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const telHref = (number) => `tel:${String(number).replace(/[^\d+]/g, '')}`;
const savedEntry = (h) => ({ ...h, id: `bd-${h.id}` });
const radiusOf = (area) => (area.startsWith('near-') ? Number(area.slice(5)) : null);

function savedWithin(center, km) {
  return bangladeshHospitals.filter((h) => distanceKm(center, [h.lat, h.lon]) <= km).map(savedEntry);
}

// The saved list only covers Dhaka city, so "closest division headquarters" places each entry correctly.
function savedInDivision(division) {
  return bangladeshHospitals.filter((h) => nearestDivision([h.lat, h.lon]).id === division.id).map(savedEntry);
}

async function overpass(query, signal) {
  const res = await fetch(`${OVERPASS}?data=${encodeURIComponent(query)}`, { signal });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const data = await res.json();
  return data.elements || [];
}

function toPlaces(elements) {
  return elements
    .filter((el) => el.type !== 'area')
    .map((el) => ({
      id: `osm-${el.id}`,
      name: el.tags?.name || (el.tags?.amenity === 'clinic' ? 'Clinic' : 'Hospital'),
      lat: el.lat ?? el.center?.lat,
      lon: el.lon ?? el.center?.lon,
      phone: el.tags?.phone || el.tags?.['contact:phone'] || null,
      type: el.tags?.amenity === 'clinic' ? 'clinic' : 'hospital',
    }))
    .filter((h) => h.lat && h.lon);
}

async function fetchNearby([lat, lon], radiusM, signal) {
  const around = `(around:${radiusM},${lat},${lon})`;
  return toPlaces(await overpass(`[out:json][timeout:25];(node["amenity"~"hospital|clinic"]${around};way["amenity"~"hospital|clinic"]${around};);out center 60;`, signal));
}

/** Finds the division around a point and its hospitals; falls back to the closest headquarters. */
async function fetchMyDivision(point, signal) {
  const elements = await overpass(myDivisionQuery(point), signal);
  const boundary = elements.find((el) => el.type === 'area');
  const division = boundary ? divisionFromTags(boundary.tags) : null;
  if (division) return { division, places: toPlaces(elements) };
  const guess = nearestDivision(point);
  return { division: guess, places: toPlaces(await overpass(divisionHospitalQuery(guess), signal)) };
}

/** Adds live map results to the saved list, skipping places that are already listed. */
function merge(saved, live) {
  const merged = saved.map((h) => ({ ...h }));
  for (const osm of live) {
    const name = osm.name.toLowerCase();
    const duplicate = merged.find((m) =>
      distanceKm([osm.lat, osm.lon], [m.lat, m.lon]) < 0.5 ||
      m.name.toLowerCase() === name ||
      (name.length > 4 && m.name.toLowerCase().includes(name)));
    if (!duplicate) merged.push(osm);
    else if (!duplicate.phone && osm.phone) duplicate.phone = osm.phone;
  }
  return merged;
}

function Recenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => { map.setView(center, zoom); }, [map, center, zoom]);
  return null;
}

/** Zooms the map so the whole search circle is visible. */
function FitCircle({ center, radiusM }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(L.latLng(center).toBounds(radiusM * 2), { padding: [16, 16] });
  }, [map, center, radiusM]);
  return null;
}

export default function Nearby({ language = 'en' }) {
  const bn = language === 'bn';
  const [view, setView] = useState('list');
  const [area, setArea] = useState(DEFAULT_AREA); // 'near-1'…'near-5', 'mine' or a division id
  const [location, setLocation] = useState(null);
  const [usingDefault, setUsingDefault] = useState(false);
  const [locating, setLocating] = useState(true);
  const [hospitals, setHospitals] = useState([]);
  const [liveStatus, setLiveStatus] = useState('idle'); // idle | loading | done | failed
  const [myDivisionId, setMyDivisionId] = useState(null);
  const controllerRef = useRef(null);
  const areaRef = useRef(DEFAULT_AREA);
  const loadedRef = useRef(null); // what `hospitals` currently holds: 'nearby', 'mine' or a division id
  const { setPageBusy } = useVoice();

  const radiusKm = radiusOf(area);
  const isNearby = radiusKm !== null;
  const division = area === 'mine'
    ? DIVISIONS.find((d) => d.id === myDivisionId) || null
    : DIVISIONS.find((d) => d.id === area) || null;

  /** Shows the saved hospitals at once, then adds live map results when they arrive. */
  const showWithLive = useCallback((kind, saved, fetchLive, timeoutMs) => {
    loadedRef.current = kind;
    setHospitals(saved);
    setLiveStatus('loading');
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    fetchLive(controller.signal)
      .then((live) => {
        if (controllerRef.current !== controller) return;
        setHospitals(merge(saved, live));
        setLiveStatus('done');
      })
      .catch(() => {
        if (controllerRef.current !== controller) return;
        setLiveStatus('failed');
      })
      .finally(() => clearTimeout(timer));
  }, []);

  // Nearby loads everything within 5 km once; the 1–5 km choices just filter it.
  const loadNearby = useCallback((center) => {
    const maxKm = RADII_KM[RADII_KM.length - 1];
    showWithLive('nearby', savedWithin(center, maxKm), (signal) => fetchNearby(center, maxKm * 1000, signal), LIVE_TIMEOUT_MS);
  }, [showWithLive]);

  const loadDivision = useCallback((div) => {
    showWithLive(div.id, savedInDivision(div), (signal) => overpass(divisionHospitalQuery(div), signal).then(toPlaces), DIVISION_TIMEOUT_MS);
  }, [showWithLive]);

  const loadMine = useCallback((center) => {
    const guess = nearestDivision(center);
    setMyDivisionId(guess.id);
    showWithLive('mine', savedInDivision(guess), async (signal) => {
      const { division: found, places } = await fetchMyDivision(center, signal);
      if (controllerRef.current?.signal === signal) setMyDivisionId(found.id);
      return places;
    }, DIVISION_TIMEOUT_MS);
  }, [showWithLive]);

  // Loads whatever the current choice needs for this location.
  const load = useCallback((center, isDefault) => {
    setLocation(center);
    setUsingDefault(isDefault);
    setLocating(false);
    const current = areaRef.current;
    if (radiusOf(current) !== null) loadNearby(center);
    else if (current === 'mine') loadMine(center);
    // A picked division does not depend on where the user is.
  }, [loadNearby, loadMine]);

  const requestPosition = useCallback(() => {
    if (!navigator.geolocation) {
      Promise.resolve().then(() => load(DHAKA, true));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => load([pos.coords.latitude, pos.coords.longitude], false),
      () => load(DHAKA, true),
      { timeout: 10000 },
    );
  }, [load]);

  const changeArea = useCallback((id) => {
    areaRef.current = id;
    setArea(id);
    const div = DIVISIONS.find((d) => d.id === id);
    if (div) { loadDivision(div); return; }
    if (!location) { setLocating(true); requestPosition(); return; }
    if (radiusOf(id) !== null) {
      // Switching between 1–5 km reuses what is already loaded.
      if (loadedRef.current !== 'nearby') loadNearby(location);
    } else if (id === 'mine') {
      loadMine(location);
    }
  }, [loadDivision, loadNearby, loadMine, location, requestPosition]);

  const retryLocation = () => {
    setLocating(true);
    requestPosition();
  };

  const retryList = () => {
    if (area === 'mine' && location) loadMine(location);
    else if (division) loadDivision(division);
    else if (location) loadNearby(location);
  };

  useEffect(() => {
    requestPosition();
    return () => controllerRef.current?.abort();
  }, [requestPosition]);

  const directions = (h) => {
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lon}`, '_blank', 'noopener');
  };

  // Voice: "hospitals in Mirpur", "call", "directions", emergency numbers.
  useEffect(() => {
    const handleHospitalLocation = (e) => {
      const query = e.detail?.location?.toLowerCase();
      if (!query) return;
      const matched = bangladeshHospitals.filter((h) =>
        h.district?.toLowerCase().includes(query) ||
        h.address?.toLowerCase().includes(query) ||
        h.name?.toLowerCase().includes(query));
      if (matched.length > 0) {
        controllerRef.current?.abort();
        areaRef.current = DEFAULT_AREA;
        loadedRef.current = 'nearby';
        setArea(DEFAULT_AREA);
        setHospitals(matched.map(savedEntry));
        setLocation([matched[0].lat, matched[0].lon]);
        setUsingDefault(false);
        setLocating(false);
        setLiveStatus('idle');
      }
    };
    const handleShowAll = () => {
      areaRef.current = DEFAULT_AREA;
      setArea(DEFAULT_AREA);
      setLocating(true);
      requestPosition();
    };
    const handlePageCommand = (e) => {
      const { lower } = e.detail;
      if (!lower) return;
      if (lower.includes('999') || lower.includes('অ্যাম্বুলেন্স') || lower.includes('ambulance') || lower.includes('জরুরি') || lower.includes('emergency')) {
        window.location.href = 'tel:999';
      } else if (lower.includes('কল') || lower.includes('call') || lower.includes('ফোন')) {
        const withPhone = hospitals.find((h) => h.emergency || h.phone);
        if (withPhone) window.location.href = telHref(withPhone.emergency || withPhone.phone);
      } else if (lower.includes('ম্যাপ') || lower.includes('গুগল') || lower.includes('ডিরেকশন') || lower.includes('direction')) {
        if (hospitals.length > 0) directions(hospitals[0]);
      } else if (lower.includes('scroll') || lower.includes('স্ক্রল') || lower.includes('নিচে')) {
        document.querySelector('.nearby-list')?.scrollIntoView({ behavior: 'smooth' });
      }
    };
    window.addEventListener('voice-hospital-location', handleHospitalLocation);
    window.addEventListener('voice-show-all-hospitals', handleShowAll);
    window.addEventListener('voice-page-command', handlePageCommand);
    return () => {
      window.removeEventListener('voice-hospital-location', handleHospitalLocation);
      window.removeEventListener('voice-show-all-hospitals', handleShowAll);
      window.removeEventListener('voice-page-command', handlePageCommand);
      setPageBusy(false);
    };
  }, [hospitals, requestPosition, setPageBusy]);

  // Distances are measured from the user when we know where they are;
  // a picked division without a real location is sorted from its headquarters.
  const haveRealLocation = Boolean(location) && !usingDefault && !locating;
  const pickedDivision = Boolean(division) && area !== 'mine';
  const ready = pickedDivision || (Boolean(location) && !locating);
  const showDistance = !pickedDivision || haveRealLocation;
  const reference = pickedDivision && !haveRealLocation ? division.center : location;
  const listed = reference && ready
    ? hospitals
      .map((h) => ({ ...h, km: distanceKm(reference, [h.lat, h.lon]) }))
      .filter((h) => !isNearby || h.km <= radiusKm)
      .sort((a, b) => a.km - b.km)
      .slice(0, isNearby ? MAX_LISTED : MAX_LISTED_DIVISION)
    : [];
  const mapCenter = isNearby || !division ? location : division.center;
  const mapZoom = isNearby ? 13 : division ? 8 : 10;

  const typeLabel = (type) => (type === 'clinic' ? (bn ? 'ক্লিনিক' : 'Clinic') : (bn ? 'হাসপাতাল' : 'Hospital'));
  const num = (value, digits = 0) => value.toLocaleString(bn ? 'bn-BD' : 'en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const distanceLabel = (km) => (km < 1
    ? `${num(Math.round(km * 1000))} ${bn ? 'মিটার' : 'm'}`
    : `${num(km, 1)} ${bn ? 'কিমি' : 'km'}`);
  const metaLabel = (h) => (showDistance ? `${typeLabel(h.type)} · ${distanceLabel(h.km)}` : typeLabel(h.type));
  const kmLabel = (km) => (bn ? `${num(km)} কিমি` : `${km} km`);
  const divisionName = (d) => (bn ? `${d.bn} বিভাগ` : `${d.en} division`);
  const myDivision = DIVISIONS.find((d) => d.id === myDivisionId);

  const areaOptions = [
    {
      id: 'nearby',
      label: bn ? 'কাছাকাছি' : 'Nearby',
      children: RADII_KM.map((km) => ({
        id: `near-${km}`,
        label: kmLabel(km),
        buttonLabel: bn ? `কাছাকাছি · ${kmLabel(km)}` : `Nearby · ${kmLabel(km)}`,
      })),
    },
    {
      id: 'mine',
      label: myDivision
        ? (bn ? `আমার বিভাগ · ${myDivision.bn}` : `My division · ${myDivision.en}`)
        : (bn ? 'আমার বিভাগ' : 'My division'),
    },
    ...DIVISIONS.map((d) => ({ id: d.id, label: divisionName(d) })),
  ];

  const emptyMessage = isNearby
    ? (bn ? `${kmLabel(radiusKm)}-এর মধ্যে কোনো হাসপাতাল পাওয়া যায়নি` : `No hospitals within ${kmLabel(radiusKm)}`)
    : (bn ? 'এই বিভাগে কোনো হাসপাতাল পাওয়া যায়নি' : 'No hospitals found in this division');

  return (
    <main className="nearby-page" id="nearby-page">
      <div className="nearby-container">
        {/* Same layout as the other pages: small label on the left, the filter on the right. */}
        <h1 className="sr-only">{bn ? 'কাছের হাসপাতাল' : 'Nearby hospitals'}</h1>
        <div className="list-head nearby-bar">
          <FilterMenu
            id="hospital-area-filter"
            label={bn ? 'এলাকা বেছে নিন' : 'Choose area'}
            value={area}
            defaultValue={DEFAULT_AREA}
            options={areaOptions}
            onChange={changeArea}
          />
          <div className="veda-view-switch" role="group" aria-label={bn ? 'হাসপাতাল দেখুন' : 'Hospital view'}>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>{bn ? 'তালিকা' : 'List'}</button>
            <button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')}>{bn ? 'ম্যাপ' : 'Map'}</button>
          </div>
        </div>

        {!pickedDivision && usingDefault && !locating && (
          <div className="notice notice-warning nearby-notice anim-drop" role="status">
            <MapPin size={18} aria-hidden="true" />
            <p>{bn ? 'অবস্থান পাওয়া যায়নি — ঢাকা দেখানো হচ্ছে' : 'Location unavailable — showing Dhaka'}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={retryLocation}>
              <LocateFixed size={15} aria-hidden="true" /> {bn ? 'আবার চেষ্টা' : 'Try again'}
            </button>
          </div>
        )}

        {view === 'list' && !ready && <div className="nearby-loading" role="status"><LoaderCircle size={18} className="nearby-spin" aria-hidden="true" /> {bn ? 'আপনার অবস্থান খোঁজা হচ্ছে…' : 'Finding your location…'}</div>}
        {view === 'map' && <div className="nearby-map" id="hospital-map">
          {ready && mapCenter ? (
            <MapContainer center={mapCenter} zoom={mapZoom} className="nearby-leaflet" scrollWheelZoom={false}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {isNearby ? (
                <>
                  <Circle center={location} radius={radiusKm * 1000} pathOptions={CIRCLE_STYLE} />
                  <FitCircle center={location} radiusM={radiusKm * 1000} />
                </>
              ) : (
                <Recenter center={mapCenter} zoom={mapZoom} />
              )}
              {haveRealLocation && (
                <Marker position={location} icon={blueIcon}>
                  <Popup>{bn ? 'আপনি এখানে' : 'You are here'}</Popup>
                </Marker>
              )}
              {listed.map((h) => (
                <Marker key={h.id} position={[h.lat, h.lon]} icon={redIcon}>
                  <Popup>
                    <div className="nearby-popup">
                      <strong>{h.name}</strong>
                      <span>{metaLabel(h)}</span>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => directions(h)}>
                        {bn ? 'দিকনির্দেশনা' : 'Directions'}
                      </button>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          ) : (
            <div className="nearby-map-placeholder" role="status">
              <LoaderCircle size={20} className="nearby-spin" aria-hidden="true" />
              {bn ? 'আপনার অবস্থান খোঁজা হচ্ছে…' : 'Finding your location…'}
            </div>
          )}
        </div>}

        {ready && (
          <section aria-labelledby="nearby-list-title">
            <div className="nearby-list-head">
              <h2 id="nearby-list-title">
                {bn ? `${num(listed.length)}টি জায়গা` : `${listed.length} ${listed.length === 1 ? 'place' : 'places'}`}
              </h2>
              {liveStatus === 'loading' && listed.length > 0 && (
                <span className="nearby-live">
                  <LoaderCircle size={14} className="nearby-spin" aria-hidden="true" />
                  {bn ? 'আপডেট হচ্ছে…' : 'Updating…'}
                </span>
              )}
            </div>

            {listed.length > 0 ? (
              <ul className="nearby-list stagger" key={area}>
                {listed.map((h) => {
                  const callNumber = h.emergency || h.phone;
                  return (
                    <li key={h.id} className="nearby-row">
                      <span className="nearby-row-icon"><Hospital size={20} aria-hidden="true" /></span>
                      <div className="nearby-row-text">
                        <span className="nearby-row-name">{h.name}</span>
                        <span className="nearby-row-meta">{metaLabel(h)}</span>
                      </div>
                      <div className="nearby-row-actions">
                        {callNumber && (
                          <a className="btn btn-secondary btn-sm" href={telHref(callNumber)}>
                            <Phone size={15} aria-hidden="true" /> {bn ? 'কল' : 'Call'}
                          </a>
                        )}
                        {h.ambulance && (
                          <a className="btn btn-secondary btn-sm" href={telHref(h.ambulance)}>
                            <Ambulance size={15} aria-hidden="true" /> {bn ? 'অ্যাম্বুলেন্স' : 'Ambulance'}
                          </a>
                        )}
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => directions(h)}>
                          <Navigation size={15} aria-hidden="true" /> {bn ? 'পথ দেখুন' : 'Directions'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : liveStatus === 'loading' ? (
              <div className="nearby-loading" role="status">
                <LoaderCircle size={18} className="nearby-spin" aria-hidden="true" />
                {bn ? 'হাসপাতাল খোঁজা হচ্ছে…' : 'Finding hospitals…'}
              </div>
            ) : liveStatus === 'failed' ? (
              <div className="empty-state" role="alert">
                <h3>{bn ? 'হাসপাতালের তালিকা লোড হয়নি' : 'Could not load hospitals'}</h3>
                <button type="button" className="btn btn-secondary" onClick={retryList}>
                  <RefreshCw size={16} aria-hidden="true" /> {bn ? 'আবার চেষ্টা' : 'Try again'}
                </button>
              </div>
            ) : (
              <div className="empty-state">
                <h3>{emptyMessage}</h3>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
