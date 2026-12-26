import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MIN_NAME_LENGTH, MIN_PASSWORD_LENGTH, isEasyPassword } from './passwordRules.js';

test('a password anybody would guess is told apart from one that is only simple', () => {
  for (const easy of ['12345678', '123456789', '1234567890', '0123456789', '87654321', '98765432', '90123456', 'abcdefgh', 'qwertyui', 'QWERTYUIOP', 'asdfghjkl',
    'aaaaaaaa', '11111111', '12121212', 'abababab', 'password', 'Password123', 'PASSWORD1', 'iloveyou', 'abcd1234', '1q2w3e4r', 'bangladesh']) {
    assert.equal(isEasyPassword(easy), true, easy);
  }
  for (const fine of ['Password#123', 'amar-bari-dhaka', 'নিরাপদ পাসওয়ার্ড', '0171-555-0100', 'correct horse', '1357924680', 'qazwsxed', 'rahim1988', 'a1b2c3d4']) {
    assert.equal(isEasyPassword(fine), false, fine);
  }
  assert.equal(isEasyPassword(''), true, 'nothing at all is easy to guess');
  assert.equal(isEasyPassword(undefined), true);
});

test('the lengths are the ones the forms say', () => {
  assert.equal(MIN_PASSWORD_LENGTH, 8);
  assert.equal(MIN_NAME_LENGTH, 2);
});
