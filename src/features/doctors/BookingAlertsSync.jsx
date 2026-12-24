/* Keeps booking alerts in step with who is signed in: renewed for admins and doctors,
   switched off as soon as they sign out. */
import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { renewAlerts, switchAlertsOff } from './bookingAlerts.js';
import { useBookingNotice } from './useBookingAlerts.js';

export default function BookingAlertsSync() {
  const { loading } = useAuth();
  const notice = useBookingNotice();
  useEffect(() => {
    if (loading) return;
    (notice ? renewAlerts(notice) : switchAlertsOff()).catch(() => { /* tried again the next time Veda opens */ });
  }, [loading, notice]);
  return null;
}
