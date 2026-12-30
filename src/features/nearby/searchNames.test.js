/* Looking a place up by its name, by what people type and say: in Bangla, in Banglish, half typed, misspelt. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, loadedPlaces } from './country.js';
import { savedPlaces } from './hospitals.js';
import { findPlaces, nameSaid } from './searchNames.js';

await loadAll();
const all = [...savedPlaces(), ...loadedPlaces()];
const DHAKA = [23.81, 90.41];
/** The names a person sees first: in the order of the list, the ones in Dhaka before the ones further away. */
const first = (words, count = 3) => findPlaces(all, words)
  .sort((a, b) => a.rank - b.rank || Math.hypot(a.place.lat - DHAKA[0], a.place.lon - DHAKA[1]) - Math.hypot(b.place.lat - DHAKA[0], b.place.lon - DHAKA[1]))
  .slice(0, count).map(({ place }) => `${place.name} ${place.name_bn || ''} (${place.area || place.address || ''})`);
const amongFirst = (words, name, count) => assert.ok(first(words, count).some((one) => name.test(one)), `${words} → ${first(words, count).join(' | ') || 'nothing'}`);

test('a hospital is found by its name in Bangla and in Latin letters', () => {
  amongFirst('স্কয়ার হাসপাতাল', /Square Hospital/i);
  amongFirst('square hospital', /Square Hospital/i);
  amongFirst('ঢাকা মেডিকেল', /Dhaka Medical College/i, 1);
  amongFirst('dhaka medical', /Dhaka Medical College/i, 1);
  amongFirst('ইবনে সিনা', /Ibn Sina/i, 1);
  amongFirst('আদ-দ্বীন', /Ad-din/i, 1);
  amongFirst('addin hospital', /Ad-din/i);
  amongFirst('চক্ষু হাসপাতাল', /Eye|চক্ষু|আই/i, 1);
});

test('the medical college of a town comes first for "<town> medical"', () => {
  amongFirst('বরিশাল মেডিকেল', /Sher-e-bangla Medical College Hospital/i, 2);
  amongFirst('barisal medical', /Sher-e-bangla Medical College Hospital/i, 2);
  amongFirst('রংপুর মেডিকেল', /Rangpur Medical College Hospital/i, 1);
  amongFirst('চিটাগাং মেডিকেল', /Chittagong Medical College/i, 1);
  amongFirst('sylhet medical', /Osmani Medical College/i, 4);
});

test('a town is found under its old name, its new one and half typed', () => {
  const found = (words) => findPlaces(all, words).length;
  for (const [old, now, bangla] of [['Comilla', 'Cumilla', 'কুমিল্লা'], ['Jessore', 'Jashore', 'যশোর'], ['Bogra', 'Bogura', 'বগুড়া'], ['Barisal', 'Barishal', 'বরিশাল'], ['Chittagong', 'Chattogram', 'চট্টগ্রাম']]) {
    assert.ok(found(now) > 200, now);
    assert.equal(found(old), found(now), old);
    assert.equal(found(bangla), found(now), bangla);
    assert.ok(found(old.slice(0, 5)) >= found(now), `${old.slice(0, 5)}, still being typed`);
  }
  assert.ok(found('হাসপা') > 1000, 'half a word in Bangla');
});

test('a word that is spelt another way, joined or apart is still found', () => {
  amongFirst('dhaka medicel', /Dhaka Medical College/i, 1);
  amongFirst('lab aid', /Lab ?aid/i);
  amongFirst('keranigang', /Keraniganj/i);
  assert.deepEqual(first('xyzzy'), []);
  assert.deepEqual(first('ab'), [], 'two letters say nothing');
});

test('a name does not bring places that only sound a little like it', () => {
  assert.ok(!first('স্কয়ার', 60).some((name) => /Shukria/i.test(name)));
  assert.ok(!first('Comilla', 2000).some((name) => /Komla/i.test(name) && !/Cumilla|Comilla/i.test(name)));
});

test('the name of an area is heard inside a sentence', () => {
  const cases = {
    'মিরপুরের': 'মিরপুর', 'ধানমন্ডির': 'ধানমন্ডি', 'উত্তরায়': 'উত্তরা', 'halishahare': 'halishahar', 'কুমিল্লার চান্দিনায়': 'কুমিল্লা চান্দিনা', 'বরিশাল মেডিকেল': 'বরিশাল মেডিকেল',
    'ঢাকার চিটাগাং হালিশহরে': 'চিটাগাং হালিশহর', 'মেডিকেল': null, 'থাক এইসব পরে': null,
  };
  for (const [said, name] of Object.entries(cases)) assert.equal(nameSaid(all, said)?.normalize('NFC') ?? null, name && name.normalize('NFC'), said);
  assert.equal(nameSaid(all, 'চা খাবো মিরপুরে', { whole: true }), null, 'with other words around it, it is no name by itself');
  assert.equal(nameSaid(all, 'মিরপুরে', { whole: true }), 'মিরপুর');
});
