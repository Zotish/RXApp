import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstLanguage } from './firstLanguage.js';

test('the app opens in the language chosen before, otherwise in the phone\'s when that is Bangla', () => {
  assert.equal(firstLanguage('bn', 'en-US'), 'bn');
  assert.equal(firstLanguage('en', 'bn-BD'), 'en');
  assert.equal(firstLanguage(null, 'bn-BD'), 'bn');
  assert.equal(firstLanguage(null, 'bn'), 'bn');
  assert.equal(firstLanguage(null, 'en-GB'), 'en');
  assert.equal(firstLanguage(null, undefined), 'en');
  assert.equal(firstLanguage('xx', 'bnt-TZ'), 'en', 'another language whose code begins the same');
});
