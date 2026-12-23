import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionDatabase } from '../../data/medicalData.js';
import { BODY_AREAS, areaFromVoice, bodyArea } from './bodyAreas.js';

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
  for (const spoken of ['head', 'neck', 'chest', 'stomach', 'back', 'arm', 'leg']) assert.ok(areaFromVoice(spoken), spoken);
  assert.equal(areaFromVoice('leg').id, 'limbs');
  assert.equal(bodyArea('nope'), null);
});
