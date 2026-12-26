import { useEffect, useMemo, useRef, useState } from 'react';
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useLang } from '../../i18n/LanguageContext';
import { distanceKm, groupPins, placeName } from './hospitals.js';
import { KIND_NAMES, markOf } from './kinds.js';
import { coveredBy, showArea } from './showArea.js';

const CIRCLE = { color: '#729f86', weight: 1.4, fillColor: '#5e997c', fillOpacity: 0.1 };
// The person's own position: a blue dot above every pin, as on phone maps, so a hospital pin never hides it.
const HERE = L.divIcon({ className: '', html: '<span class="map-here"></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
const UNSURE = { stroke: false, fillColor: '#1a73e8', fillOpacity: 0.13 }; // how far off the phone says it may be
const PIN_GAP = 27; // pixels; closer pins share one
const CLOSEST_ZOOM = 17; // from here on every place has its own pin, unless another stands on the very spot
const SAME_SPOT = 8; // pixels at that zoom, some nine metres: pins this close lie on top of each other, and only one could be touched
// Each kind of place has its own colour and small picture (veda.css .kind-…), the same as in the list.
// Leaflet builds markers from HTML text. One icon is kept for each look, so a pin is not built again each time
// the map is drawn.
const pins = new Map();
const pin = (kind, inside) => {
  const look = `${kind}:${inside}`;
  if (!pins.has(look)) {
    pins.set(look, L.divIcon({
      className: '',
      html: `<span class="map-pin kind-${kind}">${inside}</span>`,
      iconSize: [28, 28],
      iconAnchor: [14, 30], // the tip of the drop
    }));
  }
  return pins.get(look);
};
const kindPin = (place) => pin(markOf(place.type), '<i></i>');
// Places that share a pin: in their kind's colour when they are all of one kind, in a neutral one when they are mixed.
// A number of four digits or more is written smaller, so it stays inside the pin.
const numberPin = (group, text) => {
  const kind = markOf(group[0].type);
  return pin(group.every((h) => markOf(h.type) === kind) ? kind : 'all', `<b${text.length > 3 ? ' class="long"' : ''}>${text}</b>`);
};
const CROWD = 80; // a longer list (a city centre, a whole division) only gets pins where the map is looking

/** One pin per place; places that would overlap share a pin with their number. Touching it zooms in, or lists the
    places when they stand on one spot (one building, or one point given for several) and no zoom would part them. */
function Pins({ places, onPick, onPickSeveral }) {
  const map = useMap();
  const { t, num, bn } = useLang();
  const look = () => ({ zoom: map.getZoom(), bounds: map.getBounds().pad(0.25) });
  const [view, setView] = useState(look);
  const moved = () => setView(look()); // "moveend" also follows every zoom
  useMapEvents({ moveend: moved, resize: moved });
  const { zoom } = view;
  const bounds = places.length > CROWD ? view.bounds : null;
  const groups = useMemo(() => {
    // A place known by its area only gets no pin: nobody knows where in that area it stands.
    const seen = places.filter((h) => !h.rough && (!bounds || bounds.contains([h.lat, h.lon])));
    return groupPins(seen, (h) => map.project([h.lat, h.lon], zoom), zoom >= CLOSEST_ZOOM ? SAME_SPOT : PIN_GAP);
  }, [map, places, zoom, bounds]);
  return groups.map((group) => {
    const [first] = group;
    if (group.length === 1) {
      // The colour and the picture say what kind of place it is; the pin's name says it in words as well, for
      // somebody who cannot see them (Leaflet reads a pin's name from its title).
      const name = `${placeName(first, bn)} · ${t(KIND_NAMES[markOf(first.type)][0])}`;
      return (
        <Marker
          key={first.id} position={[first.lat, first.lon]} icon={kindPin(first)} title={name} alt={name}
          eventHandlers={onPick ? { click: () => onPick(first) } : undefined}
        />
      );
    }
    const label = t('{n} places', { n: group.length });
    // The places come to lie in the part of the map that shows, not under the list panel at its foot.
    const zoomIn = () => map.fitBounds(group.map((h) => [h.lat, h.lon]), { paddingTopLeft: [36, 36], paddingBottomRight: [36, coveredBy(map) + 36], maxZoom: CLOSEST_ZOOM });
    const spot = map.project([first.lat, first.lon], CLOSEST_ZOOM);
    const onOneSpot = Boolean(onPickSeveral) && group.every((h) => map.project([h.lat, h.lon], CLOSEST_ZOOM).distanceTo(spot) < SAME_SPOT);
    return (
      <Marker
        key={`${first.id}+${group.length}`} position={[first.lat, first.lon]} icon={numberPin(group, num(group.length))}
        title={label} alt={label} eventHandlers={{ click: onOneSpot ? () => onPickSeveral(group) : zoomIn }}
      />
    );
  });
}

let leftView = null; // the big map's last position, for coming back from a hospital's page

function View({ center, radiusKm, zoom, remember, covered }) {
  const map = useMap();
  const [lat, lon] = center;
  const area = `${lat},${lon},${radiusKm}`;
  const framed = useRef(null); // what the map was last set to show, and whether the person has moved it since
  const own = useRef(false); // the map is being moved from here, not by the person
  const latest = useRef(null);
  useEffect(() => { latest.current = { lat, lon, radiusKm, zoom }; });
  /** Shows the area once more as it was framed: the space for the map, or the part of it that is in sight, has changed. */
  const frameAgain = () => {
    const was = framed.current;
    if (!was || was.moved || was.putBack) return;
    own.current = true;
    showArea(map, { center: [latest.current.lat, latest.current.lon], radiusKm: latest.current.radiusKm, zoom: latest.current.zoom });
    own.current = false;
  };
  useMapEvents({
    // A drag, a pinch, a zoom button, a pin that opens up: from then on the map stays where the person put it.
    movestart: () => { if (!own.current && framed.current) framed.current.moved = true; },
    moveend: () => { if (remember) leftView = { area, center: map.getCenter(), zoom: map.getZoom() }; },
  });
  useEffect(() => {
    // The centre moving a little (the phone finding its position more exactly, a short walk) leaves the map where the person has it.
    const was = framed.current;
    const sameArea = was && was.radiusKm === radiusKm && was.zoom === zoom && distanceKm(was.center, [lat, lon]) < (radiusKm ? radiusKm * 0.2 : 1);
    if (sameArea) {
      // The list panel over the map's foot settles at another height once its first rows are there. The picture was
      // centred for the old height, so the person's dot would stand off the middle, and every zoom doubles how far off.
      if (was.covered !== covered) { was.covered = covered; frameAgain(); }
      return;
    }
    const putBack = Boolean(remember && leftView?.area === area);
    own.current = true;
    if (putBack) map.setView(leftView.center, leftView.zoom, { animate: false });
    else showArea(map, { center: [lat, lon], radiusKm, zoom });
    own.current = false;
    framed.current = { center: [lat, lon], radiusKm, zoom, covered, putBack, moved: false };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- frameAgain reads what it needs from refs
  }, [map, lat, lon, radiusKm, zoom, remember, area, covered]);
  // The space for the map changes when the voice bar opens or the phone is turned.
  useEffect(() => {
    const watcher = new ResizeObserver(() => { map.invalidateSize({ pan: false }); frameAgain(); });
    watcher.observe(map.getContainer());
    return () => watcher.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- frameAgain reads what it needs from refs
  }, [map]);
  return null;
}

function Zoom() {
  const map = useMap();
  const { t } = useLang();
  // Buttons inside the map must not also drag or double-click it.
  const guard = (el) => { if (el) L.DomEvent.disableClickPropagation(el); };
  return (
    <div className="mapzoom" ref={guard}>
      <button type="button" aria-label={t('Zoom in')} onClick={() => map.zoomIn()}>+</button>
      <button type="button" aria-label={t('Zoom out')} onClick={() => map.zoomOut()}>−</button>
    </div>
  );
}

function Touches({ onTouched }) {
  useMapEvents({ click: onTouched, dragstart: onTouched });
  return null;
}

/** `small`: on a hospital's own page. `full`: behind the list panel, which brings its own buttons (MapWithList) and
    says how many pixels of the map's foot it covers at rest (`covered`). */
export default function HospitalMap({
  center, radiusKm = null, zoom = 13, places, you, accuracy = null, onPick, onPickSeveral, small = false, full = false, onReady, onTouched, covered = 0,
}) {
  const { t } = useLang();
  return (
    <div className={`map${small ? ' small' : ''}${full ? ' full' : ''}`} role="region" aria-label={t('Hospital map')}>
      <MapContainer ref={onReady} center={center} zoom={zoom} zoomControl={false} attributionControl={false} scrollWheelZoom={full}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {/* Before View: it must already be listening when View sets the first zoom. */}
        <Pins places={places} onPick={onPick} onPickSeveral={onPickSeveral} />
        <View center={center} radiusKm={radiusKm} zoom={zoom} remember={full} covered={covered} />
        {radiusKm && <Circle center={center} radius={radiusKm * 1000} pathOptions={CIRCLE} interactive={false} />}
        {you && accuracy > 30 && <Circle center={you} radius={Math.min(accuracy, 2000)} pathOptions={UNSURE} interactive={false} />}
        {you && <Marker position={you} icon={HERE} interactive={false} keyboard={false} zIndexOffset={5000} title={t('My location')} alt={t('My location')} />}
        {onTouched && <Touches onTouched={onTouched} />}
        {!full && <Zoom />}
      </MapContainer>
      <a className="maplabel" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
    </div>
  );
}
