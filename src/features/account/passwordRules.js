/* What a password and a person's name must be (no React, no browser APIs). The sign-up and password forms and the
   API both use this file, so the app never lets through what the server will refuse. */

export const MIN_PASSWORD_LENGTH = 8;
export const MIN_NAME_LENGTH = 2;

/* The ones anybody guessing tries first: the commonest passwords of eight characters or more. Runs along the keys
   ("12345678", "qwertyui") and one or two characters repeated ("aaaaaaaa", "12121212") are found by rule below. */
const COMMON = new Set([
  'password', 'password1', 'password12', 'password123', 'passw0rd', 'p@ssw0rd', 'pass1234', 'iloveyou', 'iloveyou1',
  'welcome1', 'welcome123', 'letmein1', 'admin123', 'admin1234', 'qwerty12', 'qwerty123', '1q2w3e4r', '1q2w3e4r5t',
  '1qaz2wsx', 'abcd1234', 'abc12345', '1234abcd', 'a1234567', 'asdf1234', '12341234', '123123123', '11223344',
  '147258369', 'bangladesh', 'bangladesh1', 'bangladesh123',
]);
const KEY_ROWS = ['0123456789', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const backwards = (text) => [...text].reverse().join('');

/** Would anybody guess it? One of the commonest, a run along the keys in either direction, or one or two characters repeated. */
export function isEasyPassword(password) {
  const said = String(password ?? '').toLowerCase();
  if (new Set(said).size <= 2 || COMMON.has(said)) return true;
  return KEY_ROWS.some((row) => {
    const round = row + row; // "7890123" runs on past the end of the row
    return round.includes(said) || backwards(round).includes(said);
  });
}
