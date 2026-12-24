/* Nearby: hospitals as a list or on the map, one hospital's details, and saved care. */
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useCare } from '../../care/CareContext';
import { toggleFacility } from '../../care/careStore.js';
import { DIVISIONS } from '../../data/divisions.js';
import { countryPlace } from '../../features/nearby/country.js';
import HospitalMap from '../../features/nearby/HospitalMap';
import MapWithList from '../../features/nearby/MapWithList';
import {
  RADII_KM, directionsUrl, freshPlace, phoneNumbers, placeName, savedById, telHref,
} from '../../features/nearby/hospitals.js';
import {
  chooseArea, retryHospitals, retryLocation, showMatching, startHospitals, useHospitals, wantCountry,
} from '../../features/nearby/useHospitals.js';
import { useLang } from '../../i18n/LanguageContext';
import EmergencySheet from '../../ui/EmergencySheet';
import Icon from '../../ui/Icon';
import { Button, Detail, Empty, Loading, Row, Title } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';

function usePlaceText() {
  const { t, bn, num } = useLang();
  const type = (h) => (h.type === 'clinic' ? t('Clinic') : t('Hospital'));
  const distance = (km) => (km < 1
    ? t('{n} m', { n: Math.round(km * 1000) })
    : t('{km} km', { km: num(km, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }));
  const divisionName = (d) => (bn ? `${d.bn} বিভাগ` : `${d.en} division`);
  // A place saved before Bangla names existed still gets its Bangla name from the built-in list.
  const nameOf = (h) => placeName(h.name_bn ? h : { ...h, name_bn: savedById(h.id)?.name_bn }, bn);
  return { type, distance, divisionName, nameOf };
}

/** The rows of the list, apart from the page: a city centre or a whole division has hundreds of them, and they are
    not built again each time something else on the page changes. */
const PlaceRows = memo(function PlaceRows({ places, showDistance, onOpen }) {
  const { type, distance, nameOf } = usePlaceText();
  return (
    <div className="list flush">
      {places.map((h) => (
        <Row key={h.id} bold label={nameOf(h)} sub={showDistance ? `${type(h)} · ${distance(h.km)}` : type(h)} onClick={() => onOpen(h)} />
      ))}
    </div>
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

export function Nearby() {
  const { t, bn, num } = useLang();
  const { divisionName } = usePlaceText();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [choosing, setChoosing] = useState(false);
  const [calling, setCalling] = useState(false);
  const { area, division, radiusKm, ready, listed, location, here, accuracy, status, usingDefault, showDistance } = useHospitals();
  const onMap = params.get('view') !== 'list';
  // A new list is drawn a moment after the rest of the page, in pieces, so a slow phone keeps answering meanwhile.
  const fresh = useMemo(() => ({ places: listed, showDistance }), [listed, showDistance]);
  const drawn = useDeferredValue(fresh);

  useEffect(startHospitals, []);

  // A distance that was measured from a division's main city is not carried along: it is not the person's distance.
  const open = useCallback((place) => navigate(`/nearby/${encodeURIComponent(place.id)}`, { state: { place: showDistance ? place : { ...place, km: undefined } } }), [navigate, showDistance]);
  const show = useCallback((view) => setParams(view === 'list' ? { view } : {}, { replace: true }), [setParams]);
  const pick = (next) => { setChoosing(false); chooseArea(next); };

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
  const count = listed.length > 0 && (
    <span className="label" role="status">
      <span>{listed.length === 1 ? t('1 place') : t('{n} places', { n: listed.length })}</span>
      {status === 'loading' && ` · ${t('Updating…')}`}
      {status === 'failed' && ` · ${t('Live update failed')}`}
    </span>
  );
  const results = (
    <>
      {listed.length > 0 && drawn.places.length > 0 && <PlaceRows places={drawn.places} showDistance={drawn.showDistance} onOpen={open} />}
      {!listed.length && status === 'loading' && <Loading>{t('Finding hospitals…')}</Loading>}
      {!listed.length && status === 'failed' && (
        <div><Empty>{t('Could not load hospitals')}</Empty><Button variant="secondary" icon="refresh" onClick={retryHospitals}>{t('Try again')}</Button></div>
      )}
      {!listed.length && ['done', 'idle'].includes(status) && (
        <Empty>{radiusKm ? t('No hospitals within {n} km', { n: num(radiusKm) }) : t('No hospitals found in this division')}</Empty>
      )}
    </>
  );
  const savedLink = <Button variant="plainlink" icon="bookmark" to="/saved">{t('Saved care')}</Button>;
  // The map carries this credit itself; the list shows the same places without the map.
  const credit = <a className="mutedline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>;

  return (
    <div className={onMap ? 'mapview' : undefined}>
      <h1 className="sr-only">{t('Nearby hospitals')}</h1>
      {topRow}
      {!ready && <Loading>{t('Finding your location…')}</Loading>}
      {ready && onMap && center && (
        <MapWithList
          key={radiusKm ? 'near' : 'division'} center={center} radiusKm={radiusKm} zoom={8}
          places={listed} you={here} accuracy={accuracy} onPick={open} head={<>{count}{locationOff}</>}
        >
          {results}{savedLink}
        </MapWithList>
      )}
      {!onMap && <>{ready && <>{locationOff}{count}{results}</>}{savedLink}{ready && listed.length > 0 && credit}</>}

      {choosing && <AreaSheet area={area} onPick={pick} onClose={() => setChoosing(false)} />}
      {calling && <EmergencySheet onClose={() => setCalling(false)} />}
    </div>
  );
}

export function HospitalDetail() {
  const { id } = useParams();
  const { state } = useLocation();
  const { t } = useLang();
  const { type, distance, divisionName, nameOf } = usePlaceText();
  const { care, change } = useCare();
  const { places, division, here, accuracy, knowsWhere, country } = useHospitals();
  const showToast = useToast();
  const [calling, setCalling] = useState(false);

  // Opened by its address (a saved link, a reload): the place is looked up in the country's list.
  useEffect(() => { wantCountry().catch(() => {}); }, []);

  // The freshest entry gives the name and the position; a copy carried here or saved earlier may still know a phone number.
  const listed = places.find((h) => h.id === id);
  const fresh = listed || savedById(id) || countryPlace(id);
  const copy = state?.place || care.savedFacilities.find((h) => h.id === id);
  const place = freshPlace(fresh, copy, Boolean(savedById(id)));
  if (!place) return ['idle', 'loading'].includes(country) ? <Loading>{t('Loading…')}</Loading> : <Navigate to="/nearby" replace />;

  const saved = care.savedFacilities.some((h) => h.id === place.id);
  const numbers = phoneNumbers(place);
  const where = place.address || place.area || (listed && division ? divisionName(division) : '');
  const toggleSaved = () => {
    const facility = { ...place };
    delete facility.km; // depends on where the person is now
    change(toggleFacility, facility);
    showToast(t('Saved care updated'));
  };

  return (
    <>
      <Title>{nameOf(place)}</Title>
      <div className="mini">{type(place)}{knowsWhere && place.km !== undefined ? ` · ${distance(place.km)}` : ''}</div>
      <div className="sp24" />
      <HospitalMap small center={[place.lat, place.lon]} zoom={15} places={[place]} you={here} accuracy={accuracy} />
      <div className="sp12" />
      {where && <Detail label={t('Location')}>{where}</Detail>}
      <Detail label={t('Phone')}>{numbers[0]?.number || t('Not listed')}</Detail>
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
  const { t } = useLang();
  const { type, nameOf } = usePlaceText();
  const { care } = useCare();
  return (
    <>
      <Title>{t('Saved care')}</Title>
      <p className="section-caption">{t('Facilities')}</p>
      <div className="list">
        {care.savedFacilities.map((h) => (
          <Row key={h.id} bold lead="pin" label={nameOf(h)} sub={type(h)} to={`/nearby/${encodeURIComponent(h.id)}`} state={{ place: h }} />
        ))}
        {!care.savedFacilities.length && <Empty>{t('No saved facilities')}</Empty>}
      </div>
      <p className="section-caption">{t('Doctors')}</p>
      <div className="list">
        {care.savedDoctors.map((d) => (
          <Row key={d.id} bold lead="doctor" label={d.name} sub={d.specialization && t(d.specialization)} to={`/teleconsultation/${encodeURIComponent(d.id)}`} />
        ))}
        {!care.savedDoctors.length && <Empty>{t('No saved doctors')}</Empty>}
      </div>
      <div className="actiongrid">
        <Button variant="" icon="pin" to="/nearby">{t('Find care')}</Button>
        <Button variant="" icon="doctor" to="/teleconsultation">{t('Find doctors')}</Button>
      </div>
    </>
  );
}
