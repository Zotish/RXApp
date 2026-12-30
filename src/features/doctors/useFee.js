import { useLang } from '../../i18n/LanguageContext';

/** A fee as it is shown: "৳500", or "On request" when none is set. */
export default function useFee() {
  const { t, num } = useLang();
  return (fee) => (fee > 0 ? `৳${num(fee)}` : t('On request'));
}
