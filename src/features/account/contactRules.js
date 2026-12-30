/* An email address and a mobile number, as people write them. Used by the forms and by the API (server/utils/validate.js),
   so both take and refuse the same ones. */

/** The usual digits for Bangla ones: "০১৭১২" → "01712". */
const usualDigits = (text) => String(text ?? '').normalize('NFKC').replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x9e6));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isEmail = (text) => typeof text === 'string' && EMAIL.test(text.trim());

/**
 * The number as it is kept, with its country in front, or '' when it cannot be one: "০১৭১২-৩৪৫৬৭৮" → "+8801712345678".
 * A mobile number of Bangladesh in any of the ways it is written; one of another country only with its "+".
 */
export function phoneNumber(typed) {
  const plain = usualDigits(typed).replace(/[\s().-]/g, '');
  const mobile = plain.match(/^(?:\+?88|0088)?0?(1[3-9]\d{8})$/);
  if (mobile) return `+880${mobile[1]}`;
  return /^\+(?!880)[1-9]\d{7,14}$/.test(plain) ? plain : '';
}
