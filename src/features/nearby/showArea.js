import L from 'leaflet';

/** Shows the whole search circle, or centres on a place. The list panel covers the bottom `--peek` pixels. */
export function showArea(map, { center: [lat, lon], radiusKm, zoom, animate = false }) {
  const covered = parseFloat(getComputedStyle(map.getContainer()).getPropertyValue('--peek')) || 0;
  if (radiusKm) {
    map.fitBounds(L.latLng(lat, lon).toBounds(radiusKm * 2000), { paddingTopLeft: [6, 6], paddingBottomRight: [6, covered + 6], animate });
  } else {
    const middle = map.unproject(map.project([lat, lon], zoom).add([0, covered / 2]), zoom);
    map.setView(middle, zoom, { animate });
  }
}
