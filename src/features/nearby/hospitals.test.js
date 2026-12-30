import { test } from 'node:test';
import assert from 'node:assert/strict';
import bangladeshHospitals from '../../data/bangladeshHospitals.js';
import {
  directionsUrl, distanceKm, freshPlace, groupPins, mergePlaces, namesOf, phoneNumbers, radiusOf, samePlace, savedById, savedFor, savedPlaces, savedWithin, telHref, toPlaces,
} from './hospitals.js';

const DHAKA = [23.8103, 90.4125];

test('area ids carry their radius', () => {
  assert.equal(radiusOf('near-3'), 3);
  assert.equal(radiusOf('mine'), null);
  assert.equal(radiusOf('dhaka'), null);
});

test('distances are right to within a few percent', () => {
  const chattogram = [22.3569, 91.7832];
  assert.ok(Math.abs(distanceKm(DHAKA, chattogram) - 213) < 6);
  assert.equal(distanceKm(DHAKA, DHAKA), 0);
});

test('saved hospitals can be looked up by distance, id and name', () => {
  const near = savedWithin(DHAKA, 5);
  assert.ok(near.length > 0);
  assert.ok(near.length <= savedWithin(DHAKA, 20).length);
  assert.equal(savedById(near[0].id).name, near[0].name);
  assert.equal(savedById('bd-nope'), null);
  assert.equal(savedPlaces().length, bangladeshHospitals.length);
});

test('OpenStreetMap results become places, with an address when there is one', () => {
  const places = toPlaces([
    { type: 'node', id: 1, lat: 23, lon: 90, tags: { amenity: 'clinic', name: 'Road 2 Clinic', 'addr:housenumber': '5', 'addr:street': 'Road 2', 'addr:city': 'Dhaka' } },
    { type: 'way', id: 1, center: { lat: 24, lon: 90 }, tags: { amenity: 'hospital', name: 'City Hospital, Hospital, Station Rd, Bogura', 'contact:phone': '123' } },
    { type: 'area', id: 3, tags: { name: 'Dhaka Division' } },
    { type: 'node', id: 4, tags: { amenity: 'hospital', name: 'No Position Hospital' } },
    { type: 'node', id: 5, lat: 23, lon: 90, tags: { amenity: 'clinic' } },
    { type: 'node', id: 6, lat: 23, lon: 90, tags: { amenity: 'hospital', name: 'Upazila Veterinary Hospital' } },
    { type: 'node', id: 7, lat: 23, lon: 90, tags: { amenity: 'hospital', name: 'ABC Eye Hospital এবিসি চক্ষু হাসপাতাল' } },
  ]);
  assert.deepEqual(places.map((p) => p.name), ['Road 2 Clinic', 'City Hospital', 'ABC Eye Hospital'], 'no position, no name and animal hospitals are left out');
  assert.deepEqual([places[0].address, places[0].type], ['5 Road 2, Dhaka', 'clinic']);
  assert.deepEqual([places[1].phone, places[1].address], ['123', 'Station Rd, Bogura'], 'what followed the name is the address');
  assert.equal(places[2].name_bn, 'এবিসি চক্ষু হাসপাতাল');
  assert.notEqual(places[0].id, places[1].id, 'a node and a way may share a number');
});

test('the map\'s three name boxes give one English and one Bangla name', () => {
  assert.deepEqual(namesOf({ name: 'কুড়িগ্রাম সদর হাসপাতাল', en: 'Kurigram Sadar Hospital' }), { name: 'Kurigram Sadar Hospital', name_bn: 'কুড়িগ্রাম সদর হাসপাতাল', rest: '' });
  assert.deepEqual(namesOf({ name: 'একতা ক্লিনিক' }), { name: 'একতা ক্লিনিক', name_bn: null, rest: '' }, 'a Bangla-only name is shown as it is');
  assert.deepEqual(namesOf({ en: 'Mithapukur Health Complex মিঠাপুকুর স্বাস্থ্য কমপ্লেক্স' }), { name: 'Mithapukur Health Complex', name_bn: 'মিঠাপুকুর স্বাস্থ্য কমপ্লেক্স', rest: '' });
  assert.deepEqual(namesOf({}), { name: '', name_bn: null, rest: '' });
});

test('a map entry is recognised as a saved hospital by place and name together', () => {
  const dmch = savedById('bd-dmch');
  assert.equal(savedFor({ name: 'Dhaka Medical College Hospital', lat: dmch.lat + 0.001, lon: dmch.lon })?.id, 'dmch');
  assert.equal(savedFor({ name: 'ঢাকা মেডিকেল কলেজ হাসপাতাল', lat: dmch.lat, lon: dmch.lon })?.id, 'dmch');
  assert.equal(savedFor({ name: 'Arafat General Hospital', lat: dmch.lat, lon: dmch.lon }), null, 'a neighbour is another hospital');
  assert.equal(savedFor({ name: 'Dhaka Medical College Hospital', lat: dmch.lat + 0.02, lon: dmch.lon }), null, '2 km away it is not that hospital');
});

