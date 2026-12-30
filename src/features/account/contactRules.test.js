import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isEmail, phoneNumber } from './contactRules.js';

test('a mobile number is taken however it is written, and kept one way', () => {
  for (const typed of ['01712345678', '০১৭১২৩৪৫৬৭৮', '+880 1712 345678', '+880 1712-345678', '8801712345678', '008801712345678', '(০১৭১২) ৩৪৫৬৭৮', '1712345678']) {
    assert.equal(phoneNumber(typed), '+8801712345678', typed);
  }
  assert.equal(phoneNumber('+91 98765 43210'), '+919876543210');
});

test('what cannot be a mobile number is refused', () => {
  for (const typed of ['', '99999999999', '123456789012345', '01212345678', '0171234567', '017123456789', '+8801212345678', 'call me', '০২-৯৮৭৬৫৪৩', null, undefined]) {
    assert.equal(phoneNumber(typed), '', String(typed));
  }
});

test('an email address', () => {
  assert.ok(isEmail(' rahima@example.com '));
  for (const typed of ['', 'rahima', 'rahima@', 'rahima@example', 'ra hima@example.com', null]) assert.ok(!isEmail(typed), String(typed));
});
