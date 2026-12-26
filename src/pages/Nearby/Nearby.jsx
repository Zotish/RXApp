/* Nearby: hospitals, clinics and other places of care as a list or on the map, one place's details, and saved care. */
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import { toggleFacility } from '../../care/careStore.js';
import { DIVISIONS } from '../../data/divisions.js';
import { specialityOf } from '../../features/doctors/doctorTypes.js';
import { countryPlace, ownArea } from '../../features/nearby/country.js';
import HospitalMap from '../../features/nearby/HospitalMap';
import MapWithList from '../../features/nearby/MapWithList';
import {
  RADII_KM, directionsUrl, freshPlace, phoneNumbers, placeName, savedById, telHref,
} from '../../features/nearby/hospitals.js';
import KindMark from '../../features/nearby/KindMark';
import { KIND_NAMES, markOf } from '../../features/nearby/kinds.js';
import { KINDS } from '../../features/nearby/placeRules.js';
import {
  chooseArea, chooseKind, chooseQuery, findPlace, retryHospitals, retryLocation, searchEverywhere, showMatching, startHospitals, useHospitals,
} from '../../features/nearby/useHospitals.js';
import { useLang } from '../../i18n/LanguageContext';
import EmergencySheet from '../../ui/EmergencySheet';
import Icon from '../../ui/Icon';
import { Button, Detail, Empty, FilterButton, Loading, Row, SearchBar, Title } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';

/** A place's own page. The address names the division its file is in, so a link sent to somebody opens without
    looking through the whole country (useHospitals findPlace). */
const placePath = (place) => `/nearby/${encodeURIComponent(place.id)}${place.division ? `?in=${encodeURIComponent(place.division)}` : ''}`;

