import { useMemo, useState } from 'react';
import { useCare } from '../../care/CareContext';
import { saveMedicineReminders } from '../../care/careStore.js';
import { askForNotifications } from '../../care/notifications.js';
import { useLang } from '../../i18n/LanguageContext';
import { Button, CheckRow, FormError } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';
import { doseTimes } from './doseTimes.js';

/**
 * A reminder for each medicine, at the times its own dose says; they then appear in Today and Reminders. A medicine that
 * is only for when it is needed ("জ্বর হলে") is not ticked, and one that is not taken by the clock is not offered.
 */
export default function MedicineReminderSheet({ medicines, condition, onClose }) {
  const { t, time, language } = useLang();
  const { change } = useCare();
  const showToast = useToast();
  const plan = useMemo(() => medicines.map((m) => ({ name: m.name, when: m.translations?.[language]?.timing || m.timing, ...doseTimes(m) })), [medicines, language]);
  const offered = plan.filter((m) => m.times.length > 0);
  const [names, setNames] = useState(() => offered.filter((m) => !m.ifNeeded).map((m) => m.name));
  const [error, setError] = useState('');
  const flip = (name) => setNames(names.includes(name) ? names.filter((x) => x !== name) : [...names, name]);

  const save = async () => {
    if (!names.length) { setError(t('Choose at least one medicine.')); return; }
    change(saveMedicineReminders, { medicines: offered.filter((m) => names.includes(m.name)).map(({ name, times }) => ({ name, times })), detail: condition });
    onClose();
    const allowed = await askForNotifications();
    showToast(allowed ? t('Reminder saved') : t('Reminder saved. Allow notifications in your browser to be alerted.'));
  };

  return (
    <Sheet title={t('Medicine reminder')} onClose={onClose}>
      {offered.map((m) => (
        <CheckRow
          key={m.name} label={m.name} checked={names.includes(m.name)} onClick={() => flip(m.name)}
          sub={[m.ifNeeded && m.when, m.times.map((at) => time(at)).join(', ')].filter(Boolean).join(' · ')}
        />
      ))}
      <FormError>{error}</FormError>
      <Button onClick={save}>{t('Save')}</Button>
      <p className="smallnote">
        {t('The times follow the dose on this page. You can change them under Reminders.')}
        {offered.length < plan.length && ` ${t('Medicines without a fixed time are not listed.')}`}
      </p>
      <p className="smallnote">{t('Saved on this device. Alerts work while Veda is open.')}</p>
    </Sheet>
  );
}
