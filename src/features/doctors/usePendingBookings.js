import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { adminAPI } from '../../services/api';
import useRefresh from '../../ui/useRefresh.js';

const EVERY_MS = 30_000;

/** How many bookings wait for the admin to confirm them: { count, refresh }. Always 0 for anyone else. */
export default function usePendingBookings() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    if (!isAdmin) return;
    adminAPI.getPendingCount()
      .then((data) => setCount(data.pending))
      .catch(() => { /* the last number stays until the next try */ });
  }, [isAdmin]);
  useEffect(refresh, [refresh]);
  useRefresh(refresh, EVERY_MS);

  return { count: isAdmin ? count : 0, refresh };
}
