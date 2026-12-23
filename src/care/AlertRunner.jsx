/* While Veda is open: once a minute, shows what is due and, if spoken alerts are on, says it. */
import { useEffect, useRef } from 'react';
import { useLang } from '../i18n/LanguageContext';
import { useToast } from '../ui/ToastContext';
import { useCare } from './CareContext';
import { isoDay } from './careStore.js';
import { canNotify, notify, speakAlert } from './notifications.js';
import { alertMessage, dueAlerts, spokenAlert } from './voiceAlerts.js';

const CHECK_MS = 15_000; // more often than once a minute, so a slow timer never skips one
const LAST_KEY = 'veda_alerts_checked';

const lastChecked = {
  get: () => { try { return sessionStorage.getItem(LAST_KEY); } catch { return null; } },
  set: (minute) => { try { sessionStorage.setItem(LAST_KEY, minute); } catch { /* ignore */ } },
};

export default function AlertRunner() {
  const { care } = useCare();
  const { language } = useLang();
  const showToast = useToast();
  const latest = useRef(null);
  useEffect(() => { latest.current = { care, language, showToast }; });

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const minute = `${isoDay(now)} ${time}`;
      if (lastChecked.get() === minute) return; // also stops a reload from repeating an alert
      lastChecked.set(minute);

      const { care: state, language: lang, showToast: toast } = latest.current;
      if (!state.notifications) return;
      const bookings = state.bookings
        .filter((b) => ['pending', 'confirmed'].includes(b.status))
        .map((b) => ({ id: b.id, date: b.date, time: b.time, name: b.doctor_name }));
      const due = dueAlerts(state, { now, appointments: [...state.upcoming, ...bookings] });
      if (!due.length) return;

      const messages = due.map((a) => alertMessage(a, lang));
      if (canNotify()) due.forEach((a, i) => notify('Veda', messages[i], a.id));
      else toast(messages.join(' · '));

      const spoken = due.map((a) => spokenAlert(state.voiceAlerts, a, lang, time)).filter(Boolean);
      if (spoken.length) speakAlert([...new Set(spoken.map((s) => s.text))].join(' '), spoken[0].language);
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    return () => clearInterval(timer);
  }, []);

  return null;
}
