import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const SLOTS = [
  { key: '08:00', en: 'Morning · 8:00 AM', bn: 'সকাল · ৮টা' },
  { key: '14:00', en: 'Afternoon · 2:00 PM', bn: 'দুপুর · ২টা' },
  { key: '20:00', en: 'Night · 8:00 PM', bn: 'রাত · ৮টা' },
];

const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

/** Saves a browser reminder for the medicines of one condition (stored on this device). */
export default function ReminderDialog({ language, conditionName, medicines, onClose }) {
  const bn = language === 'bn';
  const [times, setTimes] = useState(['08:00', '20:00']);
  const [picked, setPicked] = useState(() => medicines.map((m) => m.name));
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggle = (list, setList, value) =>
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const save = async () => {
    setError('');
    if (!notificationsSupported()) {
      setError(bn ? 'এই ব্রাউজারে নোটিফিকেশন সমর্থিত নয়।' : 'This browser does not support notifications.');
      return;
    }
    if (!picked.length || !times.length) {
      setError(bn ? 'অন্তত একটি ওষুধ ও একটি সময় বেছে নিন।' : 'Choose at least one medicine and one time.');
      return;
    }
    if (Notification.permission !== 'granted') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setError(bn ? 'ব্রাউজার সেটিংসে নোটিফিকেশনের অনুমতি দিন।' : 'Please allow notifications in your browser settings.');
        return;
      }
    }
    try {
      const prev = JSON.parse(localStorage.getItem('veda_reminders') || '[]');
      const others = prev.filter((r) => !picked.includes(r.medicine));
      const next = [...others, ...picked.map((medicine) => ({ medicine, condition: conditionName, times, active: true }))];
      localStorage.setItem('veda_reminders', JSON.stringify(next));
      setSaved(true);
    } catch {
      setError(bn ? 'রিমাইন্ডার সেভ করা যায়নি।' : 'Could not save the reminder on this device.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reminder-title"
        tabIndex={-1}
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id="reminder-title">{bn ? 'ওষুধের রিমাইন্ডার' : 'Medicine reminder'}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label={bn ? 'বন্ধ করুন' : 'Close'}>
            <X size={18} />
          </button>
        </div>

        {saved ? (
          <>
            <div className="notice notice-success">
              <p>{bn ? 'রিমাইন্ডার সেভ হয়েছে। Veda খোলা থাকলে নির্ধারিত সময়ে নোটিফিকেশন পাবেন।' : 'Reminder saved. You will be notified at these times while Veda is open.'}</p>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-primary" onClick={onClose}>{bn ? 'ঠিক আছে' : 'Done'}</button>
            </div>
          </>
        ) : (
          <>
            <fieldset className="modal-fieldset">
              <legend>{bn ? 'ওষুধ' : 'Medicines'}</legend>
              {medicines.map((m) => (
                <label key={m.name} className="check-row">
                  <input type="checkbox" checked={picked.includes(m.name)} onChange={() => toggle(picked, setPicked, m.name)} />
                  <span>{m.name}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="modal-fieldset">
              <legend>{bn ? 'সময়' : 'Times'}</legend>
              {SLOTS.map((s) => (
                <label key={s.key} className="check-row">
                  <input type="checkbox" checked={times.includes(s.key)} onChange={() => toggle(times, setTimes, s.key)} />
                  <span>{s[bn ? 'bn' : 'en']}</span>
                </label>
              ))}
            </fieldset>
            <p className="modal-hint">
              {bn ? 'রিমাইন্ডার শুধু এই ডিভাইসে সেভ হয় এবং Veda খোলা থাকলে কাজ করে।' : 'Reminders are stored on this device and work while Veda is open.'}
            </p>
            {error && <div className="notice notice-error" role="alert"><p>{error}</p></div>}
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose}>{bn ? 'বাতিল' : 'Cancel'}</button>
              <button type="button" className="btn btn-primary" onClick={save}>{bn ? 'সেভ করুন' : 'Save reminder'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