test('two entries are one place only when name and spot agree', () => {
  const a = { name: 'City Hospital', lat: 23, lon: 90 };
  assert.equal(samePlace(a, { name: 'CITY HOSPITAL', lat: 23.002, lon: 90 }), true);
  assert.equal(samePlace(a, { name: 'City Hospital', lat: 23.5, lon: 90.5 }), false, 'the same name in another town');
  assert.equal(samePlace(a, { name: 'Other Clinic', lat: 23, lon: 90 }), false);
  assert.equal(samePlace({ name: 'National Institute of Ophthalmology', lat: 23, lon: 90 }, { name: 'National Institute of Ophthalmology & Hospital (NIOH)', lat: 23.001, lon: 90 }), true);
  assert.equal(samePlace({ name: 'X', name_bn: 'সিটি হাসপাতাল', lat: 23, lon: 90 }, { name: 'সিটি হাসপাতাল', lat: 23.001, lon: 90 }), true, 'the Bangla name counts too');
});

test('live results do not repeat what is listed, and never lend a phone number to another hospital', () => {
  const known = [
    { id: 'osm-n1', name: 'City Hospital', lat: 23, lon: 90, phone: null },
    { id: 'osm-n2', name: 'Rahman Clinic', lat: 23.001, lon: 90, phone: null },
  ];
  const merged = mergePlaces(known, [
    { id: 'osm-n1', name: 'City Hospital Ltd', lat: 23, lon: 90, phone: '111', address: 'Road 1' },
    { id: 'osm-w9', name: 'Rahman Clinic', lat: 23.0012, lon: 90, phone: '222' },
    { id: 'osm-n3', name: 'Karim Clinic', lat: 23.0005, lon: 90, phone: '333' },
    { id: 'osm-n4', name: 'City Hospital', lat: 23.5, lon: 90.5, phone: '444' },
  ]);
  assert.deepEqual(merged.map((m) => m.id), ['osm-n1', 'osm-n2', 'osm-n3', 'osm-n4']);
  assert.deepEqual(merged.map((m) => m.phone), ['111', '222', '333', '444'], 'each number stays with its own place');
  assert.equal(merged[0].address, 'Road 1');
  assert.equal(known[0].phone, null, 'the list given is not changed');
});

test('a live result confirms a registry place, and a registry number is told apart from the map\'s own', () => {
  const known = [
    { id: 'gov-1', name: 'Seba Clinic', lat: 23, lon: 90, phone: '01712345678', phoneFrom: 'registry', unsure: true, search: 'Seba Clinic, Savar, Dhaka' },
    { id: 'osm-n2', name: 'Rahman Clinic', lat: 23.01, lon: 90, phone: null },
    { id: 'gov-3', name: 'Asha Hospital', lat: 23.02, lon: 90, phone: null, unsure: true, search: 'Asha Hospital, Savar, Dhaka' },
  ];
  const merged = mergePlaces(known, [
    { id: 'osm-n8', name: 'Seba Clinic', lat: 23.0005, lon: 90.0001, phone: '111' },
    { id: 'osm-n2', name: 'Rahman Clinic', lat: 23.01, lon: 90, phone: '222' },
  ]);
  assert.deepEqual(merged.map((m) => [m.id, m.phone, m.phoneFrom]), [['gov-1', '01712345678', 'registry'], ['osm-n2', '222', undefined], ['gov-3', null, undefined]]);
  assert.deepEqual([merged[0].lat, merged[0].lon, merged[0].unsure, merged[0].search], [23.0005, 90.0001, false, undefined], 'the map says where it is');
  assert.ok(directionsUrl(merged[0]).endsWith('destination=23.0005,90.0001'));
  assert.equal(merged[2].unsure, true, 'a place the map does not have stays unconfirmed');
  assert.equal(directionsUrl(merged[2]), `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Asha Hospital, Savar, Dhaka')}`, 'searched for by name, not led to');
  assert.equal(known[0].unsure, true, 'the list given is not changed');
  // A place at Overture's pin that the live map has too: the map's position, and the note about the pin goes.
  const pinned = { id: 'ovt-3d90e5c157f6', name: 'Nur Clinic', lat: 23.03, lon: 90, phone: '01812345678', phoneFrom: 'overture', source: 'overture', unsure: true, search: 'Nur Clinic, Savar, Dhaka' };
  const [onMap] = mergePlaces([pinned], [{ id: 'osm-n9', name: 'Nur Clinic', lat: 23.0302, lon: 90.0001, phone: null }]);
  assert.deepEqual([onMap.id, onMap.lat, onMap.unsure, onMap.source, onMap.search, onMap.phoneFrom], ['ovt-3d90e5c157f6', 23.0302, false, undefined, undefined, 'overture']);
  // On a place's own page: a number carried over from an older copy keeps saying where it came from.
  assert.deepEqual(freshPlace({ id: 'osm-n2', name: 'Rahman Clinic', phone: null }, { id: 'osm-n2', name: 'Rahman Clinic', phone: '01712345678', phoneFrom: 'registry' }).phoneFrom, 'registry');
  assert.equal(freshPlace({ id: 'osm-n2', name: 'Rahman Clinic', phone: '222' }, { id: 'osm-n2', name: 'Rahman Clinic', phone: '01712345678', phoneFrom: 'registry' }).phoneFrom, undefined);
});

