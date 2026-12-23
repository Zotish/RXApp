import { useState } from 'react';
import { useCare } from '../../care/CareContext';
import { saveMedicineReminders } from '../../care/careStore.js';
import { askForNotifications } from '../../care/notifications.js';
import { useLang } from '../../i18n/LanguageContext';
import { Button, CheckRow, FormError } from '../../ui/kit';
import Sheet from '../../ui/Sheet';
import { useToast } from '../../ui/ToastContext';

const SLOTS = [
  { time: '08:00', label: 'Morning' },
  { time: '14:00', label: 'Afternoon' },
  { time: '20:00', label: 'Night' },
];

/** Picks medicines and times; they then appear in Today and Reminders. */
export default function MedicineReminderSheet({ medicines, condition, onClose }) {
  const { t, time } = useLang();
  const { change } = useCare();
  const showToast = useToast();
  const [names, setNames] = useState(() => medicines.map((m) => m.name));
  const [times, setTimes] = useState(['08:00', '20:00']);
  const [error, setError] = useState('');

  const flip = (list, set, value) => set(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

  const save = async () => {
    if (!names.length || !times.length) {
      setError(t('Choose at least one medicine and one time.'));
      return;
    }
    change(saveMedicineReminders, { names, times, detail: condition });
    onClose();
    const allowed = await askForNotifications();
    showToast(allowed ? t('Reminder saved') : t('Reminder saved. Allow notifications in your browser to be alerted.'));
  };

  return (
    <Sheet title={t('Medicine reminder')} onClose={onClose}>
      <p className="section-caption">{t('Medicines')}</p>
      {medicines.map((m) => (
        <CheckRow key={m.name} label={m.name} checked={names.includes(m.name)} onClick={() => flip(names, setNames, m.name)} />
      ))}
      <p className="section-caption">{t('Times')}</p>
      {SLOTS.map((s) => (
        <CheckRow key={s.time} label={t(s.label)} sub={time(s.time)} checked={times.includes(s.time)} onClick={() => flip(times, setTimes, s.time)} />
      ))}
      <FormError>{error}</FormError>
      <Button onClick={save}>{t('Save')}</Button>
      <p className="smallnote">{t('Saved on this device. Alerts work while Veda is open.')}</p>
    </Sheet>
  );
}
