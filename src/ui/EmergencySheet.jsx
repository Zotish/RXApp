import { useLang } from '../i18n/LanguageContext';
import { Button } from './kit';
import Sheet from './Sheet';

/** One tap from any phone icon; the second tap places the call. */
export default function EmergencySheet({ onClose }) {
  const { t } = useLang();
  return (
    <Sheet title={t('Emergency call')} onClose={onClose}>
      <p className="smallnote lead">{t('National emergency service: ambulance, fire and police')}</p>
      <Button href="tel:999" icon="phone">{t('Call 999')}</Button>
      <p className="smallnote">{t('Free from any phone, day and night.')}</p>
    </Sheet>
  );
}
