/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useMemo } from 'react';
import { serverText } from './serverText.js';
import { formatDay, formatNumber, formatTime, translate } from './translate.js';

const LanguageContext = createContext(null);

export function LanguageProvider({ language, setLanguage, children }) {
  const value = useMemo(() => ({
    language,
    setLanguage,
    bn: language === 'bn',
    t: (text, values) => translate(text, language, values),
    serverText: (message) => serverText(message, language),
    num: (n, options) => formatNumber(n, language, options),
    day: (iso, options) => formatDay(iso, language, options),
    time: (hhmm) => formatTime(hhmm, language),
  }), [language, setLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** { language, setLanguage, bn, t, serverText, num, day, time }; serverText puts what the API answered into the reader's language */
export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLang must be used within LanguageProvider');
  return ctx;
}
