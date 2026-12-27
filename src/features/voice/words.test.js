import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NUMBER_WORDS, fold, hears, numbersToDigits, terms, yesNo } from './words.js';

test('what was said is written one way', () => {
  assert.equal(fold('  খিঁচুনি হচ্ছে। '), fold('খিচুনি হচ্ছে'));
  assert.equal(fold('রক্ত পড়ছে'), fold('রক্ত পরছে'), 'ড় is often heard as র');
  assert.equal(fold('জরুরী'), fold('জরুরি'));
  assert.equal(fold('Call 999.'), 'call 999');
  assert.equal(fold('জ্বর ১০২.৫!'), 'জ্বর 102.5');
  assert.equal(fold(null), '');
});

test('a Bangla word is found with its endings, an English one only whole', () => {
  const at = terms(['সাপ$', 'হোম$', 'পোড়া', 'burn', 'kam*', 'গলায়…আটকে', '^আজ']);
  assert.equal(at(fold('হোমে যাও')), -1, '"হোম$" is a whole word');
  assert.ok(at(fold('হোম')) >= 0);
  assert.ok(at(fold('হাতে পোড়ার দাগ')) >= 0, 'an ending is fine');
  assert.equal(at(fold('জ্বালাপোড়া')), -1, 'not from the middle of a word');
  assert.equal(at(fold('heartburn')), -1);
  assert.ok(at(fold('I have a burn')) >= 0);
  assert.ok(at(fold('shap kamor diyeche')) >= 0, '"kam*" takes an ending');
  assert.ok(at(fold('গলায় খাবার আটকে গেছে')) >= 0);
  assert.equal(at(fold('আটকে গেছে গলায়')), -1, 'in that order');
  assert.ok(at(fold('আজ')) >= 0);
  assert.equal(at(fold('আজ সকাল')), -1, '"^" is the whole of what was said');
  assert.equal(hears(['doctor'])(fold('my doctors')), false);
});

test('a "no" anywhere is a no', () => {
  for (const said of ['না', 'জি না', 'লগ আউট করো না', 'না ঠিক আছে', 'না থাক', 'থাক', 'no', 'No, thanks', "don't", 'na']) assert.equal(yesNo(said), 'no', said);
  for (const said of ['হ্যাঁ', 'হ্যা', 'জি', 'জ্বি', 'ঠিক আছে', 'করো', 'হ্যাঁ, লগ আউট করো', 'yes', 'OK', 'sure', 'ji']) assert.equal(yesNo(said), 'yes', said);
  for (const said of ['জ্বর', 'নাম', 'জানা', 'hospital', '']) assert.equal(yesNo(said), '', said);
});

test('numbers said as words become digits, whole words only', () => {
  const cases = {
    'দুই বছর': '2 বছর', 'একবছর': '1 বছর', 'সাতাশ বছর': '27 বছর', 'দেড় বছর': '1.5 বছর', 'সাড়ে তিন বছর': '3.5 বছর', 'পৌনে দুই বছর': '1.75 বছর',
    'five years': '5 years', 'twenty five years': '25 years', 'one and a half years': '1.5 years', 'a year and a half': '1.5 year', 'half a year': '6 months',
    'একটু জ্বর': 'একটু জ্বর', 'জ্বর নয়': 'জ্বর নয়', 'দুই বার বমি': '2 বার বমি', 'this one': 'this one',
  };
  for (const [said, written] of Object.entries(cases)) assert.equal(numbersToDigits(fold(said)), fold(written), said);
});

test('every number has its own words', () => {
  assert.equal(NUMBER_WORDS.get(fold('সাত')), 7);
  assert.equal(NUMBER_WORDS.get(fold('সাতাশ')), 27);
  assert.equal(NUMBER_WORDS.get(fold('ষাট')), 60);
  for (let n = 1; n <= 100; n += 1) assert.ok([...NUMBER_WORDS.values()].includes(n), `a word for ${n}`);
  const words = [...NUMBER_WORDS.keys()];
  assert.equal(new Set(words).size, words.length);
});