function usePlaceText() {
  const { t, bn, num } = useLang();
  const type = (h) => t(KIND_NAMES[markOf(h.type)][0]);
  const exact = (km) => (km < 1
    ? t('{n} m', { n: Math.round(km * 1000) })
    : t('{km} km', { km: num(km, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }));
  // A place whose position nobody has checked against the map is "about" that far.
  const distance = (km, unsure = false) => (unsure ? t('about {distance}', { distance: exact(km) }) : exact(km));
  const divisionName = (d) => (bn ? `${d.bn} বিভাগ` : `${d.en} division`);
  // A place saved before Bangla names existed still gets its Bangla name from the built-in list.
  const nameOf = (h) => placeName(h.name_bn ? h : { ...h, name_bn: savedById(h.id)?.name_bn }, bn);
  // "Bahagili, Kishoreganj, Nilphamari", in Bangla where the names are known in Bangla. One of Veda's own hospitals
  // carries no area; the country's files know where it stands.
  const areaOf = (h) => { const known = h.area ? h : ownArea(h.id); return (bn && known?.area_bn) || known?.area || ''; };
  return { type, distance, divisionName, nameOf, areaOf };
}

const ROWS_AT_ONCE = 300; // a whole division has thousands of places: more rows than a phone should hold at once
/** The rows of the list, apart from the page: a city centre or a whole division has hundreds of them, and they are
    not built again each time something else on the page changes. The nearest come first; the rest on request. */
const PlaceRows = memo(function PlaceRows({ places, showDistance, onOpen }) {
  const { t } = useLang();
  const { type, distance, nameOf, areaOf } = usePlaceText();
  const [limit, setLimit] = useState(ROWS_AT_ONCE);
  const shown = places.slice(0, limit);
  // The places known by their area only come last (useHospitals sorts them so), under a line that says what they are.
  const known = shown.findIndex((h) => h.rough);
  const row = (h) => (
    <Row key={h.id} bold mark={<KindMark kind={h.type} />} label={nameOf(h)} sub={showDistance ? `${type(h)} · ${h.rough ? t('in {place}', { place: areaOf(h) }) : distance(h.km, h.unsure)}` : type(h)} onClick={() => onOpen(h)} />
  );
  return (
    <>
      {known !== 0 && <div className="list flush">{(known < 0 ? shown : shown.slice(0, known)).map(row)}</div>}
      {known >= 0 && (
        <>
          <p className="mutedline listnote">{t('Also in this area. Veda does not know exactly where.')}</p>
          <div className="list flush">{shown.slice(known).map(row)}</div>
        </>
      )}
      {places.length > limit && <Button variant="secondary" onClick={() => setLimit(limit + ROWS_AT_ONCE)}>{t('Show more places')}</Button>}
    </>
  );
});

function AreaSheet({ area, onPick, onClose }) {
  const { t } = useLang();
  const { divisionName } = usePlaceText();
  return (
    <Sheet title={t('Choose area')} onClose={onClose}>
      <span className="label">{t('Nearby radius')}</span>
      <div className="slotgrid five">
        {RADII_KM.map((km) => (
          <button key={km} type="button" className={area === `near-${km}` ? 'active' : undefined} aria-pressed={area === `near-${km}`} onClick={() => onPick(`near-${km}`)}>
            {t('{n} km', { n: km })}
          </button>
        ))}
      </div>
      <div className="list">
        <Row label={t('My division')} tail={area === 'mine' ? 'check' : 'chev'} onClick={() => onPick('mine')} />
        {DIVISIONS.map((d) => <Row key={d.id} label={divisionName(d)} tail={area === d.id ? 'check' : ''} onClick={() => onPick(d.id)} />)}
      </div>
    </Sheet>
  );
}

/** The places behind one pin of the map: they stand on one spot, so the map cannot show them apart. */
function SpotSheet({ places, showDistance, onOpen, onClose }) {
  const { t } = useLang();
  const { type, distance, nameOf } = usePlaceText();
  return (
    <Sheet title={t('{n} places here', { n: places.length })} onClose={onClose}>
      <div className="list">
        {places.map((h) => (
          <Row key={h.id} bold mark={<KindMark kind={h.type} />} label={nameOf(h)} sub={showDistance ? `${type(h)} · ${distance(h.km, h.unsure)}` : type(h)} onClick={() => onOpen(h)} />
        ))}
      </div>
    </Sheet>
  );
}

function KindSheet({ kind, onPick, onClose }) {
  const { t } = useLang();
  return (
    <Sheet title={t('Kind of place')} onClose={onClose}>
      <div className="list">
        <Row mark={<KindMark kind="all" />} label={t('All places')} tail={kind === 'all' ? 'check' : ''} onClick={() => onPick('all')} />
        {KINDS.map((k) => <Row key={k} mark={<KindMark kind={k} />} label={t(KIND_NAMES[k][1])} tail={kind === k ? 'check' : ''} onClick={() => onPick(k)} />)}
      </div>
    </Sheet>
  );
}

export function Nearby() {
  const { t, bn, num } = useLang();
  const { divisionName } = usePlaceText();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [choosing, setChoosing] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [calling, setCalling] = useState(false);
  const [onSpot, setOnSpot] = useState(null); // the places behind one pin of the map, while their list is open
  const { area, kind, division, radiusKm, ready, listed, total, location, here, accuracy, status, usingDefault, showDistance, query, searching, everywhere } = useHospitals();
  const onMap = params.get('view') !== 'list';
  // A name typed into the list's search. The list follows a moment after the typing stops, not at every letter.
  const [typed, setTyped] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => chooseQuery(typed), 250);
    return () => clearTimeout(timer);
  }, [typed]);
  // A new list is drawn a moment after the rest of the page, in pieces, so a slow phone keeps answering meanwhile.
  const fresh = useMemo(() => ({ places: listed, showDistance }), [listed, showDistance]);
  const drawn = useDeferredValue(fresh);

  useEffect(startHospitals, []);

  // A distance that was measured from a division's main city is not carried along: it is not the person's distance.
  const open = useCallback((place) => navigate(placePath(place), { state: { place: showDistance ? place : { ...place, km: undefined } } }), [navigate, showDistance]);
  const show = useCallback((view) => setParams(view === 'list' ? { view } : {}, { replace: true }), [setParams]);
  const pick = (next) => { setChoosing(false); chooseArea(next); };
  const pickKind = (next) => { setFiltering(false); chooseKind(next); };

  // Voice: "hospitals in Mirpur", "my location", "call", "map", "list", "999".
  useEffect(() => {
    const onPlace = (e) => {
      const said = (e.detail?.location || '').toLowerCase();
      const spoken = DIVISIONS.find((d) => [d.bn, ...d.names].some((name) => said.includes(name.toLowerCase())));
      if (spoken) chooseArea(spoken.id);
      else if (said) showMatching(said);
    };
    const onAll = () => { chooseArea('near-5'); retryLocation(); };
    const onCommand = (e) => {
      const said = e.detail?.lower || '';
      const has = (...words) => words.some((w) => said.includes(w));
      if (has('999', '৯৯৯', 'অ্যাম্বুলেন্স', 'ambulance', 'জরুরি', 'emergency')) setCalling(true);
      else if (has('কল', 'call', 'ফোন', 'ডিরেকশন', 'direction') && listed[0]) open(listed[0]);
      else if (has('ম্যাপ', 'মানচিত্র', 'map')) show('map');
      else if (has('তালিকা', 'লিস্ট', 'list')) show('list');
    };
    window.addEventListener('voice-hospital-location', onPlace);
    window.addEventListener('voice-show-all-hospitals', onAll);
    window.addEventListener('voice-page-command', onCommand);
    return () => {
      window.removeEventListener('voice-hospital-location', onPlace);
      window.removeEventListener('voice-show-all-hospitals', onAll);
      window.removeEventListener('voice-page-command', onCommand);
    };
  }, [listed, open, show]);

  const picked = DIVISIONS.some((d) => d.id === area);
  const areaLabel = radiusKm
    ? t('Nearby · {n} km', { n: radiusKm })
    : area === 'mine'
      ? (division ? `${t('My division')} · ${bn ? division.bn : division.en}` : t('My division'))
      : divisionName(division);
  const center = radiusKm || !division ? location : division.center;

  const topRow = (
    <div className="inlinebar">
      <button type="button" className="quietselect" aria-haspopup="dialog" onClick={() => setChoosing(true)}>
        <Icon name="pin" size={17} />{areaLabel}<Icon name="down" size={15} />
      </button>
      <div className="segment" role="group" aria-label={t('Hospital view')}>
        <button type="button" className={onMap ? undefined : 'active'} aria-pressed={!onMap} onClick={() => show('list')}>{t('List')}</button>
        <button type="button" className={onMap ? 'active' : undefined} aria-pressed={onMap} onClick={() => show('map')}>{t('Map')}</button>
      </div>
    </div>
  );
  const locationOff = !picked && usingDefault && (
    <p className="mutedline">
      {t('Location is off, so central Dhaka is shown.')}{' '}
      <button type="button" className="inline-link" onClick={retryLocation}>{t('Try again')}</button>
    </p>
  );
  // The filter stays in sight when the chosen kind has no place here, so the person can choose another.
  const count = total > 0 && (
    <div className="countrow">
      <span className="label" role="status">
        <span>{listed.length === 1 ? t('1 place') : t('{n} places', { n: listed.length })}</span>
        {searching && onMap && ` · “${query.trim()}”`}
        {status === 'loading' && ` · ${t('Updating…')}`}
        {status === 'failed' && ` · ${t('Live update failed')}`}
      </span>
      <FilterButton name={t('Kind of place')} label={kind === 'all' ? t('All') : t(KIND_NAMES[kind][1])} onClick={() => setFiltering(true)} />
    </div>
  );
  const results = (
    <>
      {listed.length > 0 && drawn.places.length > 0 && <PlaceRows key={`${area}:${kind}:${searching ? query.trim() : ''}`} places={drawn.places} showDistance={drawn.showDistance} onOpen={open} />}
      {/* A typed name that nothing on the phone has: the rest of the country can be looked through as well. */}
      {!total && searching && everywhere === 'loading' && <Loading>{t('Searching…')}</Loading>}
      {!total && searching && everywhere !== 'loading' && (
        <div>
          <Empty>{everywhere === 'done' ? t('No place with this name in Bangladesh') : t('No place with this name near you')}</Empty>
          {everywhere === 'no' && <Button variant="secondary" icon="search" onClick={searchEverywhere}>{t('Search all of Bangladesh')}</Button>}
        </div>
      )}
      {!total && !searching && status === 'loading' && <Loading>{t('Finding hospitals…')}</Loading>}
      {!total && !searching && status === 'failed' && (
        <div><Empty>{t('Could not load hospitals')}</Empty><Button variant="secondary" icon="refresh" onClick={retryHospitals}>{t('Try again')}</Button></div>
      )}
      {!total && !searching && ['done', 'idle'].includes(status) && (
        <Empty>{radiusKm ? t('No hospitals within {n} km', { n: num(radiusKm) }) : t('No hospitals found in this division')}</Empty>
      )}
      {!listed.length && total > 0 && (
        <div><Empty>{t('No place of this kind here')}</Empty><Button variant="secondary" onClick={() => chooseKind('all')}>{t('Show all places')}</Button></div>
      )}
    </>
  );
  const savedLink = <Button variant="plainlink" icon="bookmark" to="/saved">{t('Saved care')}</Button>;
  // Where the places come from. The map carries the first credit itself; the list shows the same places without the map.
  const credit = listed.length > 0 && (
    <p className="mutedline credit">
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
      {' · '}
      <a href="https://hrm.dghs.gov.bd/public/facility-registry" target="_blank" rel="noopener noreferrer">DGHS Facility Registry</a>
      {' · '}
      <a href="https://overturemaps.org" target="_blank" rel="noopener noreferrer">Overture Maps</a>
    </p>
  );

  return (
    <div className={onMap ? 'mapview' : undefined}>
      <h1 className="sr-only">{t('Nearby hospitals')}</h1>
      {topRow}
      {!ready && <Loading>{t('Finding your location…')}</Loading>}
      {ready && onMap && center && (
        <MapWithList
          key={radiusKm ? 'near' : 'division'} center={center} radiusKm={radiusKm} zoom={8}
          places={listed} you={here} accuracy={accuracy} onPick={open} onPickSeveral={setOnSpot} head={<>{count}{locationOff}</>}
        >
          {results}{savedLink}{credit}
        </MapWithList>
      )}
      {!onMap && <>{ready && <><SearchBar label={t('Search by name')} value={typed} onChange={setTyped} />{locationOff}{count}{results}</>}{savedLink}{ready && credit}</>}

      {choosing && <AreaSheet area={area} onPick={pick} onClose={() => setChoosing(false)} />}
      {filtering && <KindSheet kind={kind} onPick={pickKind} onClose={() => setFiltering(false)} />}
      {onSpot && <SpotSheet places={onSpot} showDistance={showDistance} onOpen={open} onClose={() => setOnSpot(null)} />}
      {calling && <EmergencySheet onClose={() => setCalling(false)} />}
    </div>
  );
}

