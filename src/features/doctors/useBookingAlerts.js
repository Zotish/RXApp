import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../i18n/LanguageContext';
import { alertsAreOn, alertsSupported, switchAlertsOff, switchAlertsOn } from './bookingAlerts.js';

/** What this device shows when an alert arrives: a new booking for admins, news about an appointment for everyone else. Null when signed out. */
export function useBookingNotice() {
  const { user } = useAuth();
  const { t } = useLang();
  const role = user?.role;
  return useMemo(() => {
    if (role === 'admin') return { title: t('New booking'), body: t('Tap to confirm it.'), url: '/admin?section=consultations' };
    if (role) return { title: t('Appointment update'), body: t('Tap to see your appointments.'), url: '/appointments' };
    return null;
  }, [role, t]);
}

/** The switch: { supported, on, busy, change }. change(true) gives '', 'blocked' or 'failed'. */
export function useBookingAlerts() {
  const notice = useBookingNotice();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { alertsAreOn().then(setOn).catch(() => {}); }, []);

  const change = async (want) => {
    setBusy(true);
    try {
      if (want && !(await switchAlertsOn(notice))) return 'blocked';
      if (!want) await switchAlertsOff();
      setOn(want);
      return '';
    } catch (err) {
      console.error('Booking alerts could not be changed:', err);
      return 'failed';
    } finally { setBusy(false); }
  };
  return { supported: alertsSupported(), on, busy, change };
}
