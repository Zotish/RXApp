import L from 'leaflet';

/** How much of the map's foot lies under the list panel while the panel rests (`--peek`, set by MapWithList). */
export const coveredBy = (map) => parseFloat(getComputedStyle(map.getContainer()).getPropertyValue('--peek')) || 0;

/** Shows the whole search circle, or centres on a place. The list panel covers the bottom `--peek` pixels. */
export function showArea(map, { center: [lat, lon], radiusKm, zoom, animate = false }) {
  const covered = coveredBy(map);
  if (radiusKm) {
    map.fitBounds(L.latLng(lat, lon).toBounds(radiusKm * 2000), { paddingTopLeft: [6, 6], paddingBottomRight: [6, covered + 6], animate });
  } else {
    const middle = map.unproject(map.project([lat, lon], zoom).add([0, covered / 2]), zoom);
    map.setView(middle, zoom, { animate });
  }
}

/**
 * One step in (`steps` 1) or out (-1), around the middle of what is in sight. The map's own middle lies lower, partly
 * under the list panel: zooming around that pushes the person's dot and the pins up and out of the picture.
 * `inSight` is how many pixels of the map show above the panel; without it, the panel is taken to be at rest.
 */
export function zoomBy(map, steps, inSight = map.getSize().y - coveredBy(map)) {
  const zoom = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), map.getZoom() + steps));
  if (zoom === map.getZoom()) return;
  const size = map.getSize();
  map.setZoomAround(L.point(size.x / 2, Math.max(0, Math.min(inSight, size.y)) / 2), zoom);
}
