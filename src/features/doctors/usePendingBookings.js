import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { adminAPI } from '../../services/api';
import useRefresh from '../../ui/useRefresh.js';

const EVERY_MS = 30_000;

/** What waits for the admin: bookings to confirm (`count`) and doctors asking to join (`doctorRequests`). Always 0 for anyone else. */
export default function usePendingBookings() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [count, setCount] = useState(0);
  const [doctorRequests, setDoctorRequests] = useState(0);

  const refresh = useCallback(() => {
    if (!isAdmin) return;
    adminAPI.getPendingCount()
      .then((data) => { setCount(data.pending); setDoctorRequests(data.doctorRequests || 0); })
      .catch(() => { /* the last number stays until the next try */ });
  }, [isAdmin]);
  useEffect(refresh, [refresh]);
  useRefresh(refresh, EVERY_MS);

  return { count: isAdmin ? count : 0, doctorRequests: isAdmin ? doctorRequests : 0, refresh };
}
