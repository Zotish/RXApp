/* Bangladesh's eight divisions, for the Hospitals page filter.
   iso: ISO 3166-2 code, used to find the division's boundary in OpenStreetMap.
   names: English names OpenStreetMap may use ("<name> Division"), as a fallback.
   center: the division headquarters city, where the map opens. */
export const DIVISIONS = [
  { id: 'dhaka', en: 'Dhaka', bn: 'ঢাকা', iso: 'BD-C', names: ['Dhaka'], center: [23.8103, 90.4125] },
  { id: 'chattogram', en: 'Chattogram', bn: 'চট্টগ্রাম', iso: 'BD-B', names: ['Chattogram', 'Chittagong'], center: [22.3569, 91.7832] },
  { id: 'rajshahi', en: 'Rajshahi', bn: 'রাজশাহী', iso: 'BD-E', names: ['Rajshahi'], center: [24.3745, 88.6042] },
  { id: 'khulna', en: 'Khulna', bn: 'খুলনা', iso: 'BD-D', names: ['Khulna'], center: [22.8456, 89.5403] },
  { id: 'barishal', en: 'Barishal', bn: 'বরিশাল', iso: 'BD-A', names: ['Barishal', 'Barisal'], center: [22.701, 90.3535] },
  { id: 'sylhet', en: 'Sylhet', bn: 'সিলেট', iso: 'BD-G', names: ['Sylhet'], center: [24.8949, 91.8687] },
  { id: 'rangpur', en: 'Rangpur', bn: 'রংপুর', iso: 'BD-F', names: ['Rangpur'], center: [25.7439, 89.2752] },
  { id: 'mymensingh', en: 'Mymensingh', bn: 'ময়মনসিংহ', iso: 'BD-H', names: ['Mymensingh'], center: [24.7471, 90.4203] },
];

/** Overpass query for every hospital inside a division's boundary. */
export function divisionHospitalQuery(division, limit = 120) {
  const area = `(area["ISO3166-2"="${division.iso}"]["admin_level"="4"];`
    + `area["admin_level"="4"]["name:en"~"^(${division.names.join('|')}) Division$"];)->.d;`;
  return `[out:json][timeout:25];${area}nwr["amenity"="hospital"](area.d);out center ${limit};`;
}

/** Overpass query that returns the division containing a point (as an "area"
    element) followed by every hospital in that division. */
export function myDivisionQuery([lat, lon], limit = 120) {
  return `[out:json][timeout:25];is_in(${lat},${lon})->.a;`
    + 'area.a["admin_level"="4"]["boundary"="administrative"]->.d;.d out tags;'
    + `nwr["amenity"="hospital"](area.d);out center ${limit};`;
}

/** Which of our divisions an OpenStreetMap boundary's tags describe, or null. */
export function divisionFromTags(tags = {}) {
  const byIso = DIVISIONS.find((d) => d.iso === tags['ISO3166-2']);
  if (byIso) return byIso;
  const name = `${tags['name:en'] || ''} ${tags.name || ''}`.toLowerCase();
  return DIVISIONS.find((d) => d.names.some((n) => name.includes(n.toLowerCase()))) || null;
}

function distanceKm([lat1, lon1], [lat2, lon2]) {
  const rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Best guess without the network: the division whose headquarters is closest.
    Can be wrong near borders, so the map boundary lookup corrects it when online. */
export function nearestDivision(point) {
  return DIVISIONS.reduce((best, d) => (distanceKm(point, d.center) < distanceKm(point, best.center) ? d : best));
}
