import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { publicAPI } from '../../services/api';

/**
 * The signed-in person's own request to be listed as a doctor (src/features/doctors/application.js):
 * { request, status: 'loading' | 'ready' | 'error', reload }. A guest has none, and is 'ready' at once.
 */
export default function useDoctorRequest() {
  const { user, updateUser } = useAuth();
  const userId = user?.id;
  const [state, setState] = useState({ userId: null, request: null, status: 'loading' });

  const load = useCallback(() => {
    if (!userId) return Promise.resolve();
    return publicAPI.getDoctorRequest()
      .then((data) => setState({ userId, request: data.request || null, status: 'ready' }))
      .catch(() => setState((s) => (s.userId === userId && s.status === 'ready' ? s : { userId, request: null, status: 'error' })));
  }, [userId]);
  useEffect(() => { load(); }, [load]);

  // Never show one account's request to another.
  const mine = state.userId === userId ? state : { request: null, status: 'loading' };
  // The admin said yes while this account was still signed in as an ordinary user: it is a doctor's account now.
  const accepted = Boolean(userId) && mine.request?.status === 'approved' && user.role === 'user';
  useEffect(() => { if (accepted) updateUser({ role: 'doctor' }); }, [accepted, updateUser]);

  return userId ? { request: mine.request, status: mine.status, reload: load } : { request: null, status: 'ready', reload: load };
}
