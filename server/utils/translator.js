/* =============================================
   VEDA - Machine translation for admin-created content
   Uses the free MyMemory API. Failures never block saving: the
   original English text is kept and the admin can edit it later.
   ============================================= */
import config from '../config.js';

const SUPPORTED_LANGUAGES = ['bn'];
const REQUEST_TIMEOUT_MS = 4000;
// Total budget per save, so an admin request always finishes well inside the app's 15 s client timeout.
const TOTAL_BUDGET_MS = 8000;
const DELAY_BETWEEN_REQUESTS_MS = 300; // free tier is rate limited
const MAX_TEXT_LENGTH = 450; // MyMemory rejects queries over 500 bytes

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function translateText(text, targetLang) {
  if (!text || !config.translationEnabled) return text || '';
  if (text.length > MAX_TEXT_LENGTH) return text;
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${targetLang}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) return text;
    const data = await response.json();
    return data?.responseData?.translatedText || text;
  } catch (error) {
    console.warn(`[veda] Translation to ${targetLang} failed:`, error.message);
    return text;
  }
}

/**
 * Translate every string field of `obj` into each supported language.
 * Returns e.g. { bn: { title: '…', desc: '…' } }.
 */
export async function translateObject(obj) {
  const translations = Object.fromEntries(SUPPORTED_LANGUAGES.map((lang) => [lang, {}]));
  if (!config.translationEnabled) return translations;

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  for (const [key, text] of Object.entries(obj)) {
    if (!text || typeof text !== 'string') continue;
    for (const lang of SUPPORTED_LANGUAGES) {
      // Out of time: keep the English text; admins can edit translations later.
      if (Date.now() + REQUEST_TIMEOUT_MS > deadline) return translations;
      translations[lang][key] = await translateText(text, lang);
      await sleep(DELAY_BETWEEN_REQUESTS_MS);
    }
  }
  return translations;
}
