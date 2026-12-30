import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alsoMeant } from './alsoMeant.js';

const familiesOf = (text) => alsoMeant(text).conditions.map((c) => c.family || c.id);

test('an injury that has a first-aid guide finds the guide, as written and as spoken', () => {
  for (const [text, id] of [
    ['সাপে কেটেছে', 'snake_bite'], ['পুড়ে গেছে', 'burns'], ['পোড়া', 'burns'], ['ডুবে গেছে', 'drowning'], ['রক্ত পড়ছে', 'bleeding'],
    ['হাড় ভেঙে গেছে', 'fracture'], ['কারেন্ট', 'electric_shock'], ['shape kamor diyeche', 'snake_bite'], ['burn', 'burns'], ['খিঁচুনি', 'seizure'],
  ]) assert.equal(alsoMeant(text).guide?.id, id, text);
});

test('the same letter typed as one sign or as two finds the same', () => {
  const [one, two] = ['\u09dc', '\u09a1\u09bc'];
  for (const text of ['পু*ে গেছে', 'সাপের কাম*', 'হা* ভেঙে গেছে']) {
    assert.ok(alsoMeant(text.replace('*', one)).guide, text);
    assert.equal(alsoMeant(text.replace('*', one)).guide.id, alsoMeant(text.replace('*', two)).guide.id, text);
  }
});

test('what cannot wait brings the emergency number, with or without a page in Veda', () => {
  for (const text of ['বুকে ব্যথা', 'স্ট্রোক', 'chest pain', 'buke betha', 'হার্ট অ্যাটাক', 'বিষ খেয়েছে', 'শ্বাস নিতে পারছে না']) assert.equal(alsoMeant(text).urgent, true, text);
  for (const text of ['জ্বর', 'কাশি', 'মাথা ব্যথা', 'হাত পুড়ে গেছে', 'ডায়াবেটিস', 'fever']) assert.equal(alsoMeant(text).urgent, false, text);
});

test('a complaint Veda has no page for leads to the kind of doctor, or to all of them', () => {
  assert.equal(alsoMeant('ডায়াবেটিস').doctor, 'diabetes');
  assert.equal(alsoMeant('দাঁতে ব্যথা').doctor, 'dental');
  assert.equal(alsoMeant('প্রেসার').doctor, 'any');
  assert.equal(alsoMeant('জ্বর').doctor, '');
  assert.equal(alsoMeant('asdfgh').doctor, '', 'nothing is offered for what is no word');
});

test('conditions come by name as before; a sentence and "পেট খারাপ" find theirs too', () => {
  assert.equal(familiesOf('জ্বর')[0], 'fever');
  assert.ok(familiesOf('fever').includes('dengue_fever'));
  assert.deepEqual(familiesOf('পেট খারাপ').sort(), ['abdominal_pain', 'diarrhoea']);
  assert.deepEqual(familiesOf('আমার পেটে খুব ব্যথা করছে'), ['abdominal_pain']);
  assert.deepEqual(familiesOf(''), []);
});
