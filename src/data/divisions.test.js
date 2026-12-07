import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIVISIONS, divisionHospitalQuery, myDivisionQuery, divisionFromTags, nearestDivision } from './divisions.js';

test('lists all eight divisions once, with both languages', () => {
  assert.equal(DIVISIONS.length, 8);
  assert.equal(new Set(DIVISIONS.map((d) => d.id)).size, 8);
  assert.equal(new Set(DIVISIONS.map((d) => d.iso)).size, 8);
  for (const d of DIVISIONS) {
    assert.match(d.iso, /^BD-[A-H]$/, d.id);
    assert.ok(d.en && d.bn && d.names.length, d.id);
  }
});

test('division centres are inside Bangladesh', () => {
  for (const { id, center: [lat, lon] } of DIVISIONS) {
    assert.ok(lat > 20.5 && lat < 26.7 && lon > 88 && lon < 92.7, id);
  }
});

test('the hospital query targets the division boundary', () => {
  const q = divisionHospitalQuery(DIVISIONS.find((d) => d.id === 'chattogram'), 50);
  assert.match(q, /area\["ISO3166-2"="BD-B"\]/);
  assert.match(q, /\^\(Chattogram\|Chittagong\) Division\$/);
  assert.match(q, /nwr\["amenity"="hospital"\]\(area\.d\)/);
  assert.match(q, /out center 50;$/);
});

test('my-division query finds the boundary around a point, then its hospitals', () => {
  const q = myDivisionQuery([24.9, 91.87]);
  assert.match(q, /is_in\(24\.9,91\.87\)->\.a;/);
  assert.match(q, /area\.a\["admin_level"="4"\]\["boundary"="administrative"\]->\.d;\.d out tags;/);
  assert.match(q, /nwr\["amenity"="hospital"\]\(area\.d\);out center 120;$/);
});

test('reads a division from OpenStreetMap tags by ISO code or name', () => {
  assert.equal(divisionFromTags({ 'ISO3166-2': 'BD-G' }).id, 'sylhet');
  assert.equal(divisionFromTags({ 'name:en': 'Chittagong Division' }).id, 'chattogram');
  assert.equal(divisionFromTags({ name: 'Barisal Division' }).id, 'barishal');
  assert.equal(divisionFromTags({ name: 'Somewhere else' }), null);
});

test('nearest division guesses from the headquarters cities', () => {
  assert.equal(nearestDivision([23.78, 90.4]).id, 'dhaka');
  assert.equal(nearestDivision([22.34, 91.83]).id, 'chattogram');
  assert.equal(nearestDivision([24.9, 91.86]).id, 'sylhet');
});
