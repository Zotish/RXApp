import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionDatabase } from '../../data/medicalData.js';
import { areaSaid } from '../voice/understand.js';
import { BODY_AREAS, bodyArea } from './bodyAreas.js';

const names = new Set(conditionDatabase.filter((c) => !c.family || c.familyPrimary).map((c) => c.name));

test('every area lists real conditions', () => {
  for (const area of BODY_AREAS) {
    assert.ok(area.conditions.length > 0, area.id);
    for (const name of area.conditions) assert.ok(names.has(name), `${area.id}: ${name}`);
    assert.equal(new Set(area.conditions).size, area.conditions.length, area.id);
  }
});

test('every condition can be found from some area', () => {
  const listed = new Set(BODY_AREAS.flatMap((a) => a.conditions));
  assert.deepEqual([...names].filter((n) => !listed.has(n)), []);
});

test('spoken areas map to the ones on screen', () => {
  for (const spoken of ['head', 'neck', 'chest', 'stomach', 'back', 'skin', 'arm', 'leg', 'মাথা', 'গলা', 'বুক', 'পেট', 'পিঠ', 'ত্বক', 'হাত', 'পা']) assert.ok(bodyArea(areaSaid(spoken)), spoken);
  assert.equal(areaSaid('leg'), 'limbs');
  assert.equal(areaSaid('হাঁটু'), 'limbs');
  assert.equal(areaSaid('চোখ'), 'head');
  assert.equal(areaSaid('পানি'), null, '"পা" is a whole word');
  assert.equal(bodyArea('nope'), null);
});
