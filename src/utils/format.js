/* =============================================
   VEDA - Formatting helpers shared across pages
   ============================================= */

/**
 * SQLite's datetime('now') gives "YYYY-MM-DD HH:MM:SS" in UTC with no zone marker.
 * Browsers would read that as local time (and older Safari rejects it), so mark it as UTC.
 */
export function parseServerDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  const s = String(value).trim();
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s) ? `${s.replace(' ', 'T')}Z` : s;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

const localeFor = (language) => (language === 'bn' ? 'bn-BD-u-nu-beng' : 'en-GB'); // Bangla digits on every phone

export function formatDate(value, language = 'en') {
  const date = parseServerDate(value);
  if (!date) return '—';
  return date.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(value, language = 'en') {
  const date = parseServerDate(value);
  if (!date) return '—';
  return date.toLocaleString(localeFor(language), {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

/** Value for <input type="datetime-local"> in the user's own timezone. */
export function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Only allow in-app paths as post-login redirects (blocks "//evil.com" and absolute URLs). */
export function safeRedirect(value, fallback = '/dashboard') {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return fallback;
  }
  return value;
}
