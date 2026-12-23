import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  distanceKm, groupPins, mergePlaces, phoneNumbers, radiusOf, savedById, savedMatching, savedWithin, telHref, toPlaces,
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
  assert.ok(savedMatching('dhaka medical').length >= 1);
});

test('OpenStreetMap results become places, with an address when there is one', () => {
  const places = toPlaces([
    { type: 'node', id: 1, lat: 23, lon: 90, tags: { amenity: 'clinic', 'addr:housenumber': '5', 'addr:street': 'Road 2', 'addr:city': 'Dhaka' } },
    { type: 'way', id: 1, center: { lat: 24, lon: 90 }, tags: { amenity: 'hospital', name: 'City Hospital', 'contact:phone': '123' } },
    { type: 'area', id: 3, tags: { name: 'Dhaka Division' } },
    { type: 'node', id: 4, tags: { amenity: 'hospital' } },
  ]);
  assert.equal(places.length, 2);
  assert.deepEqual([places[0].name, places[0].address, places[0].type], ['Clinic', '5 Road 2, Dhaka', 'clinic']);
  assert.deepEqual([places[1].name, places[1].phone], ['City Hospital', '123']);
  assert.notEqual(places[0].id, places[1].id, 'a node and a way may share a number');
});

test('live results do not repeat saved hospitals, but fill in what is missing', () => {
  const saved = [{ id: 'bd-a', name: 'City Hospital', lat: 23, lon: 90, phone: null }];
  const merged = mergePlaces(saved, [
    { id: 'osm-1', name: 'City Hospital', lat: 23.5, lon: 90.5, phone: '999', address: 'Road 1' },
    { id: 'osm-2', name: 'Other', lat: 25, lon: 91 },
  ]);
  assert.deepEqual(merged.map((m) => m.id), ['bd-a', 'osm-2']);
  assert.deepEqual([merged[0].phone, merged[0].address], ['999', 'Road 1']);
  assert.equal(saved[0].phone, null, 'the saved list is not changed');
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
