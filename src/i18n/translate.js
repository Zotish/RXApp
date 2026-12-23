/* =============================================
   VEDA - UI text in English and Bangla

   Screens write their text in English: t('Add reminder'). The Bangla for each
   phrase lives in bangla.js, and a test fails if one is missing.
   Values go in braces: t('{n} pending tasks', { n: 2 }).
   ============================================= */
import bangla from './bangla.js';

const localeFor = (language) => (language === 'bn' ? 'bn-BD' : 'en-US');

export const formatNumber = (value, language, options) => Number(value).toLocaleString(localeFor(language), options);

export function translate(text, language = 'en', values = null) {
  const phrase = language === 'bn' ? bangla[text] ?? text : text;
  if (!values) return phrase;
  return phrase.replace(/\{(\w+)\}/g, (whole, key) => {
    if (values[key] === undefined) return whole;
    return typeof values[key] === 'number' ? formatNumber(values[key], language) : values[key];
  });
}

/** 'YYYY-MM-DD' → "16 Dec 2026". Anything else is returned as written. */
export function formatDay(iso, language = 'en', options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return translate(iso || '', language);
  return new Date(`${iso}T12:00:00`).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', options);
}

/** 'HH:MM' → "10:00 AM". */
export function formatTime(time, language = 'en') {
  const [h, m] = String(time || '').split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return time || '';
  return new Date(2026, 0, 1, h, m).toLocaleTimeString(localeFor(language), { hour: 'numeric', minute: '2-digit' });
}
