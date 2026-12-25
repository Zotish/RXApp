import { useEffect, useMemo, useRef, useState } from 'react';
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useLang } from '../../i18n/LanguageContext';
import { distanceKm, groupPins, placeName } from './hospitals.js';
import { showArea } from './showArea.js';

const CIRCLE = { color: '#729f86', weight: 1.4, fillColor: '#5e997c', fillOpacity: 0.1 };
// The person's own position: a blue dot above every pin, as on phone maps, so a hospital pin never hides it.
const HERE = L.divIcon({ className: '', html: '<span class="map-here"></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
const UNSURE = { stroke: false, fillColor: '#1a73e8', fillOpacity: 0.13 }; // how far off the phone says it may be
const PIN_GAP = 27; // pixels; closer pins share one
const CLOSEST_ZOOM = 17; // from here on every place has its own pin
// Leaflet builds markers from HTML text, so the first-aid icon is written out here.
const ICON = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M12 11v6m-3-3h6"/></svg>';
const pin = (inside) => L.divIcon({
  className: '',
  html: `<span class="map-pin">${inside}</span>`,
  iconSize: [28, 28],
  iconAnchor: [14, 30], // the tip of the drop
});
const PIN = pin(ICON);
const numberPins = new Map(); // one icon for each number, so a pin is not built again each time the map is drawn
const numberPin = (text) => numberPins.get(text) || numberPins.set(text, pin(`<b>${text}</b>`)).get(text);
const CROWD = 80; // a longer list (a city centre, a whole division) only gets pins where the map is looking

/** One pin per place; places that would overlap share a pin with their number, which zooms in. */
function Pins({ places, onPick }) {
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
    return groupPins(seen, (h) => map.project([h.lat, h.lon], zoom), zoom >= CLOSEST_ZOOM ? 0 : PIN_GAP);
  }, [map, places, zoom, bounds]);
  return groups.map((group) => {
    const [first] = group;
    if (group.length === 1) {
      return (
        <Marker
          key={first.id} position={[first.lat, first.lon]} icon={PIN} title={placeName(first, bn)} alt={placeName(first, bn)}
          eventHandlers={onPick ? { click: () => onPick(first) } : undefined}
        />
      );
    }
    const label = t('{n} places', { n: group.length });
    const zoomIn = () => map.fitBounds(group.map((h) => [h.lat, h.lon]), { padding: [36, 36], maxZoom: CLOSEST_ZOOM });
    return (
      <Marker
        key={`${first.id}+${group.length}`} position={[first.lat, first.lon]} icon={numberPin(num(group.length))}
        title={label} alt={label} eventHandlers={{ click: zoomIn }}
      />
    );
  });
}

let leftView = null; // the big map's last position, for coming back from a hospital's page

function View({ center, radiusKm, zoom, remember }) {
  const map = useMap();
  const [lat, lon] = center;
  const area = `${lat},${lon},${radiusKm}`;
  const framed = useRef(null); // what the map was last set to show
  useMapEvents({ moveend: () => { if (remember) leftView = { area, center: map.getCenter(), zoom: map.getZoom() }; } });
  useEffect(() => {
    // The centre moving a little (the phone finding its position more exactly, a short walk) leaves the map where the person has it.
    const was = framed.current;
    if (was && was.radiusKm === radiusKm && was.zoom === zoom && distanceKm(was.center, [lat, lon]) < (radiusKm ? radiusKm * 0.2 : 1)) return;
    framed.current = { center: [lat, lon], radiusKm, zoom };
    if (remember && leftView?.area === area) map.setView(leftView.center, leftView.zoom, { animate: false });
    else showArea(map, { center: [lat, lon], radiusKm, zoom });
  }, [map, lat, lon, radiusKm, zoom, remember, area]);
  // The space for the map changes when the voice bar opens or the phone is turned.
  useEffect(() => {
    const watcher = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    watcher.observe(map.getContainer());
    return () => watcher.disconnect();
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

/** `small`: on a hospital's own page. `full`: behind the list panel, which brings its own buttons (MapWithList). */
export default function HospitalMap({
  center, radiusKm = null, zoom = 13, places, you, accuracy = null, onPick, small = false, full = false, onReady, onTouched,
}) {
  const { t } = useLang();
  return (
    <div className={`map${small ? ' small' : ''}${full ? ' full' : ''}`} role="region" aria-label={t('Hospital map')}>
      <MapContainer ref={onReady} center={center} zoom={zoom} zoomControl={false} attributionControl={false} scrollWheelZoom={full}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {/* Before View: it must already be listening when View sets the first zoom. */}
        <Pins places={places} onPick={onPick} />
        <View center={center} radiusKm={radiusKm} zoom={zoom} remember={full} />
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
