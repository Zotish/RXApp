import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bangla from './bangla.js';
import { SHAPES, serverText } from './serverText.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');

test('what the API says is said in Bangla on a Bangla screen, and left alone on an English one', () => {
  const cases = {
    'Current password is incorrect': 'বর্তমান পাসওয়ার্ড ভুল',
    'Please enter a valid phone number': 'সঠিক ফোন নম্বর লিখুন',
    'Name is required': 'নাম দিন',
    'New password must be at least 8 characters': 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে',
    'Name must be at most 80 characters': 'নাম সর্বোচ্চ ৮০ অক্ষরের হতে পারে',
    'Experience must be a whole number between 0 and 70': 'অভিজ্ঞতা ০ থেকে ৭০-এর মধ্যে একটি সংখ্যা হতে হবে',
    'Date and time must be within the next 120 days': 'তারিখ ও সময় আগামী ১২০ দিনের মধ্যে হতে হবে',
    'Request failed (502)': 'অনুরোধ ব্যর্থ হয়েছে (৫০২)',
  };
  for (const [said, shown] of Object.entries(cases)) {
    assert.equal(serverText(said, 'bn'), shown);
    assert.equal(serverText(said, 'en'), said);
    assert.equal(serverText(said), said);
  }
  // What nobody has put into Bangla is shown as it came, and so is a message a screen wrote itself.
  assert.equal(serverText('Something nobody translated', 'bn'), 'Something nobody translated');
  assert.equal(serverText('আপনার নাম লিখুন।', 'bn'), 'আপনার নাম লিখুন।');
  assert.equal(serverText('', 'bn'), '');
  assert.equal(serverText(undefined, 'bn'), '');
  assert.equal(serverText(null, 'en'), '');
});

test('every pattern has its Bangla phrase, with the same blanks', () => {
  for (const [shape, phrase, holds] of SHAPES) {
    assert.ok(bangla[phrase], phrase);
    assert.deepEqual((phrase.match(/\{\w+\}/g) || []).map((slot) => slot.slice(1, -1)).sort(), [...holds].sort(), phrase);
    assert.equal(shape.exec(phrase.replace(/\{field\}/, 'Name').replace(/\{\w+\}/g, '7')) !== null, true, phrase);
  }
});

/* The messages the phone app can be shown: everything the account and booking routes, the sign-in check, the request
   limits and the app's own last resort say. The admin panel is in English, so its routes are not read here. */
const fixed = (source) => [
  ...source.matchAll(/(?:badRequest|conflict|notFound)\(\s*'((?:[^'\\]|\\.)*)'/g),
  ...source.matchAll(/\berror:\s*'((?:[^'\\]|\\.)*)'/g),
  ...source.matchAll(/^\s*message:\s*'((?:[^'\\]|\\.)*)'/gm), // a request limit's own message
  ...source.matchAll(/message \|\| '((?:[^'\\]|\\.)*)'/g),
  ...source.matchAll(/: '(Request could not be completed)'/g),
].map((found) => found[1].replaceAll("\\'", "'"));
// Only a broken request gets these, never a person using a screen.
const NEVER_SHOWN = new Set(['Invalid event type', 'Answer must be one of: confirm, cancel, complete']);

test('every fixed message the phone app can be shown has a Bangla version', () => {
  const files = ['server/routes/auth.js', 'server/routes/public.js', 'server/middleware/auth.js', 'server/middleware/security.js', 'server/utils/validate.js', 'server/utils/alerts.js', 'server/app.js'];
  const said = new Set(files.flatMap((file) => fixed(read(file))));
  assert.ok(said.size > 35, `found ${said.size} messages`);
  for (const message of ['Incorrect email or password', 'Too many attempts. Please wait a few minutes and try again.', 'Too many requests. Please try again shortly.', 'Request could not be completed', 'This password is too easy to guess. Choose another one.']) {
    assert.ok(said.has(message), `the test still finds "${message}"`);
  }
  assert.deepEqual([...said].filter((message) => !NEVER_SHOWN.has(message) && bangla[message] === undefined).sort(), []);
  // The two the app says itself when the server cannot be reached.
  for (const message of read('src/services/api.js').matchAll(/'((?:You appear to be offline|Could not reach the server)[^']*)'/g)) assert.ok(bangla[message[1]], message[1]);
});

test('the messages built around a field are understood for every field the forms send', () => {
  const built = [...read('server/utils/validate.js').matchAll(/badRequest\(`([^`]*)`/g)].map((found) => found[1]);
  // Those a person can run into by filling in a form; the rest answer requests no screen makes.
  const forms = built.filter((message) => /is required|at least|at most \$\{max\} characters|must be at most 128|number between|valid date|in the future|within the next/.test(message));
  assert.ok(forms.length >= 8, `${forms.length} of ${built.length}`);
  for (const message of forms) {
    const said = message.replace(/\$\{field\}/g, 'Name').replace(/\$\{integer \? 'whole ' : ''\}/, 'whole ').replace(/\$\{[^}]*\}/g, '8');
    assert.notEqual(serverText(said, 'bn'), said, said);
  }
  for (const field of ['Name', 'Email', 'Password', 'New password', 'Doctor', 'Date and time', 'Notes', 'Qualification', 'Experience', 'Fee', 'About you', 'Kind of doctor']) {
    assert.ok(bangla[field], `${field} has a Bangla name`);
    assert.ok(!/[A-Za-z]/.test(serverText(`${field} is required`, 'bn')), field);
  }
});
