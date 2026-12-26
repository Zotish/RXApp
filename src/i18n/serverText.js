/* What the API said, in the reader's language (no React).
   The API answers in English. Its fixed sentences have their Bangla in bangla.js like every other phrase. The ones it
   builds around the name of a field ("Name is required", "New password must be at least 8 characters") are put
   together here from a pattern and the field's own Bangla. Anything else is shown as it came. */
import bangla from './bangla.js';
import { translate } from './translate.js';

/** [what the API writes, the phrase in bangla.js, what each bracket holds] */
export const SHAPES = [
  [/^(.+) is required$/, '{field} is required', ['field']],
  [/^(.+) must be at least (\d+) characters$/, '{field} must be at least {n} characters', ['field', 'n']],
  [/^(.+) must be at most (\d+) characters$/, '{field} must be at most {n} characters', ['field', 'n']],
  [/^(.+) must be a (?:whole )?number between (-?\d+) and (-?\d+)$/, '{field} must be a number between {min} and {max}', ['field', 'min', 'max']],
  [/^(.+) is not a valid date$/, '{field} is not a valid date', ['field']],
  [/^(.+) must be in the future$/, '{field} must be in the future', ['field']],
  [/^(.+) must be within the next (\d+) days$/, '{field} must be within the next {n} days', ['field', 'n']],
  [/^Request failed \((\d+)\)$/, 'Request failed ({n})', ['n']],
];

export function serverText(message, language = 'en') {
  const said = String(message || '');
  if (language !== 'bn' || bangla[said] !== undefined) return translate(said, language);
  for (const [shape, phrase, holds] of SHAPES) {
    const found = shape.exec(said);
    if (found) {
      const values = Object.fromEntries(holds.map((name, i) => [name, name === 'field' ? translate(found[i + 1], language) : Number(found[i + 1])]));
      return translate(phrase, language, values);
    }
  }
  return said;
}