test('a live result that is a saved hospital fills in its address and nothing else', () => {
  const square = savedById('bd-square');
  const merged = mergePlaces([square], [{ id: 'osm-w1', name: 'Square Hospitals', lat: square.lat, lon: square.lon, phone: '000', address: '18/F Panthapath' }]);
  assert.deepEqual(merged.map((m) => m.id), ['bd-square']);
  assert.deepEqual([merged[0].phone, merged[0].address], [square.phone, '18/F Panthapath']);
  assert.deepEqual(mergePlaces([], [{ id: 'osm-w1', name: 'Square Hospitals', lat: square.lat, lon: square.lon }]), [], 'a saved hospital that is not in this list stays out of it');
});

test("a hospital's page takes the numbers of Veda's own hospitals from the app as it is now", () => {
  const now = { id: 'bd-x', name: 'X Hospital', phone: '10616', lat: 1, lon: 2 };
  const savedLongAgo = { id: 'bd-x', name: 'X', phone: '02-111', emergency: '02-111', ambulance: '02-222', address: 'Old Road', km: 1.2 };
  const shown = freshPlace(now, savedLongAgo, true);
  assert.deepEqual(phoneNumbers(shown).map((n) => n.number), ['10616'], 'numbers that were taken out do not come back from an old copy');
  assert.deepEqual([shown.name, shown.address, shown.km], ['X Hospital', 'Old Road', 1.2]);
  assert.equal(phoneNumbers(freshPlace({ ...now, phone: undefined }, savedLongAgo, true)).length, 0);
  // Any other place: an older copy may still know a phone number the map no longer sends.
  assert.equal(freshPlace({ id: 'osm-n1', name: 'Y', phone: null }, { id: 'osm-n1', name: 'Y', phone: '01711-000000' }).phone, '01711-000000');
  assert.equal(freshPlace(null, savedLongAgo), savedLongAgo);
  assert.equal(freshPlace(now, undefined), now);
  assert.equal(freshPlace(null, undefined), null);
});

test("Veda's own hospitals: every number is well formed and says where it was read", () => {
  // A short code (10616), a mobile (01…, 11 digits), an internet phone (09…, 11 digits) or a Dhaka land line (02 and 8 or 9 digits).
  const wellFormed = /^(1\d{4}|01[3-9]\d{8}|09\d{9}|02\d{8,9})$/;
  let without = 0;
  for (const h of bangladeshHospitals) {
    const numbers = phoneNumbers(h);
    for (const { number } of numbers) assert.match(number.replace(/\D/g, ''), wellFormed, `${h.id}: ${number}`);
    if (numbers.length) {
      assert.match(h.checked || '', /^\d{4}-\d\d-\d\d$/, `${h.id} has a number but no day it was checked`);
      assert.match(h.source || '', /^https?:\/\/\S+$/, `${h.id} has a number but no page it was read on`);
    } else {
      without += 1;
    }
    assert.ok(numbers.length < 4 || new Set(numbers.map((n) => n.number)).size === numbers.length, h.id);
  }
  assert.ok(without <= 3, 'most hospitals have a confirmed number');
});

test('directions go to the position, or to a search when the position is only roughly known', () => {
  assert.equal(directionsUrl({ lat: 23.75, lon: 90.38 }), 'https://www.google.com/maps/dir/?api=1&destination=23.75,90.38');
  assert.equal(directionsUrl({ lat: 1, lon: 2, find: 'Khidmah Hospital, Khilgaon' }), 'https://www.google.com/maps/dir/?api=1&destination=Khidmah%20Hospital%2C%20Khilgaon');
  assert.equal(bangladeshHospitals.filter((h) => h.find).length, 2);
});

test('each phone number is listed once', () => {
  const numbers = phoneNumbers({ emergency: '02-55165088', phone: '02 55165088', ambulance: '01730-326757', helpline: null });
  assert.deepEqual(numbers.map((n) => n.label), ['Emergency', 'Ambulance']);
  assert.equal(telHref('+880 1730-326757'), 'tel:+8801730326757');
  assert.deepEqual(phoneNumbers({}), []);
});

test('pins on top of each other become one group, and no place is lost', () => {
  const at = ({ x }) => ({ x, y: 0 });
  const places = [{ x: 0 }, { x: 10 }, { x: 100 }, { x: 25 }, { x: 109 }];
  const groups = groupPins(places, at, 30);
  assert.deepEqual(groups.map((g) => g.map((p) => p.x)), [[0, 10, 25], [100, 109]]);
  assert.equal(groupPins(places, at, 0).length, places.length);
});
