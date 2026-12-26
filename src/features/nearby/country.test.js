import { test } from 'node:test';
import assert from 'node:assert/strict';
import bangladeshHospitals from '../../data/bangladeshHospitals.js';
import { DIVISIONS } from '../../data/divisions.js';
import { AREAS, LOADERS, OWN_AREAS, SNAPSHOT } from '../../data/hospitals/index.js';
import { cellOf } from './cells.js';
import {
  countryPlace, decode, divisionAt, divisionNear, divisionsAt, isCountryId, loadAll, loadAround, loadDivision, loadedCount, loadedPlaces,
  ownArea, placesInDivision, placesMatching, placesWithin,
} from './country.js';
import { directionsUrl, distanceKm, savedFor } from './hospitals.js';
import { KINDS, isCarePlace, isPersonsName, statedKind } from './placeRules.js';

const CITIES = {
  dhaka: [23.7461, 90.3742], chattogram: [22.3569, 91.7832], rajshahi: [24.3745, 88.6042], khulna: [22.8456, 89.5403],
  barishal: [22.701, 90.3535], sylhet: [24.8949, 91.8687], rangpur: [25.7439, 89.2752], mymensingh: [24.7471, 90.4203],
};

test('nothing is here until it is asked for, and a point says which files it needs', async () => {
  assert.equal(loadedCount(), 0);
  assert.equal(countryPlace('osm-n0'), null);
  assert.deepEqual(divisionsAt(CITIES.sylhet), ['sylhet']);
  assert.deepEqual(divisionsAt([21.0, 90.3]), [], 'out at sea there is nothing to fetch');
  assert.deepEqual(await loadAround([21.0, 90.3]), []);
  assert.equal(divisionAt([21.0, 90.3]), null);
  assert.equal(divisionAt(CITIES.sylhet).id, 'sylhet', 'one division within reach needs no file');

  const sylhet = await loadAround(CITIES.sylhet);
  assert.equal(loadedCount(), 1);
  assert.ok(sylhet.length === AREAS.sylhet.count && sylhet.every((h) => h.division === 'sylhet'));
  assert.equal(await loadDivision('sylhet'), await loadDivision('sylhet'), 'a file is fetched once');
  assert.deepEqual(await loadDivision('sylhet'), sylhet);
  assert.deepEqual(await loadDivision('nowhere'), []);
  assert.equal(countryPlace(sylhet[0].id).name, sylhet[0].name);
});

// Tests run one after another, so from here on every division is here.
let all = [];

