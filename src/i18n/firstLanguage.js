/** The language Veda opens in: the one chosen on this phone before; otherwise Bangla on a phone that is itself set
    to Bangla, and English on any other. */
export const firstLanguage = (saved, phoneLanguage) => {
  if (saved === 'bn' || saved === 'en') return saved;
  return /^bn(-|$)/i.test(phoneLanguage || '') ? 'bn' : 'en';
};