export function HospitalDetail() {
  const { id } = useParams();
  const { state } = useLocation();
  const { t } = useLang();
  const { type, distance, divisionName, nameOf, areaOf } = usePlaceText();
  const [params] = useSearchParams();
  const { care, change } = useCare();
  const { places, division, here, accuracy, knowsWhere } = useHospitals();
  const showToast = useToast();
  const [calling, setCalling] = useState(false);
  const [looked, setLooked] = useState(null); // the id whose file has been looked for

  // The freshest entry gives the name and the position; a copy carried here or saved earlier may still know a phone number.
  const listed = places.find((h) => h.id === id);
  const fresh = listed || savedById(id) || countryPlace(id);
  const copy = state?.place || care.savedFacilities.find((h) => h.id === id);
  const place = freshPlace(fresh, copy, Boolean(savedById(id)));

  // Opened by its address (a saved link, a reload): the place is looked up in the country's files, first where the
  // copy says it is, or in the division the link names ("?in=dhaka").
  const [nearLat, nearLon] = copy ? [copy.lat, copy.lon] : [];
  const linkedIn = params.get('in');
  useEffect(() => {
    let here = true;
    findPlace(id, nearLat ? [nearLat, nearLon] : null, linkedIn).then(() => { if (here) setLooked(id); });
    return () => { here = false; };
  }, [id, nearLat, nearLon, linkedIn]);
  if (!place) return looked === id ? <Navigate to="/nearby" replace /> : <Loading>{t('Loading…')}</Loading>;

  const saved = care.savedFacilities.some((h) => h.id === place.id);
  const numbers = phoneNumbers(place);
  const where = place.address || areaOf(place) || (listed && division ? divisionName(division) : '');
  // What comes from a list as it stands there, unchecked by anybody here, so the person knows to make sure first:
  // the government's list as each facility typed it in, and Overture's list of places, where a pin may be off or
  // the place gone.
  const fromRegistry = numbers.length > 0 && place.phoneFrom === 'registry';
  const fromOverture = numbers.length > 0 && place.phoneFrom === 'overture';
  let unchecked = '';
  if (place.rough) unchecked = t('Veda only knows that this place is in {place}, not where in it. Search for it on the map, or call first.', { place: areaOf(place) });
  else if (place.source === 'overture') {
    unchecked = numbers.length > 0
      ? t('The position is from Overture Maps, an open list of places. Veda has not checked it, so call before you go.')
      : t('The position is from Overture Maps, an open list of places. Veda has not checked it, so ask before you go.');
  } else if (place.unsure) {
    unchecked = fromRegistry
      ? t("The position and the number are from the government's list of health facilities. Veda has not checked them, so call before you go.")
      : t("The position is from the government's list of health facilities. Veda has not checked it, so ask before you go.");
  } else if (fromRegistry) unchecked = t("The number is from the government's list of health facilities. Veda has not checked it.");
  else if (fromOverture) unchecked = t('The number is from Overture Maps, an open list of places. Veda has not checked it.');
  const toggleSaved = () => {
    const facility = { ...place };
    delete facility.km; // depends on where the person is now
    change(toggleFacility, facility);
    showToast(t('Saved care updated'));
  };

  return (
    <>
      <Title>{nameOf(place)}</Title>
      <div className="mini">{type(place)}{knowsWhere && place.km !== undefined && !place.rough ? ` · ${distance(place.km, place.unsure)}` : ''}</div>
      <div className="sp24" />
      {!place.rough && <HospitalMap small center={[place.lat, place.lon]} zoom={15} places={[place]} you={here} accuracy={accuracy} />}
      {!place.rough && <div className="sp12" />}
      {where && <Detail label={t('Location')}>{where}</Detail>}
      <Detail label={t('Phone')}>{numbers[0]?.number || t('Not listed')}</Detail>
      {unchecked && <p className="mutedline">{unchecked}</p>}
      <div className="sp18" />
      <div className="actiongrid">
        <Button variant="" icon="phone" disabled={!numbers.length} onClick={() => setCalling(true)}>{t('Call')}</Button>
        <Button variant="" icon="directions" href={directionsUrl(place)} target="_blank" rel="noopener noreferrer">{t('Directions')}</Button>
      </div>
      <div className="sp12" />
      <Button variant="secondary" icon="bookmark" aria-pressed={saved} onClick={toggleSaved}>{saved ? t('Remove from saved') : t('Save facility')}</Button>

      {calling && (
        <Sheet title={t('Call facility')} onClose={() => setCalling(false)}>
          {numbers.map(({ label, number }) => (
            <Row key={label} bold lead="phone" label={t(label)} sub={number} href={telHref(number)} />
          ))}
        </Sheet>
      )}
    </>
  );
}

