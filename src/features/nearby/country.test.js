import { test } from 'node:test';
import assert from 'node:assert/strict';
import bangladeshHospitals from '../../data/bangladeshHospitals.js';
import { DIVISIONS } from '../../data/divisions.js';
import * as file from '../../data/hospitalsBangladesh.js';
import { countryPlace, decode, divisionNear, loadCountry, placesInDivision, placesMatching, placesWithin } from './country.js';
import { distanceKm, savedFor } from './hospitals.js';
import { isCarePlace } from './placeRules.js';

const list = decode(file);
const CITIES = {
  dhaka: [23.7461, 90.3742], chattogram: [22.3569, 91.7832], rajshahi: [24.3745, 88.6042], khulna: [22.8456, 89.5403],
  barishal: [22.701, 90.3535], sylhet: [24.8949, 91.8687], rangpur: [25.7439, 89.2752], mymensingh: [24.7471, 90.4203],
};

test('the data file is well formed', () => {
  assert.ok(list.length > 2000 && list.length < 8000, `${list.length} places`);
  assert.match(file.SNAPSHOT, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Set(list.map((h) => h.id)).size, list.length, 'every id once');
  assert.equal(file.DISTRICTS.length, 64);
  for (const h of list) {
    assert.match(h.id, /^osm-[nwr]\d+$/);
    assert.ok(h.lat > 20.5 && h.lat < 26.7 && h.lon > 87.9 && h.lon < 92.8, `${h.name} is in Bangladesh`);
    assert.ok(['hospital', 'clinic'].includes(h.type));
    assert.ok(h.area.includes(', '), `${h.name} has an upazila and a district`);
    assert.ok(isCarePlace(h.name) && (!h.name_bn || isCarePlace(h.name_bn)), h.name);
    assert.ok(h.name.length >= 3 && h.name.length <= 90, h.name);
  }
});

test('every division and its main city are covered', () => {
  for (const division of DIVISIONS) {
    assert.ok(placesInDivision(list, division.id).length >= 80, division.en);
    assert.ok(placesWithin(list, CITIES[division.id], 5).length >= 5, `${division.en}: places within 5 km of the city`);
    assert.equal(divisionNear(list, CITIES[division.id]).id, division.id);
  }
});

test('a point is placed in its real division, also where the nearest main city is across the border', () => {
  const cases = { 'Cumilla': [[23.4607, 91.1809], 'chattogram'], 'Brahmanbaria': [[23.9571, 91.1119], 'chattogram'], 'Bhairab': [[24.0514, 90.9764], 'dhaka'],
    'Jashore': [[23.1667, 89.2081], 'khulna'], 'Bogura': [[24.8465, 89.3773], 'rajshahi'], 'Jamalpur': [[24.9375, 89.9372], 'mymensingh'], "Cox's Bazar": [[21.4272, 92.0058], 'chattogram'], 'Bhola': [[22.6859, 90.6482], 'barishal'] };
  for (const [town, [point, division]] of Object.entries(cases)) assert.equal(divisionNear(list, point).id, division, town);
  assert.equal(divisionNear([], [23, 90]), null);
});

test('a saved Dhaka hospital is not in the list a second time', () => {
  assert.deepEqual(list.filter((h) => savedFor(h)).map((h) => h.name), []);
  for (const h of bangladeshHospitals) assert.ok(distanceKm([h.lat, h.lon], CITIES.dhaka) < 25, `${h.name} is in or near Dhaka`);
});

test('places are found by distance, by words and by id', async () => {
  const near = placesWithin(list, CITIES.sylhet, 2);
  assert.ok(near.length > 0 && near.every((h) => distanceKm(CITIES.sylhet, [h.lat, h.lon]) <= 2));
  assert.ok(placesWithin(list, CITIES.sylhet, 5).length >= near.length);
  assert.ok(placesMatching(list, 'Sylhet').length > 20);
  assert.ok(placesMatching(list, 'eye hospital').length > 5);
  assert.deepEqual(placesMatching(list, 'ab'), []);
  assert.equal(countryPlace(list[0].id), null, 'nothing until the list has been asked for');
  await loadCountry();
  assert.equal(countryPlace(list[0].id).name, list[0].name);
  assert.equal(countryPlace('osm-n0'), null);
});