test('the data files are well formed', async () => {
  all = await loadAll();
  assert.ok(all.length > 30000 && all.length < 45000, `${all.length} places`);
  assert.equal(loadedCount(), DIVISIONS.length);
  assert.equal(loadedPlaces().length, all.length);
  assert.match(SNAPSHOT.map, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(SNAPSHOT.registry, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(Object.keys(LOADERS), DIVISIONS.map((d) => d.id));
  assert.equal(new Set(all.map((h) => h.id)).size, all.length, 'every id once');
  assert.ok(all.filter((h) => !h.area.includes(', ')).length < all.length / 100, 'nearly every place names its upazila and its district');
  const districts = new Set();
  for (const d of DIVISIONS) for (const name of (await LOADERS[d.id]()).DISTRICTS) districts.add(name);
  assert.equal(districts.size, 64);
  for (const h of all) {
    assert.match(h.id, /^(osm-[nwr]\d+|gov-\d+|ovt-[0-9a-f]{12})$/);
    assert.ok(isCountryId(h.id), `${h.id} is looked up in these files when its page is opened by its address`);
    assert.ok(h.lat > 20.5 && h.lat < 26.7 && h.lon > 87.9 && h.lon < 92.8, `${h.name} is in Bangladesh`);
    assert.ok(KINDS.includes(h.type), `${h.name}: ${h.type}`);
    assert.ok(h.area.length > 3, `${h.name} says where it is: ${h.area}`);
    assert.ok(isCarePlace(h.name) && (!h.name_bn || isCarePlace(h.name_bn)), h.name);
    assert.ok(h.name.length >= 3 && h.name.length <= 90, h.name);
    assert.ok(!h.name_bn || /[\u0980-\u09ff]/.test(h.name_bn), `${h.name}: ${h.name_bn}`);
    assert.ok(h.phone === null || /^01[3-9]\d{8}$/.test(h.phone), `${h.name}: ${h.phone}`);
    assert.equal(Boolean(h.phone), ['registry', 'overture'].includes(h.phoneFrom), h.name);
  }
});

test('a place from the registry is marked: its position is not confirmed', () => {
  const [mapped, registered, overtures] = [all.filter((h) => h.id.startsWith('osm-')), all.filter((h) => h.id.startsWith('gov-')), all.filter((h) => h.id.startsWith('ovt-'))];
  // One of Overture's alone stands at its pin, unless that pin is the point of its whole town (see the test below).
  const pinned = overtures.filter((h) => !h.rough);
  assert.ok(mapped.length > 2000 && registered.length > 10000 && pinned.length > 2000, `${mapped.length} + ${registered.length} + ${pinned.length}`);
  assert.ok(mapped.every((h) => !h.unsure && !h.search && !h.rough && !h.source));
  // A registry place is unsure unless Overture's pin stands beside its own position; at Overture's pin it is unsure and says so.
  const confirmed = registered.filter((h) => !h.unsure);
  assert.ok(confirmed.length > 300 && confirmed.length < registered.length / 10 && confirmed.every((h) => !h.source && !h.search && !h.rough), String(confirmed.length));
  assert.ok(pinned.every((h) => h.unsure && h.source === 'overture' && h.search === `${h.name}, ${h.area}`));
  assert.ok(all.filter((h) => h.source === 'overture').every((h) => h.unsure && h.search));
  // A facility that the registry has but nobody can place is known by its area only: listed there, searched for by
  // name, never given a pin's worth of trust. A village clinic or union centre names its union where it has one.
  const rough = registered.filter((h) => h.rough);
  assert.ok(rough.length > 12000 && rough.length < registered.length / 2, `${rough.length} known by their area only`);
  assert.ok(rough.every((h) => h.search === `${h.name}, ${h.area}`));
  assert.ok(rough.filter((h) => !h.area.includes(', ')).length < 20, 'all but a few large hospitals name their upazila');
  const byUnion = rough.filter((h) => h.type === 'community-clinic' || h.type === 'health-centre');
  assert.ok(byUnion.length > 8000 && byUnion.filter((h) => h.area.split(', ').length === 3).length > byUnion.length * 0.7, 'most village clinics name their union');
  assert.ok(all.every((h) => { const [first, second] = h.area.split(', '); return !second || first.toLowerCase() !== second.toLowerCase(); }), 'a union called like its upazila is said once');
  // A hospital is searched for by name, because the typed-in position may be off; a village clinic is asked for by its position.
  const hospital = registered.find((h) => h.type === 'hospital' && h.area.split(', ').length === 2);
  assert.equal(hospital.search, `${hospital.name}, ${hospital.area}`);
  assert.equal(directionsUrl(hospital), `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hospital.search)}`);
  const village = registered.find((h) => h.type === 'community-clinic' && !h.rough);
  assert.equal(village.search, undefined);
  assert.ok(directionsUrl(village).endsWith(`destination=${village.lat},${village.lon}`));
  for (const kind of KINDS) assert.ok(all.filter((h) => h.type === kind).length > 500, kind);
});

test("a town's point is nobody's pin", () => {
  // A page whose owner named only the town gets the town's point, and so do all the others: 83 rows of Overture's
  // stand on one point in the middle of Dhaka. Such a place is listed by its area, without a pin and without a distance.
  const overtures = all.filter((h) => h.id.startsWith('ovt-'));
  const onTownsPoint = overtures.filter((h) => h.rough);
  assert.ok(onTownsPoint.length > 100 && onTownsPoint.length < overtures.length / 10, `${onTownsPoint.length} of ${overtures.length}`);
  assert.ok(onTownsPoint.every((h) => h.unsure && !h.source && h.area && h.search === `${h.name}, ${h.area}`));
  assert.ok(onTownsPoint.filter((h) => !h.area.includes(', ')).length > onTownsPoint.length / 2, 'most are known by their district alone');
  // What is left at Overture's pins: never three on one point.
  const onPin = new Map();
  for (const h of all.filter((x) => x.source === 'overture')) onPin.set(`${h.lat},${h.lon}`, (onPin.get(`${h.lat},${h.lon}`) || 0) + 1);
  assert.ok(Math.max(...onPin.values()) <= 2, `${Math.max(...onPin.values())} places on one of Overture's points`);
  // And in all the list, hardly any point holds three places (a town's point typed in by three facilities is left out too).
  const onPoint = new Map();
  for (const h of all.filter((x) => !x.rough)) onPoint.set(`${h.lat},${h.lon}`, (onPoint.get(`${h.lat},${h.lon}`) || 0) + 1);
  assert.ok([...onPoint.values()].filter((n) => n > 2).length < 5);
});

test('a name says which place it is', () => {
  // Not "Hospital", not a person, not a salon: the rules are in placeRules.js, and every name in the files passes them.
  assert.deepEqual(all.filter((h) => !h.id.startsWith('gov-') && isPersonsName(h.name)).map((h) => h.name), []);
  assert.deepEqual(all.filter((h) => /^(the )?(hospitals?|clinics?|হাসপাতাল|ক্লিনিক)$/i.test(h.name.trim())).map((h) => h.name), []);
  // A village clinic of the registry says that it is one, also where its row gave only the village ("Habla Dakshin").
  const village = all.filter((h) => h.id.startsWith('gov-') && h.type === 'community-clinic' && /[A-Za-z]{2}/.test(h.name));
  assert.ok(village.length > 14000);
  assert.deepEqual(village.filter((h) => !/cl[a-z]?n[a-z]?[ck]|\bc\.? ?c\b/i.test(h.name)).map((h) => h.name), []);
});

test('one mobile number is not shown at many places', () => {
  const at = new Map();
  for (const h of all) if (h.phone) at.set(h.phone, [...(at.get(h.phone) || []), h]);
  const shared = [...at.values()].filter((group) => group.length > 1);
  assert.ok(shared.filter((group) => group.length > 2).length < 10, 'hardly any number stands at three places');
  // Two places of one number are in one upazila (a hospital and its laboratory), or carry one name (two branches).
  const apart = shared.filter((group) => new Set(group.map((h) => h.area.split(', ').slice(-2).join(', '))).size > 1);
  assert.ok(apart.length < shared.length / 5, `${apart.length} of ${shared.length} numbers stand in two upazilas`);
});

test("Veda's own hospitals say where they stand", () => {
  assert.deepEqual(Object.keys(OWN_AREAS).sort(), bangladeshHospitals.map((h) => h.id).sort());
  for (const h of bangladeshHospitals) {
    const { area, area_bn: inBangla } = ownArea(`bd-${h.id}`);
    assert.match(area, /^([A-Z][A-Za-z. -]+, )?Dhaka$/, h.name);
    assert.match(inBangla, /ঢাকা$/, h.name);
  }
  // The thana is given where the map and the registry name the same one, and only there.
  assert.deepEqual(ownArea('bd-united'), { area: 'Gulshan, Dhaka', area_bn: 'গুলশান, ঢাকা' });
  assert.deepEqual(ownArea('bd-evercare'), { area: 'Dhaka', area_bn: 'ঢাকা' }, 'the map says Badda, the registry Bhatara');
  assert.equal(ownArea('osm-n12'), null);
  assert.equal(ownArea('bd-nope'), null);
  assert.equal(ownArea(undefined), null);
});

test('an id says whether a place is one of these files', () => {
  // A page opened by its address (a saved link, a reload) only looks in the files for such an id.
  for (const id of ['osm-n12', 'osm-w7', 'gov-29620', 'ovt-2b82b4edef10']) assert.equal(isCountryId(id), true, id);
  for (const id of ['bd-dmch', 'own-1', '', undefined]) assert.equal(isCountryId(id), false, String(id));
});

test('a union that is called like its upazila is said once', () => {
  const file = { DISTRICTS: ['Nilphamari'], UPAZILAS: ['Kishoreganj'], PLACES: [['a11802', 'Rajib Community Clinic', 0, 25.9, 88.85, 3, 0, 0, 0, 'Kishoreganj'], ['g5', 'Uttar Para Community Clinic', 0, 25.9, 88.85, 3, 0, 0, 0, 'kishoreganj']] };
  const [byArea, placed] = decode('rangpur', file);
  assert.deepEqual([byArea.area, byArea.search], ['Kishoreganj, Nilphamari', 'Rajib Community Clinic, Kishoreganj, Nilphamari']);
  assert.equal(placed.area, 'Kishoreganj, Nilphamari');
});

test('an area is said in Bangla as far as its Bangla names are known', () => {
  const file = {
    DISTRICTS: ['Dinajpur'], UPAZILAS: ['Biral', 'Bochaganj'], DISTRICTS_BN: ['দিনাজপুর'], UPAZILAS_BN: ['বিরল', 0], UNIONS_BN: { '0|Rani Pukur': 'রানীপুকুর' },
    PLACES: [['a1', 'Haljay Community Clinic', 0, 25.6, 88.5, 3, 0, 0, 0, 'Rani Pukur'], ['g2', 'Mushidhat Community Clinic', 0, 25.8, 88.4, 3, 0, 1, 0, 'Mushidhat'],
      ['n3', 'Biral Hospital', 0, 25.6, 88.5, 0, 0, 0, 0, 'Station Road'], ['a4', 'Biral Community Clinic', 0, 25.6, 88.5, 3, 0, 0, 0, 'Biral']],
  };
  const [byUnion, half, mapped, sameName] = decode('rangpur', file);
  assert.deepEqual([byUnion.area, byUnion.area_bn], ['Rani Pukur, Biral, Dinajpur', 'রানীপুকুর, বিরল, দিনাজপুর']);
  // A part nobody has in Bangla stays as it is: better half the address than a guess.
  assert.deepEqual([half.area, half.area_bn], ['Mushidhat, Bochaganj, Dinajpur', 'Mushidhat, Bochaganj, দিনাজপুর']);
  assert.deepEqual([mapped.area, mapped.area_bn, mapped.address], ['Biral, Dinajpur', 'বিরল, দিনাজপুর', 'Station Road']);
  assert.deepEqual([sameName.area, sameName.area_bn], ['Biral, Dinajpur', 'বিরল, দিনাজপুর'], 'a union called like its upazila is said once here too');
  // It is searched for on the map in English, which every map service reads.
  assert.equal(byUnion.search, 'Haljay Community Clinic, Rani Pukur, Biral, Dinajpur');
  assert.deepEqual(placesMatching([byUnion, half], 'রানীপুকুর').map((h) => h.id), ['gov-1'], 'and is found by its Bangla name');
  // A file from before the Bangla names came still reads: nothing is said twice.
  const [old] = decode('rangpur', { DISTRICTS: file.DISTRICTS, UPAZILAS: file.UPAZILAS, PLACES: file.PLACES });
  assert.equal(old.area_bn, undefined);
});

test('the areas have their Bangla names, and an upazila is written one way', async () => {
  let unions = 0;
  for (const d of DIVISIONS) {
    const file = await LOADERS[d.id]();
    assert.equal(file.DISTRICTS_BN.length, file.DISTRICTS.length);
    assert.equal(file.UPAZILAS_BN.length, file.UPAZILAS.length);
    assert.ok(file.DISTRICTS_BN.every((name) => /^[\u0980-\u09ff ]+$/.test(name)), `${d.id}: every district has a Bangla name`);
    file.UPAZILAS.forEach((name, i) => { if (name) assert.match(String(file.UPAZILAS_BN[i]), /^[\u0980-\u09ff ]+$/, `${name} in ${d.id}`); });
    for (const [key, name] of Object.entries(file.UNIONS_BN)) {
      assert.match(key, /^\d+\|.+$/);
      assert.ok(file.UPAZILAS[Number(key.split('|')[0])], key);
      assert.match(name, /^[\u0980-\u09ff ]+$/, `${key}: ${name}`);
      unions += 1;
    }
    // "Banaripara" and "Banari Para", "Bogura Sadar" and "Bogra Sadar": one upazila under two names in one list.
    const plain = (name) => name.toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
    const seen = new Map();
    for (const name of file.UPAZILAS.filter(Boolean)) {
      assert.ok(!seen.has(plain(name)), `${d.id}: "${name}" and "${seen.get(plain(name))}"`);
      seen.set(plain(name), name);
    }
    assert.ok(!file.UPAZILAS.some((name) => /bogra|comilla|chittagong|barisal|jhalokati|maulvi/i.test(name)), `${d.id}: an upazila named after its district is spelt as the district is`);
  }
  assert.ok(unions > 2500, `${unions} unions have a Bangla name`);
  const inBangla = all.filter((h) => h.area_bn && !/[A-Za-z]/.test(h.area_bn)).length;
  assert.ok(inBangla > all.length * 0.8, `${inBangla} of ${all.length} places say their area wholly in Bangla`);
});

test('a hospital, clinic or diagnostic centre is the kind its names say', () => {
  // One entry could take a higher kind from another entry of the same place, and then stood in the list as
  // "… Diagnostic Centre" with a hospital's mark. Where both of its names say one of the three, that is its kind.
  const THREE = ['hospital', 'clinic', 'diagnostic'];
  const off = all.filter((h) => THREE.includes(h.type) && THREE.includes(statedKind(`${h.name} ${h.name_bn || ''}`)) && statedKind(`${h.name} ${h.name_bn || ''}`) !== h.type);
  assert.deepEqual(off.map((h) => `${h.name}: ${h.type}`), []);
});

test('rows of a file become places', () => {
  const file = { DISTRICTS: ['Pabna'], UPAZILAS: ['Bhangura', ''], PLACES: [['n12', 'Sadar Hospital', 'সদর হাসপাতাল', 24.2, 89.4, 0, 0, 0, 0, 'Station Rd'], ['g7', 'Char Community Clinic', 0, 24.21, 89.41, 3, 0, 0, '01712345678', 'Ashtamanisha'], ['g8', 'Seba Clinic', 0, 24.2, 89.4, 1, 0, 0], ['a9', 'Bhangura 20 bed Hospital', 0, 24.2, 89.4, 0, 0, 0, 0, 'Ashtamanisha'],
    ['o3d90e5c157f6', 'Nur Clinic', 0, 24.2, 89.4, 1, 0, 0, '~01812345678'], ['p5a0e5c157f61', 'Town Hospital', 0, 24.2, 89.4, 0, 0, 1], ['c10', 'Asha Hospital', 'আশা হাসপাতাল', 24.2, 89.4, 0, 0, 0, '01912345678'], ['q11', 'Mukti Diagnostic Centre', 0, 24.2, 89.4, 4, 0, 0, '~01612345678']] };
  assert.deepEqual(decode('rajshahi', file), [
    { id: 'osm-n12', name: 'Sadar Hospital', name_bn: 'সদর হাসপাতাল', lat: 24.2, lon: 89.4, type: 'hospital', division: 'rajshahi', area: 'Bhangura, Pabna', address: 'Station Rd', phone: null },
    { id: 'gov-7', name: 'Char Community Clinic', name_bn: null, lat: 24.21, lon: 89.41, type: 'community-clinic', division: 'rajshahi', area: 'Ashtamanisha, Bhangura, Pabna', address: '', phone: '01712345678', phoneFrom: 'registry', unsure: true },
    { id: 'gov-8', name: 'Seba Clinic', name_bn: null, lat: 24.2, lon: 89.4, type: 'clinic', division: 'rajshahi', area: 'Bhangura, Pabna', address: '', phone: null, unsure: true, search: 'Seba Clinic, Bhangura, Pabna' },
    // Known by its area only: the union is the nearest thing to an address, and goes into the search too.
    { id: 'gov-9', name: 'Bhangura 20 bed Hospital', name_bn: null, lat: 24.2, lon: 89.4, type: 'hospital', division: 'rajshahi', area: 'Ashtamanisha, Bhangura, Pabna', address: '', phone: null, unsure: true, rough: true, search: 'Bhangura 20 bed Hospital, Ashtamanisha, Bhangura, Pabna' },
    // Only Overture knows it: its pin is not confirmed, so it is searched for by name. The number is Overture's too.
    { id: 'ovt-3d90e5c157f6', name: 'Nur Clinic', name_bn: null, lat: 24.2, lon: 89.4, type: 'clinic', division: 'rajshahi', area: 'Bhangura, Pabna', address: '', phone: '01812345678', phoneFrom: 'overture', source: 'overture', unsure: true, search: 'Nur Clinic, Bhangura, Pabna' },
    // Only Overture knows it, and its pin is the point of the whole town: known by its district alone, like "a".
    { id: 'ovt-5a0e5c157f61', name: 'Town Hospital', name_bn: null, lat: 24.2, lon: 89.4, type: 'hospital', division: 'rajshahi', area: 'Pabna', address: '', phone: null, unsure: true, rough: true, search: 'Town Hospital, Pabna' },
    // The registry's position with Overture's pin beside it: confirmed. The number is the registry's.
    { id: 'gov-10', name: 'Asha Hospital', name_bn: 'আশা হাসপাতাল', lat: 24.2, lon: 89.4, type: 'hospital', division: 'rajshahi', area: 'Bhangura, Pabna', address: '', phone: '01912345678', phoneFrom: 'registry' },
    // A registry facility that was moved to Overture's pin: not confirmed.
    { id: 'gov-11', name: 'Mukti Diagnostic Centre', name_bn: null, lat: 24.2, lon: 89.4, type: 'diagnostic', division: 'rajshahi', area: 'Bhangura, Pabna', address: '', phone: '01612345678', phoneFrom: 'overture', source: 'overture', unsure: true, search: 'Mukti Diagnostic Centre, Bhangura, Pabna' },
  ]);
});

test('every division and its main city are covered', () => {
  for (const division of DIVISIONS) {
    assert.equal(placesInDivision(all, division.id).length, AREAS[division.id].count, division.en);
    assert.ok(AREAS[division.id].count >= 500, division.en);
    assert.ok(placesWithin(all, CITIES[division.id], 5).length >= 20, `${division.en}: places within 5 km of the city`);
    assert.equal(divisionNear(placesWithin(all, CITIES[division.id], 40), CITIES[division.id]).id, division.id);
    assert.equal(divisionAt(CITIES[division.id]).id, division.id);
  }
});

test('the squares name every division a point can need', () => {
  // Each place, and every point within 5 km of it, lies in a square of its own division.
  for (const h of all) {
    assert.ok(divisionsAt([h.lat, h.lon]).includes(h.division), h.name);
    for (const [north, east] of [[0.045, 0], [-0.045, 0], [0, 0.049], [0, -0.049]]) {
      assert.ok(AREAS[h.division].cells.includes(cellOf(h.lat + north, h.lon + east)), `${h.name}: 5 km away`);
    }
  }
});

test('a point is placed in its real division, also where the nearest main city is across the border', () => {
  const cases = { 'Cumilla': [[23.4607, 91.1809], 'chattogram'], 'Brahmanbaria': [[23.9571, 91.1119], 'chattogram'], 'Bhairab': [[24.0514, 90.9764], 'dhaka'],
    'Jashore': [[23.1667, 89.2081], 'khulna'], 'Bogura': [[24.8465, 89.3773], 'rajshahi'], 'Jamalpur': [[24.9375, 89.9372], 'mymensingh'], "Cox's Bazar": [[21.4272, 92.0058], 'chattogram'], 'Bhola': [[22.6859, 90.6482], 'barishal'] };
  for (const [town, [point, division]] of Object.entries(cases)) assert.equal(divisionAt(point).id, division, town);
  assert.equal(divisionNear([], [23, 90]), null);
});

test('a saved Dhaka hospital is not in the list a second time', () => {
  assert.deepEqual(all.filter((h) => savedFor(h)).map((h) => h.name), []);
  for (const h of bangladeshHospitals) assert.ok(distanceKm([h.lat, h.lon], CITIES.dhaka) < 25, `${h.name} is in or near Dhaka`);
});

test('places are found by distance, by words and by id', () => {
  const near = placesWithin(all, CITIES.sylhet, 2);
  assert.ok(near.length > 0 && near.every((h) => distanceKm(CITIES.sylhet, [h.lat, h.lon]) <= 2));
  assert.ok(placesWithin(all, CITIES.sylhet, 5).length >= near.length);
  assert.ok(placesMatching(all, 'Sylhet').length > 20);
  assert.ok(placesMatching(all, 'eye hospital').length > 5);
  assert.deepEqual(placesMatching(all, 'ab'), []);
  assert.equal(countryPlace(all[0].id).name, all[0].name);
  assert.equal(countryPlace('osm-n0'), null);
});