export function SavedCare() {
  const { t, language } = useLang();
  const { type, nameOf } = usePlaceText();
  const { care } = useCare();
  return (
    <>
      <Title>{t('Saved care')}</Title>
      <p className="section-caption">{t('Facilities')}</p>
      <div className="list">
        {care.savedFacilities.map((h) => (
          <Row key={h.id} bold mark={<KindMark kind={h.type} />} label={nameOf(h)} sub={type(h)} to={placePath(h)} state={{ place: h }} />
        ))}
        {!care.savedFacilities.length && <Empty>{t('No saved facilities')}</Empty>}
      </div>
      <p className="section-caption">{t('Doctors')}</p>
      <div className="list">
        {care.savedDoctors.map((d) => (
          <Row key={d.id} bold lead="doctor" label={d.name} sub={specialityOf(d, language, d.specialization && t(d.specialization))} to={`/teleconsultation/${encodeURIComponent(d.id)}`} />
        ))}
        {!care.savedDoctors.length && <Empty>{t('No saved doctors')}</Empty>}
      </div>
      <div className="actiongrid">
        <Button variant="" icon="pin" to="/nearby">{t('Find care')}</Button>
        <Button variant="" icon="doctor" to="/teleconsultation">{t('Find doctors')}</Button>
      </div>
      <p className="mutedline">{t('Saved on this device only.')}</p>
    </>
  );
}
